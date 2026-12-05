import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { getStudentSlots } from "../../api/booking";
import BookingStepper from "../../components/BookingStepper.tsx";
import BookingSummaryModal from "../../components/BookingSummaryModal.tsx";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    addCalendarDays,
    availableSlotIds,
    isActiveBooking,
    manilaDateKey,
    slotHasPassed,
    verifyStudentSlot,
    weekStart,
} from "../../components/slotAvailability.ts";
import {
    type ConsultationSlot,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";
import { isBookingDraft } from "./bookingWorkflow.ts";

const RANGE_SIZE = 8;
const PERIODS = [
    { label: "Morning", from: "00:00", to: "12:00" },
    { label: "Afternoon", from: "12:00", to: "18:00" },
    { label: "Evening", from: "18:00", to: "24:00" },
] as const;

function dateLabel(date: string) {
    const value = new Date(`${date}T00:00:00`);
    return {
        weekday: value.toLocaleDateString("en-PH", { weekday: "short" }),
        day: value.getDate(),
        month: value.toLocaleDateString("en-PH", { month: "short" }),
    };
}

export default function Slots() {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        slots,
        bookings,
        selectedSlotId,
        setSelectedSlotId,
        getRemainingSeats,
        getSlot,
        refresh,
        isLoading,
        isInitialLoading,
        loadError,
    } = useStudentData();
    const bookingDraft = isBookingDraft(location.state)
        ? location.state
        : undefined;
    const selectedSlot = selectedSlotId ? getSlot(selectedSlotId) : undefined;
    const [now, setNow] = useState(Date.now);
    const todayKey = manilaDateKey(now);
    const firstRange = weekStart(todayKey);
    const [rangeStart, setRangeStart] = useState(() => {
        const first = weekStart(manilaDateKey());
        if (!selectedSlot || selectedSlot.date < first) return first;
        const difference =
            (Date.parse(selectedSlot.date) - Date.parse(first)) / 86_400_000;
        return addCalendarDays(
            first,
            Math.floor(difference / RANGE_SIZE) * RANGE_SIZE,
        );
    });
    const [requestedDate, setRequestedDate] = useState(
        selectedSlot?.date ?? "",
    );
    const [serverIds, setServerIds] = useState<Set<string> | null>(null);
    const [reload, setReload] = useState(0);
    const [scheduleError, setScheduleError] = useState("");
    const [scheduleLoading, setScheduleLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [modalSlot, setModalSlot] = useState<ConsultationSlot>();
    const [checking, setChecking] = useState(false);
    const [selectionError, setSelectionError] = useState("");
    const requestVersion = useRef(0);
    const checkingRef = useRef(false);
    const dates = Array.from({ length: RANGE_SIZE }, (_, index) =>
        addCalendarDays(rangeStart, index),
    );

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 15_000);
        return () => window.clearInterval(timer);
    }, []);

    // biome-ignore lint/correctness/useExhaustiveDependencies: The dependencies are correct; we only want to refresh when the reload counter changes.
    useEffect(() => {
        let cancelled = false;
        setScheduleLoading(true);
        setScheduleError("");
        // The context merges historical booking slots; the student endpoint
        // provides the authoritative set of currently open slot IDs.
        void Promise.all([getStudentSlots(), refresh()])
            .then(([freshSlots]) => {
                if (!cancelled) setServerIds(availableSlotIds(freshSlots));
            })
            .catch((error: unknown) => {
                console.error("Consultation schedule error:", error);

                if (!cancelled) {
                    setServerIds(null);
                    setScheduleError(
                        error instanceof Error
                            ? error.message
                            : "Could not refresh the consultation schedule.",
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setScheduleLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [refresh, reload]);

    useEffect(
        () => () => {
            requestVersion.current += 1;
        },
        [],
    );

    // The student endpoint returns only the authenticated group’s bookings.
    const activeBooking = bookings.find(isActiveBooking);
    const loading = scheduleLoading || isLoading;
    const unavailable = Boolean(scheduleError || loadError);
    const canPick = (slot: ConsultationSlot, time = now) =>
        serverIds?.has(slot.id) === true &&
        slot.isOpen !== false &&
        !slotHasPassed(slot, time) &&
        getRemainingSeats(slot) > 0;
    const availableDates = new Set(
        slots.filter((slot) => canPick(slot)).map((slot) => slot.date),
    );
    const dateIsAvailable = (date: string) =>
        date >= todayKey && availableDates.has(date);
    const selectedDate =
        dates.includes(requestedDate) && dateIsAvailable(requestedDate)
            ? requestedDate
            : (dates.find(dateIsAvailable) ?? "");
    const dateSlots = slots
        .filter((slot) => slot.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const clearSelection = () => {
        requestVersion.current += 1;
        checkingRef.current = false;
        setChecking(false);
        setModalOpen(false);
        setSelectedSlotId(null);
        setSelectionError("");
    };

    const changeRange = (direction: number) => {
        clearSelection();
        setRequestedDate("");
        setRangeStart((current) =>
            addCalendarDays(current, direction * RANGE_SIZE),
        );
    };

    const selectSlot = (slot: ConsultationSlot) => {
        if (
            loading ||
            unavailable ||
            activeBooking ||
            !canPick(slot, Date.now())
        )
            return;
        if (modalOpen && selectedSlotId === slot.id) {
            clearSelection();
            return;
        }
        if (modalOpen) return;
        setSelectionError("");
        setSelectedSlotId(slot.id);
        setModalSlot(slot);
        setModalOpen(true);
    };

    const continueToBooking = async () => {
        if (checkingRef.current) return;
        const slot = selectedSlotId ? getSlot(selectedSlotId) : undefined;
        if (
            !slot ||
            loading ||
            unavailable ||
            activeBooking ||
            !canPick(slot, Date.now())
        ) {
            setSelectionError(
                "This slot cannot be booked. Please refresh the schedule or choose another time.",
            );
            return;
        }
        const version = ++requestVersion.current;
        checkingRef.current = true;
        setChecking(true);
        setSelectionError("");
        try {
            const result = await verifyStudentSlot(slot.id);
            if (version !== requestVersion.current) return;
            setServerIds(result.ids);
            if (result.error || slotHasPassed(slot)) {
                setSelectionError(
                    result.error ||
                        "This consultation time has already passed.",
                );
                // Keep the dialog open so the student can read the error.
                void refresh().catch(() => undefined);
                return;
            }
            setModalOpen(false);
            navigate("/student/booking-confirmation", {
                state: { ...(bookingDraft ?? {}), slotId: slot.id },
            });
        } catch {
            if (version === requestVersion.current)
                setSelectionError(
                    "Could not verify availability. Please try again.",
                );
        } finally {
            if (version === requestVersion.current) {
                checkingRef.current = false;
                setChecking(false);
            }
        }
    };

    const continueDisabled =
        loading ||
        unavailable ||
        Boolean(activeBooking) ||
        !selectedSlot ||
        !canPick(selectedSlot);
    const retrySchedule = () => {
        clearSelection();
        setReload((value) => value + 1);
    };

    if (scheduleLoading || isInitialLoading)
        return <PageSkeleton kind="slots" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Consultation schedule</span>
                    <h1>Available slots</h1>
                    <p>
                        Choose a date and time for your group’s next
                        consultation.
                    </p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    onClick={() => navigate("/student/bookings")}
                >
                    <Icon name="file" size={17} /> My bookings
                </button>
            </div>
            <BookingStepper currentStep={1} />
            <section className="panel slot-picker min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold">Select a date</h2>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={retrySchedule}
                            disabled={loading || checking}
                        >
                            Refresh
                        </button>

                        <button
                            type="button"
                            className="icon-button disabled:opacity-40"
                            aria-label="Previous eight days"
                            disabled={rangeStart <= firstRange || checking}
                            onClick={() => changeRange(-1)}
                        >
                            <span className="rotate-180">
                                <Icon name="chevron" size={17} />
                            </span>
                        </button>

                        <button
                            type="button"
                            className="icon-button"
                            aria-label="Next eight days"
                            disabled={checking}
                            onClick={() => changeRange(1)}
                        >
                            <Icon name="chevron" size={17} />
                        </button>
                    </div>
                </div>
                <div
                    className="my-4 grid grid-cols-4 gap-2 lg:grid-cols-8"
                    aria-label="Consultation dates"
                >
                    {dates.map((date) => {
                        const label = dateLabel(date);
                        const enabled =
                            !loading && !unavailable && dateIsAvailable(date);
                        const selected = enabled && date === selectedDate;
                        const reason =
                            date < todayKey
                                ? "Past date"
                                : loading
                                  ? "Checking availability"
                                  : unavailable
                                    ? "Schedule unavailable"
                                    : "No available consultation times";
                        return (
                            <button
                                key={date}
                                type="button"
                                disabled={!enabled || checking}
                                aria-pressed={selected}
                                aria-label={`${formatDate(date, { weekday: "long" })}${enabled ? "" : `, ${reason}`}`}
                                title={enabled ? undefined : reason}
                                onClick={() => {
                                    if (selectedSlot?.date !== date)
                                        clearSelection();
                                    setRequestedDate(date);
                                }}
                                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border py-3 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-(--navy) ${selected ? "border-(--mustard) bg-(--mustard) text-(--navy) shadow-sm" : enabled ? "border-(--line) bg-white text-(--navy) hover:border-(--mustard)" : "cursor-not-allowed border-(--line) bg-slate-50 text-slate-500"}`}
                            >
                                <span>{label.weekday}</span>
                                <strong className="text-lg leading-none">
                                    {label.day}
                                </strong>
                                <small className="text-xs">{label.month}</small>
                            </button>
                        );
                    })}
                </div>

                {loading && (
                    <p role="status" className="my-3 text-sm text-(--muted)">
                        Loading consultation schedule…
                    </p>
                )}
                {unavailable && (
                    <p role="alert" className="my-3 text-sm text-(--red)">
                        {scheduleError || loadError}
                    </p>
                )}
                {!loading && !unavailable && !selectedDate && (
                    <div className="inline-empty">
                        <Icon name="info" size={17} />
                        <span>
                            No available consultation dates in this range. Try
                            the next eight days or{" "}
                            <button
                                type="button"
                                className="text-button"
                                onClick={() => navigate("/student/support")}
                            >
                                view support details.
                            </button>
                        </span>
                    </div>
                )}
                <div className="availability-heading">
                    <div>
                        <span className="eyebrow">
                            {selectedDate
                                ? formatDate(selectedDate)
                                : "No date selected"}
                        </span>

                        <h2>Select a consultation time</h2>
                    </div>
                </div>
                {activeBooking && (
                    <div className="inline-empty active-booking-notice">
                        <Icon name="info" size={17} />
                        <span>
                            Your group already has an active booking (
                            {activeBooking.reference}). Review it before making
                            another booking.{" "}
                            <button
                                className="text-button"
                                type="button"
                                onClick={() =>
                                    navigate(
                                        "/student/bookings/" +
                                            encodeURIComponent(
                                                activeBooking.reference,
                                            ),
                                    )
                                }
                            >
                                View current booking{" "}
                                <Icon name="arrow" size={14} />
                            </button>
                        </span>
                    </div>
                )}
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {PERIODS.map((period) => {
                        const periodSlots = dateSlots.filter(
                            (slot) =>
                                slot.startTime >= period.from &&
                                slot.startTime < period.to,
                        );
                        return (
                            <section
                                key={period.label}
                                className="min-w-0"
                                aria-label={`${period.label} consultation times`}
                            >
                                <h3 className="slot-column-header">
                                    {period.label}
                                </h3>
                                <div
                                    className="slot-vertical-list h-64 overflow-y-auto overscroll-contain pr-1"
                                    tabIndex={0}
                                    aria-label={`${period.label} time list`}
                                >
                                    {periodSlots.length ? (
                                        periodSlots.map((slot) => {
                                            const selected =
                                                selectedSlotId === slot.id;
                                            const expired = slotHasPassed(
                                                slot,
                                                now,
                                            );
                                            const eligible = canPick(slot);
                                            const locked =
                                                modalOpen && !selected;
                                            const disabled =
                                                loading ||
                                                unavailable ||
                                                !eligible ||
                                                Boolean(activeBooking) ||
                                                locked ||
                                                checking;
                                            const reason = expired
                                                ? "Expired"
                                                : !eligible
                                                  ? "Unavailable"
                                                  : activeBooking
                                                    ? "Active booking"
                                                    : locked
                                                      ? "Another time is selected"
                                                      : loading || unavailable
                                                        ? "Checking availability"
                                                        : "";
                                            return (
                                                <button
                                                    type="button"
                                                    key={slot.id}
                                                    className={`${selected && eligible ? "selected" : ""} shrink-0`}
                                                    disabled={disabled}
                                                    aria-pressed={
                                                        selected && eligible
                                                    }
                                                    title={reason || undefined}
                                                    onClick={() =>
                                                        selectSlot(slot)
                                                    }
                                                >
                                                    <Icon
                                                        name="clock"
                                                        size={16}
                                                    />
                                                    <span className="slot-time-label">
                                                        <strong>
                                                            {formatTime(
                                                                slot.startTime,
                                                            )}
                                                        </strong>
                                                        {reason && (
                                                            <small>
                                                                {reason}
                                                            </small>
                                                        )}
                                                    </span>
                                                    {selected && eligible && (
                                                        <Icon
                                                            name="check"
                                                            size={16}
                                                        />
                                                    )}
                                                </button>
                                            );
                                        })
                                    ) : (
                                        <p className="rounded-lg border border-dashed border-(--line) p-4 text-center text-xs text-(--muted)">
                                            {loading
                                                ? "Checking schedule…"
                                                : `No ${period.label.toLowerCase()} consultation times available.`}
                                        </p>
                                    )}
                                    {periodSlots.length > 0 &&
                                        !periodSlots.some((slot) =>
                                            canPick(slot),
                                        ) && (
                                            <p className="p-2 text-xs text-(--muted)">
                                                No available times remain in
                                                this period.
                                            </p>
                                        )}
                                </div>
                            </section>
                        );
                    })}
                </div>
                <div className="availability-note">
                    <Icon name="info" size={16} />
                    <span>
                        Bookings are submitted for review. Please double-check
                        the date and time before continuing.
                    </span>
                </div>
            </section>

            <BookingSummaryModal
                slot={selectedSlot ?? modalSlot}
                open={modalOpen}
                busy={checking}
                disabled={continueDisabled}
                error={selectionError}
                onDismiss={clearSelection}
                onContinue={continueToBooking}
            />
        </main>
    );
}
