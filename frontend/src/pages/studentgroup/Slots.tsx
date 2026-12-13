import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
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
} from "../../components/slotAvailability.ts";
import { useAuth } from "../../context/AuthContext";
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
    };
}

function rangeLabel(first: string, last: string) {
    const month = (date: string, year: boolean) =>
        new Date(date + "T00:00:00").toLocaleDateString("en-PH", {
            month: "long",
            year: year ? "numeric" : undefined,
        });
    if (first.slice(0, 7) === last.slice(0, 7)) return month(first, true);
    return (
        month(first, first.slice(0, 4) !== last.slice(0, 4)) +
        " – " +
        month(last, true)
    );
}

export default function Slots() {
    const { currentUser, isInitializing } = useAuth();
    if (isInitializing) return <PageSkeleton kind="slots" />;
    if (currentUser?.role !== "STUDENT_GROUP")
        return (
            <main className="student-page">
                <p role="alert">
                    Sign in with a student group account to view consultation
                    times.
                </p>
            </main>
        );
    return <Schedule key={currentUser.id} userId={currentUser.id} />;
}

function Schedule({ userId }: { userId: string }) {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        workspaceUserId,
        profile,
        slots: workspaceSlots,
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
    const ownsWorkspace = workspaceUserId === userId;
    const selectedSlot =
        ownsWorkspace && selectedSlotId ? getSlot(selectedSlotId) : undefined;
    const [now, setNow] = useState(Date.now);
    const todayKey = manilaDateKey(now);
    const [rangeStart, setRangeStart] = useState(() => {
        const first = todayKey;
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
    // Keep the last verified list if the context updates before the ID request.
    const [previousSlots, setPreviousSlots] = useState<
        ConsultationSlot[] | null
    >(null);
    const slots = previousSlots ?? workspaceSlots;
    const [scheduleError, setScheduleError] = useState(false);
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

    const scheduleRequest = useRef(0);
    const loadSchedule = useCallback(async () => {
        const version = ++scheduleRequest.current;
        setScheduleLoading(true);
        // Context also includes historical slots. Only the student endpoint
        // can identify the currently published, bookable IDs.
        const [schedule, workspace] = await Promise.allSettled([
            getStudentSlots(),
            refresh(),
        ]);
        if (version !== scheduleRequest.current) return;
        if (
            schedule.status === "fulfilled" &&
            workspace.status === "fulfilled"
        ) {
            setServerIds(availableSlotIds(schedule.value));
            setPreviousSlots(null);
            setScheduleError(false);
        } else {
            setScheduleError(true);
        }
        setNow(Date.now());
        setScheduleLoading(false);
    }, [refresh]);

    useEffect(() => {
        void loadSchedule();
        return () => {
            scheduleRequest.current += 1;
        };
    }, [loadSchedule]);

    useEffect(
        () => () => {
            requestVersion.current += 1;
        },
        [],
    );

    // The existing client restriction is group-wide, including during confirmation.
    const activeBooking = ownsWorkspace && bookings.find(isActiveBooking);
    const loading = scheduleLoading || isLoading;
    const hasSchedule = ownsWorkspace && serverIds !== null;
    const unavailable = !hasSchedule || scheduleError || Boolean(loadError);
    const canPick = (slot: ConsultationSlot, time = now) =>
        ownsWorkspace &&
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
            direction < 0 && addCalendarDays(current, -RANGE_SIZE) < todayKey
                ? todayKey
                : addCalendarDays(current, direction * RANGE_SIZE),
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
    function renderTime(slot: ConsultationSlot) {
        const eligible = canPick(slot);
        // Carried bookings no longer reserve their original time.
        const bookedByGroup =
            ownsWorkspace &&
            bookings.some(
                (booking) =>
                    booking.slotId === slot.id &&
                    booking.groupCode === profile.groupCode &&
                    isActiveBooking(booking) &&
                    !booking.carryForward &&
                    !["FAKE", "DUPLICATE"].includes(booking.reviewResult ?? ""),
            );
        const selected =
            !bookedByGroup && selectedSlotId === slot.id && eligible;
        const disabled =
            loading ||
            unavailable ||
            !eligible ||
            Boolean(activeBooking) ||
            (modalOpen && !selected) ||
            checking;
        const reason = bookedByGroup
            ? "Your booking"
            : slotHasPassed(slot, now)
              ? "Past"
              : !eligible
                ? "Unavailable"
                : "";
        return (
            <button
                key={slot.id}
                type="button"
                className={selected ? "selected" : undefined}
                data-booked-by-group={bookedByGroup || undefined}
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => selectSlot(slot)}
            >
                <span>
                    {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                </span>
                {reason && <small>{reason}</small>}
                {selected && <Icon name="check" size={16} />}
            </button>
        );
    }

    function renderPeriod(period: (typeof PERIODS)[number]) {
        const periodSlots = dateSlots.filter(
            (slot) =>
                slot.startTime >= period.from && slot.startTime < period.to,
        );
        return (
            <section
                key={period.label}
                aria-label={period.label + " consultation times"}
            >
                <h3 className="slot-column-header">{period.label}</h3>
                <div
                    key={selectedDate}
                    className="slot-vertical-list h-64 overflow-y-auto overscroll-contain pr-1"
                    tabIndex={0}
                    role="group"
                    aria-label={period.label + " time list"}
                    aria-describedby={
                        activeBooking ? "booking-restriction" : undefined
                    }
                >
                    {periodSlots.map(renderTime)}
                    {!periodSlots.length && !unavailable && (
                        <p>No times available</p>
                    )}
                </div>
            </section>
        );
    }

    if (isInitialLoading || (!hasSchedule && loading))
        return <PageSkeleton kind="slots" />;

    return (
        <main className="student-page available-slots">
            <header className="page-header">
                <div>
                    <h1>Available slots</h1>
                    <p>
                        Choose a date and time for your group's next
                        consultation.
                    </p>
                </div>
            </header>
            <BookingStepper currentStep={1} />
            {activeBooking && (
                <aside className="slot-restriction" id="booking-restriction">
                    <Icon name="info" size={18} />
                    <div>
                        <h2>You already have an active booking</h2>
                        <p>
                            Your group cannot select another consultation time
                            while this booking is active.
                        </p>
                    </div>
                    <Link
                        to={
                            "/student/bookings/" +
                            encodeURIComponent(activeBooking.reference)
                        }
                    >
                        View current booking <Icon name="arrow" size={14} />
                    </Link>
                </aside>
            )}
            <section
                className="panel slot-picker"
                aria-label="Consultation schedule"
            >
                <div className="schedule-toolbar">
                    <h2 aria-live="polite">
                        {rangeLabel(rangeStart, dates[RANGE_SIZE - 1])}
                    </h2>
                    <div className="schedule-actions">
                        <button
                            type="button"
                            className="schedule-refresh"
                            aria-label={
                                loading
                                    ? "Refreshing schedule"
                                    : "Refresh schedule"
                            }
                            aria-busy={loading}
                            aria-disabled={loading || checking}
                            onClick={() => {
                                if (loading || checkingRef.current) return;
                                if (hasSchedule) setPreviousSlots(slots);
                                void loadSchedule();
                            }}
                        >
                            <svg
                                width="17"
                                height="17"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M20 11a8 8 0 1 0-2 6.4M20 5v6h-6" />
                            </svg>
                            <span>{loading ? "Refreshing…" : "Refresh"}</span>
                        </button>
                        <button
                            type="button"
                            aria-label="Previous eight days"
                            disabled={rangeStart <= todayKey || checking}
                            onClick={() => changeRange(-1)}
                        >
                            <span className="rotate-180">
                                <Icon name="chevron" size={17} />
                            </span>
                        </button>
                        <button
                            type="button"
                            aria-label="Next eight days"
                            disabled={checking}
                            onClick={() => changeRange(1)}
                        >
                            <Icon name="chevron" size={17} />
                        </button>
                    </div>
                </div>
                {unavailable && !loading && (
                    <p className="schedule-error" role="alert">
                        {hasSchedule
                            ? "Couldn’t refresh the schedule. Previously loaded times may be out of date. Refresh before selecting a time."
                            : "Couldn’t load the consultation schedule. Select Refresh to try again."}
                    </p>
                )}
                {hasSchedule && (
                    <>
                        <div
                            className="schedule-dates"
                            role="group"
                            aria-label="Consultation dates"
                        >
                            {dates.map((date) => {
                                const { weekday, day } = dateLabel(date);
                                const enabled = dateIsAvailable(date);
                                const reason =
                                    date < todayKey
                                        ? "Past date"
                                        : "No available consultation times";
                                return (
                                    <button
                                        key={date}
                                        type="button"
                                        disabled={!enabled || checking}
                                        aria-current={
                                            date === todayKey
                                                ? "date"
                                                : undefined
                                        }
                                        aria-pressed={date === selectedDate}
                                        aria-label={
                                            formatDate(date, {
                                                weekday: "long",
                                            }) + (enabled ? "" : ", " + reason)
                                        }
                                        title={enabled ? undefined : reason}
                                        data-past={date < todayKey}
                                        onClick={() => {
                                            if (selectedSlot?.date !== date)
                                                clearSelection();
                                            setRequestedDate(date);
                                        }}
                                    >
                                        <span>{weekday}</span>
                                        <strong>{day}</strong>
                                    </button>
                                );
                            })}
                        </div>
                        {!selectedDate && !unavailable && !loading && (
                            <p className="schedule-empty" role="status">
                                No available times in this range. Try the next
                                eight days or{" "}
                                <Link to="/student/support">
                                    view support details
                                </Link>
                                .
                            </p>
                        )}
                        {selectedDate && (
                            <>
                                <h2 className="schedule-heading">
                                    Select a consultation time
                                </h2>
                                <div className="schedule-periods">
                                    {PERIODS.map(renderPeriod)}
                                </div>
                                <p className="schedule-note">
                                    Bookings are submitted for review.
                                </p>
                            </>
                        )}
                    </>
                )}
            </section>
            <BookingSummaryModal
                slot={selectedSlot ?? modalSlot}
                open={modalOpen}
                busy={checking}
                disabled={continueDisabled}
                error={
                    selectionError ||
                    (modalOpen && !loading && continueDisabled
                        ? "This time can no longer be verified. Close this window and refresh the schedule."
                        : "")
                }
                onDismiss={clearSelection}
                onContinue={continueToBooking}
            />
        </main>
    );
}
