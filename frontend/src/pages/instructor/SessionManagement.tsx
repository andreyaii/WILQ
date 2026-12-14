import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getInstructorDayStatus, reopenToday } from "../../api/booking";
import { formatConsultationTime } from "../../components/BookingConsultationInfo";
import BookingReference from "../../components/BookingReference";
import BookingStatusBadge from "../../components/BookingStatusBadge";
import PageSkeleton from "../../components/PageSkeleton";
import {
    manilaDateKey,
    slotHasPassed,
} from "../../components/slotAvailability";
import { useAuth } from "../../context/AuthContext";
import {
    type Booking,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext";
import { Feedback, ProfileDialog } from "../common/ProfileDialogs";
import { useFeedback } from "../common/ProfileForm";
import { BookingSuccessToast } from "../nas/NasComponents";
import Availability from "./Availability";

const views = ["Today's sessions", "Manage availability"] as const;

type Confirmation =
    | { kind: "reopen"; date: string }
    | { kind: "end" | "no-show"; reference: string }
    | { kind: "close"; date: string; references: string[] };

export default function SessionManagement() {
    const { currentUser, isInitializing } = useAuth();
    const {
        bookings,
        slots,
        sessions,
        refresh,
        setSlotOpen,
        startConsultation,
        pauseConsultation,
        resumeConsultation,
        endConsultation,
        noShowConsultation,
        endForToday,
        isInitialLoading,
        isLoading,
        loadError,
        workspaceUserId,
    } = useStudentData();
    const [view, setView] = useState(0);
    const availability = view === 1;
    const [now, setNow] = useState(Date.now);
    const todayKey = manilaDateKey(now);
    const [day, setDay] = useState<{
        date: string;
        closed: boolean | null;
        error?: string;
    }>();
    const dayRequest = useRef(0);
    const showStatusError = day?.date === todayKey && day.error;
    const dayClosed = day?.date === todayKey ? day.closed : null;
    const [dialog, setDialog] = useState<Confirmation | null>(null);
    const [selected, setSelected] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const [error, setError] = useState("");
    const [success, notify] = useFeedback(3000);
    const refreshOnEntry = useRef(!isInitialLoading && !isLoading);
    const locked = busy || isLoading || !!loadError;

    const slotsById = useMemo(
        () => new Map(slots.map((slot) => [slot.id, slot])),
        [slots],
    );

    const approvedQueue = useMemo(
        () =>
            bookings
                .filter(
                    (booking) =>
                        booking.status === "Approved" &&
                        booking.reviewResult === "VALID" &&
                        !booking.carryForward &&
                        dayClosed !== true &&
                        slotsById.get(booking.slotId)?.date === todayKey,
                )
                .sort((left, right) => {
                    const leftSlot = slotsById.get(left.slotId);
                    const rightSlot = slotsById.get(right.slotId);
                    return (
                        `${leftSlot?.date ?? ""}${leftSlot?.startTime ?? ""}`.localeCompare(
                            `${rightSlot?.date ?? ""}${rightSlot?.startTime ?? ""}`,
                        ) || left.reference.localeCompare(right.reference)
                    );
                }),
        [bookings, dayClosed, slotsById, todayKey],
    );
    const carriedForwardQueue = useMemo(
        () =>
            bookings
                .filter(
                    (booking) =>
                        booking.status === "Approved" && booking.carryForward,
                )
                .sort((left, right) =>
                    (left.carryForwardDate ?? "").localeCompare(
                        right.carryForwardDate ?? "",
                    ),
                ),
        [bookings],
    );
    const movableQueue = useMemo(
        () =>
            approvedQueue.filter(
                (booking) =>
                    !booking.movedForward &&
                    booking.operationalStatus === "Approved" &&
                    !sessions[booking.reference],
            ),
        [approvedQueue, sessions],
    );
    const activeSessionEntry = Object.entries(sessions).find(
        ([, session]) =>
            session.status === "In Progress" || session.status === "Paused",
    );
    const activeBooking = activeSessionEntry
        ? (bookings.find(
              (booking) => booking.reference === activeSessionEntry[0],
          ) ?? null)
        : null;
    const currentBooking = activeBooking ?? approvedQueue[0] ?? null;
    const currentSessionStatus = currentBooking
        ? (sessions[currentBooking.reference]?.status ?? "Not Started")
        : "Not Started";

    const upcoming = approvedQueue.filter((b) => b !== currentBooking);
    const reference = currentBooking?.reference;
    const expected = currentBooking?.expectedStartAt;
    // Spring returns a Manila LocalDateTime without a zone offset.
    const expectedAt = expected ? Date.parse(expected + "+08:00") : NaN;
    const noShowAllowed = expectedAt <= now;
    const canStart =
        dayClosed === false &&
        currentBooking?.operationalStatus === "Approved" &&
        !activeSessionEntry;
    const canClose = dayClosed === false && !activeSessionEntry;
    const changed =
        dialog &&
        !busy &&
        (dialog.kind === "reopen"
            ? dialog.date !== todayKey || dayClosed !== true
            : dialog.kind === "close"
              ? !canClose ||
                dialog.date !== todayKey ||
                dialog.references.length !== movableQueue.length ||
                movableQueue.some(
                    (b, i) => dialog.references[i] !== b.reference,
                )
              : dialog.reference !== reference ||
                (dialog.kind === "end"
                    ? currentSessionStatus !== "In Progress"
                    : !canStart || !noShowAllowed));

    const loadDay = useCallback(async () => {
        if (isInitializing || currentUser?.role !== "INSTRUCTOR") return;
        const id = ++dayRequest.current;
        setDay(undefined);
        try {
            const closed = await getInstructorDayStatus(todayKey);
            if (id === dayRequest.current) setDay({ date: todayKey, closed });
        } catch (reason) {
            if (id === dayRequest.current)
                setDay({
                    date: todayKey,
                    closed: null,
                    error:
                        reason instanceof Error
                            ? reason.message
                            : "Could not load today's status.",
                });
        }
    }, [currentUser, isInitializing, todayKey]);

    useEffect(() => {
        if (refreshOnEntry.current) {
            refreshOnEntry.current = false;
            void refresh().catch(() => undefined);
        }
        void loadDay();
        const timer = window.setInterval(() => setNow(Date.now()), 10000);
        function reload() {
            setNow(Date.now());
            void loadDay();
            void refresh().catch(() => undefined);
        }
        window.addEventListener("focus", reload);
        return () => {
            dayRequest.current++;
            window.clearInterval(timer);
            window.removeEventListener("focus", reload);
        };
    }, [loadDay, refresh]);

    useEffect(() => {
        if (!Number.isFinite(expectedAt) || noShowAllowed) return;
        const timer = window.setTimeout(
            () => setNow(Date.now()),
            Math.min(expectedAt - Date.now(), 86400000),
        );
        return () => window.clearTimeout(timer);
    }, [expectedAt, noShowAllowed]);

    function time(booking: Booking) {
        const slot = slotsById.get(booking.slotId);
        const range = formatConsultationTime(slot?.startTime, slot?.endTime);
        return slot && slot.date !== todayKey
            ? formatDate(slot.date) + " " + range
            : range;
    }
    async function run(operation: () => Promise<string>) {
        if (pending.current || locked || changed) return;
        const trigger = document.activeElement;
        pending.current = true;
        setBusy(true);
        setError("");
        notify("");
        try {
            const message = await operation();
            setDialog(null);
            notify(message);
        } catch (reason) {
            if (!dialog || dialog.kind === "close" || dialog.kind === "reopen")
                void loadDay();
            setError(
                reason instanceof Error
                    ? reason.message
                    : "The update failed. Please try again.",
            );
        } finally {
            pending.current = false;
            setBusy(false);
            requestAnimationFrame(() => {
                if (document.activeElement !== document.body) return;
                if (trigger instanceof HTMLElement && trigger.isConnected)
                    trigger.focus();
                if (document.activeElement !== document.body) return;
                const next = document.querySelector<HTMLButtonElement>(
                    ".instructor-page .session-controls button:enabled",
                );
                (
                    next ?? document.getElementById("session-tab-" + view)
                )?.focus();
            });
        }
    }
    function control(action: typeof startConsultation, message: string) {
        if (!reference) return;
        void run(async () => {
            const result = await action(reference);
            if (!result.success) throw new Error(result.error);
            return message;
        });
    }
    function confirm() {
        if (!dialog) return;
        if (dialog.kind === "reopen") {
            void run(async () => {
                await reopenToday(dialog.date);
                dayRequest.current++;
                setDay({ date: dialog.date, closed: false });
                await refresh().catch(() => undefined);
                return "Consultations reopened for today.";
            });
            return;
        }
        if (dialog.kind === "end")
            control(endConsultation, "Consultation ended.");
        else if (dialog.kind === "no-show")
            control(noShowConsultation, "Group marked as a no-show.");
        else
            void run(async () => {
                const result = await endForToday(selected);
                dayRequest.current++;
                setDay({ date: result.date, closed: true });
                return (
                    "Day closed. " +
                    result.assigned +
                    " assigned, " +
                    result.pending +
                    " waiting" +
                    (result.failed ? ", " + result.failed + " failed" : "") +
                    "."
                );
            });
    }
    function open(value: Confirmation | null) {
        setError("");
        setDialog(value);
        setSelected([]);
    }
    function renderSelection() {
        if (!movableQueue.length)
            return <p>No eligible groups remain to carry forward.</p>;
        const allSelected = selected.length === movableQueue.length;
        return (
            <fieldset className="carry-selection" disabled={busy || !!changed}>
                <legend>Carry forward</legend>
                {movableQueue.length > 1 && (
                    <label>
                        <input
                            type="checkbox"
                            ref={(input) => {
                                if (input)
                                    input.indeterminate =
                                        selected.length > 0 && !allSelected;
                            }}
                            checked={allSelected}
                            onChange={(e) =>
                                setSelected(
                                    e.target.checked
                                        ? movableQueue.map((b) => b.reference)
                                        : [],
                                )
                            }
                        />
                        Select all ({movableQueue.length})
                    </label>
                )}
                {movableQueue.map((booking) => {
                    const { reference, groupName } = booking;
                    return (
                        <label key={reference}>
                            <input
                                type="checkbox"
                                checked={selected.includes(reference)}
                                onChange={(e) =>
                                    setSelected(
                                        e.target.checked
                                            ? [...selected, reference]
                                            : selected.filter(
                                                  (item) => item !== reference,
                                              ),
                                    )
                                }
                            />
                            <span>
                                <strong>{groupName || reference}</strong>
                                {time(booking)}
                            </span>
                        </label>
                    );
                })}
                {!selected.length && (
                    <p>Select at least one group to continue.</p>
                )}
            </fieldset>
        );
    }
    function renderConsultation() {
        if (!currentBooking) return null;
        return (
            <>
                <div className="instructor-panel-heading">
                    <h2>
                        {activeBooking
                            ? "Current consultation"
                            : "Next consultation"}
                    </h2>
                    <BookingStatusBadge status={currentSessionStatus} />
                </div>
                <div className="verification-group">
                    <h3>
                        {currentBooking.groupName || currentBooking.reference}
                    </h3>
                    {currentBooking.groupCode && (
                        <span>{currentBooking.groupCode}</span>
                    )}
                    <dl className="submission-facts">
                        <div>
                            <dt>Booking type</dt>
                            <dd>{currentBooking.purpose}</dd>
                        </div>
                        <div>
                            <dt>Scheduled time</dt>
                            <dd>{time(currentBooking)}</dd>
                        </div>
                        {currentBooking.actualStartAt && (
                            <div>
                                <dt>Actual start</dt>
                                <dd>
                                    {formatTime(
                                        currentBooking.actualStartAt.slice(
                                            11,
                                            16,
                                        ),
                                    )}
                                </dd>
                            </div>
                        )}
                    </dl>
                </div>
                <BookingReference reference={currentBooking.reference} />
                <div className="session-controls">
                    {currentSessionStatus === "Not Started" && (
                        <>
                            <button
                                className="primary-button book-consultation"
                                type="button"
                                disabled={locked || !canStart}
                                onClick={() =>
                                    control(
                                        startConsultation,
                                        "Consultation started.",
                                    )
                                }
                            >
                                Start consultation
                            </button>
                            <button
                                className="secondary-button session-danger"
                                type="button"
                                disabled={locked || !canStart || !noShowAllowed}
                                onClick={() =>
                                    open({
                                        kind: "no-show",
                                        reference: currentBooking.reference,
                                    })
                                }
                            >
                                Mark no-show
                            </button>
                        </>
                    )}
                    {currentSessionStatus === "In Progress" && (
                        <>
                            <button
                                type="button"
                                className="secondary-button"
                                disabled={locked}
                                onClick={() =>
                                    control(
                                        pauseConsultation,
                                        "Consultation paused.",
                                    )
                                }
                            >
                                Pause consultation
                            </button>
                            <button
                                type="button"
                                className="secondary-button session-danger"
                                disabled={locked}
                                onClick={() =>
                                    open({
                                        kind: "end",
                                        reference: currentBooking.reference,
                                    })
                                }
                            >
                                End consultation
                            </button>
                        </>
                    )}
                    {currentSessionStatus === "Paused" && (
                        <button
                            type="button"
                            className="primary-button book-consultation"
                            disabled={locked}
                            onClick={() =>
                                control(
                                    resumeConsultation,
                                    "Consultation resumed.",
                                )
                            }
                        >
                            Resume consultation
                        </button>
                    )}
                </div>
                {canStart && !noShowAllowed && (
                    <p className="session-hint">
                        {expected
                            ? "Mark no-show becomes available at " +
                              formatTime(expected.slice(11, 16)) +
                              "."
                            : "No-show requires a confirmed expected start time."}
                    </p>
                )}
                {currentSessionStatus === "Paused" && (
                    <p className="session-hint">
                        Resume the consultation before ending it.
                    </p>
                )}
            </>
        );
    }

    function renderSessions() {
        return (
            <>
                <div className="session-day">
                    <strong>
                        {formatDate(todayKey, {
                            weekday: "long",
                            month: "long",
                        })}
                    </strong>
                    <span role="status">
                        {dayClosed === true
                            ? "Consultations ended for today"
                            : dayClosed === false
                              ? "Consultations open"
                              : showStatusError
                                ? "Status unavailable"
                                : "Checking day status..."}
                    </span>
                    {activeSessionEntry && (
                        <span>
                            Finish the current consultation before ending the
                            day.
                        </span>
                    )}
                </div>
                <div className="instructor-session-grid">
                    <section className="panel instructor-panel">
                        {currentBooking ? (
                            renderConsultation()
                        ) : (
                            <p>
                                {loadError
                                    ? "Session information unavailable."
                                    : dayClosed
                                      ? "Reopen consultations to manage remaining slots or start eligible sessions today."
                                      : isLoading
                                        ? "Refreshing sessions..."
                                        : "No eligible consultations scheduled for today."}
                            </p>
                        )}
                    </section>
                    {upcoming.length > 0 && (
                        <section className="panel instructor-panel">
                            <h2>Upcoming groups</h2>
                            <ul>
                                {upcoming.map((b) => (
                                    <li
                                        key={b.reference}
                                        className="session-row"
                                    >
                                        <div>
                                            <strong>
                                                {b.groupName || b.reference}
                                            </strong>
                                            <span>{time(b)}</span>
                                        </div>
                                        <span className="status state-waiting">
                                            Waiting
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </>
        );
    }
    const confirmLabel =
        dialog?.kind === "reopen"
            ? "Reopen consultations"
            : dialog?.kind === "close"
              ? "End for Today"
              : dialog?.kind === "end"
                ? "End consultation"
                : "Mark no-show";

    if (isInitialLoading) return <PageSkeleton kind="session-management" />;
    return (
        <main className="student-page available-slots instructor-page">
            <header className="page-header">
                <div>
                    <h1>Session management</h1>
                    <p>Manage consultations and booking availability.</p>
                </div>
            </header>
            <BookingSuccessToast message={success} />
            <div className="session-toolbar">
                <div
                    className="tabs session-tabs"
                    role="tablist"
                    aria-label="Session management view"
                >
                    {views.map((name, index) => (
                        <button
                            type="button"
                            key={name}
                            role="tab"
                            id={"session-tab-" + index}
                            aria-controls={"session-panel-" + index}
                            aria-selected={view === index}
                            tabIndex={view === index ? 0 : -1}
                            onKeyDown={(event) => {
                                const key = event.key;
                                if (
                                    ![
                                        "ArrowLeft",
                                        "ArrowRight",
                                        "Home",
                                        "End",
                                    ].includes(key)
                                )
                                    return;
                                event.preventDefault();
                                const next =
                                    key === "Home"
                                        ? 0
                                        : key === "End"
                                          ? 1
                                          : 1 - index;
                                const tab = document.getElementById(
                                    "session-tab-" + next,
                                );
                                tab?.focus();
                                tab?.click();
                            }}
                            className={view === index ? "active" : ""}
                            onClick={() => {
                                setView(index);
                                setError("");
                            }}
                            disabled={busy}
                        >
                            {name}
                        </button>
                    ))}
                </div>
                {dayClosed === true && workspaceUserId === currentUser?.id && (
                    <button
                        type="button"
                        className="secondary-button"
                        aria-haspopup="dialog"
                        disabled={locked}
                        onClick={() => open({ kind: "reopen", date: todayKey })}
                    >
                        Reopen today's consultations
                    </button>
                )}
                {!availability &&
                    dayClosed === false &&
                    workspaceUserId === currentUser?.id && (
                        <button
                            type="button"
                            className="secondary-button session-danger"
                            disabled={locked || !canClose}
                            onClick={() =>
                                open({
                                    kind: "close",
                                    date: todayKey,
                                    references: movableQueue.map(
                                        (b) => b.reference,
                                    ),
                                })
                            }
                        >
                            End for Today
                        </button>
                    )}
            </div>
            {showStatusError && (
                <div role="alert" className="form-error">
                    Today's status is unavailable. {showStatusError}
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={loadDay}
                    >
                        Retry
                    </button>
                </div>
            )}
            {error && !dialog && (
                <p role="alert" className="form-error">
                    {error}
                </p>
            )}
            {workspaceUserId === currentUser?.id && (
                <>
                    <div
                        id="session-panel-1"
                        role="tabpanel"
                        aria-labelledby="session-tab-1"
                        hidden={!availability}
                    >
                        {availability && (
                            <Availability
                                slots={slots}
                                today={todayKey}
                                now={now}
                                dayClosed={dayClosed}
                                locked={locked}
                                onChange={(slot) =>
                                    void run(async () => {
                                        if (slotHasPassed(slot))
                                            throw new Error(
                                                "This consultation time has passed.",
                                            );
                                        await setSlotOpen(
                                            slot.id,
                                            !slot.isOpen,
                                        );
                                        return slot.isOpen
                                            ? "Consultation slot closed."
                                            : "Consultation slot opened.";
                                    })
                                }
                            />
                        )}
                    </div>
                    <div
                        id="session-panel-0"
                        role="tabpanel"
                        aria-labelledby="session-tab-0"
                        hidden={availability}
                    >
                        {!availability && renderSessions()}
                    </div>
                    {carriedForwardQueue.length > 0 && (
                        <section className="panel instructor-panel session-carry">
                            <h2>Waiting for reassignment</h2>
                            <p className="session-hint">
                                Newly opened slots go to eligible waiting groups
                                before other students can book them.
                            </p>
                            <ul>
                                {carriedForwardQueue.map((b) => (
                                    <li
                                        className="session-row"
                                        key={b.reference}
                                    >
                                        <strong>
                                            {b.groupName || b.reference}
                                        </strong>
                                        {b.carryForwardDate && (
                                            <span>
                                                Eligible from{" "}
                                                {formatDate(b.carryForwardDate)}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </>
            )}

            {dialog && (
                <div className="group-profile nas-dialog-host">
                    <ProfileDialog
                        title={
                            dialog.kind === "close"
                                ? "End consultations for today?"
                                : confirmLabel + "?"
                        }
                        busy={busy}
                        initialFocus="cancel"
                        descriptionId="session-confirm-description"
                        onCancel={() => open(null)}
                        closeOnBackdrop
                    >
                        {dialog.kind === "reopen" ? (
                            <p id="session-confirm-description">
                                Reopen {formatDate(dialog.date)}? Students can
                                book remaining open, unreserved slots
                                immediately. Eligible sessions can start again.
                                Closed slots stay closed and carried-forward
                                groups keep their assignments.
                            </p>
                        ) : dialog.kind === "close" ? (
                            <>
                                <p id="session-confirm-description">
                                    Selected groups move to the earliest
                                    eligible future slots in queue order. Groups
                                    without a slot remain waiting. Unselected
                                    bookings stay on today's schedule and cannot
                                    start while the day is closed.
                                </p>
                                {renderSelection()}
                            </>
                        ) : (
                            <p id="session-confirm-description">
                                {dialog.kind === "end"
                                    ? "End the consultation for "
                                    : "Mark "}
                                <strong>
                                    {currentBooking?.groupName ||
                                        dialog.reference}
                                </strong>
                                {dialog.kind === "end"
                                    ? "?"
                                    : " as a no-show? The group will need to book another consultation."}
                            </p>
                        )}
                        {(changed || error || loadError) && (
                            <Feedback
                                error
                                message={
                                    changed
                                        ? "The schedule has changed. Cancel and review the current sessions."
                                        : error || loadError
                                }
                            />
                        )}
                        <div className="gp-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                data-dialog-initial-focus
                                disabled={busy}
                                onClick={() => open(null)}
                            >
                                {dialog.kind === "close"
                                    ? "Keep day open"
                                    : "Cancel"}
                            </button>
                            <button
                                type="button"
                                className="primary-button"
                                disabled={
                                    locked ||
                                    !!changed ||
                                    (dialog.kind === "close" &&
                                        movableQueue.length > 0 &&
                                        !selected.length)
                                }
                                onClick={confirm}
                            >
                                {busy ? "Saving..." : confirmLabel}
                            </button>
                        </div>
                    </ProfileDialog>
                </div>
            )}
        </main>
    );
}
