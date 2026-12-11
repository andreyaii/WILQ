import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    manilaDateKey,
    slotHasPassed,
} from "../../components/slotAvailability.ts";
import {
    type ConsultationSessionStatus,
    type ConsultationSlot,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

function isFutureSlot(slot: ConsultationSlot) {
    return !slotHasPassed(slot);
}

function SessionBadge({
    status,
}: {
    status: ConsultationSessionStatus | "Not Started";
}) {
    return (
        <span
            className={
                "instructor-session-badge session-" +
                status.toLowerCase().replace(" ", "-")
            }
        >
            <i />
            {status}
        </span>
    );
}

export default function SessionManagement() {
    const {
        bookings,
        slots,
        sessions,
        refresh,
        getBookingSchedule,
        setSlotOpen,
        startConsultation,
        pauseConsultation,
        resumeConsultation,
        endConsultation,
        noShowConsultation,
        moveRemainingBookings,
        isInitialLoading,
    } = useStudentData();
    const [selectedDate, setSelectedDate] = useState("");
    const [selectedMoveReferences, setSelectedMoveReferences] = useState<
        string[]
    >([]);
    const [isMovingBookings, setIsMovingBookings] = useState(false);
    const [feedback, setFeedback] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    const slotsById = useMemo(
        () => new Map(slots.map((slot) => [slot.id, slot])),
        [slots],
    );
    const todayKey = manilaDateKey();
    const approvedQueue = useMemo(
        () =>
            bookings
                .filter(
                    (booking) =>
                        booking.status === "Approved" &&
                        booking.reviewResult === "VALID" &&
                        !booking.carryForward &&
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
        [bookings, slotsById, todayKey],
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
        () => approvedQueue.filter((booking) => !booking.movedForward),
        [approvedQueue],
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
    const currentSchedule = currentBooking
        ? getBookingSchedule(currentBooking.reference)
        : undefined;
    const futureSlots = useMemo(
        () =>
            slots
                .filter(isFutureSlot)
                .sort((left, right) =>
                    (left.date + left.startTime).localeCompare(
                        right.date + right.startTime,
                    ),
                ),
        [slots],
    );
    const slotDates = useMemo(
        () => [...new Set(futureSlots.map((slot) => slot.date))],
        [futureSlots],
    );
    const slotsForDate = futureSlots.filter(
        (slot) => slot.date === selectedDate,
    );

    useEffect(() => {
        if (!slotDates.includes(selectedDate)) {
            setSelectedDate(slotDates[0] ?? "");
        }
    }, [selectedDate, slotDates]);

    useEffect(() => {
        const refreshData = () => {
            void refresh().catch(() => undefined);
        };
        refreshData();
        window.addEventListener("focus", refreshData);
        return () => window.removeEventListener("focus", refreshData);
    }, [refresh]);

    const runControl = async (
        action: (reference: string) =>
            | {
                  success: boolean;
                  error?: string;
              }
            | Promise<{
                  success: boolean;
                  error?: string;
              }>,
        successMessage: string,
    ) => {
        if (!currentBooking) return;
        try {
            const result = await action(currentBooking.reference);
            setFeedback(
                result.success
                    ? { type: "success", message: successMessage }
                    : {
                          type: "error",
                          message:
                              result.error ??
                              "The session could not be updated.",
                      },
            );
        } catch (error) {
            setFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "The session could not be updated.",
            });
        }
    };

    const handleSlotOpenChange = async (slotId: string, isOpen: boolean) => {
        try {
            await setSlotOpen(slotId, isOpen);
            setFeedback({
                type: "success",
                message: `Consultation slot ${isOpen ? "opened" : "closed"}.`,
            });
        } catch (error) {
            setFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "The consultation slot could not be updated.",
            });
        }
    };

    const handleEnd = () => {
        if (!currentBooking) return;
        const confirmed = window.confirm(
            `End the consultation for ${currentBooking.groupName ?? "this group"} (${currentBooking.reference})?`,
        );
        if (confirmed) {
            runControl(
                endConsultation,
                "Consultation ended. The next approved group is now eligible.",
            );
        }
    };

    const handleNoShow = () => {
        if (!currentBooking) return;
        const confirmed = window.confirm(
            `Mark ${currentBooking.groupName ?? "this group"} (${currentBooking.reference}) as a no-show? They will need to book another consultation.`,
        );
        if (confirmed) {
            void runControl(
                noShowConsultation,
                "Group marked no-show. They have been notified to rebook.",
            );
        }
    };

    const moveGroups = async (references: string[]) => {
        if (!references.length || isMovingBookings) return;
        const confirmed = window.confirm(
            `Move ${references.length} remaining group${references.length === 1 ? "" : "s"} to the next available instructor slots? Already-moved bookings cannot be moved again.`,
        );
        if (!confirmed) return;
        setIsMovingBookings(true);
        setFeedback(null);
        try {
            await moveRemainingBookings(references);
            setSelectedMoveReferences([]);
            setFeedback({
                type: "success",
                message: `${references.length} group${references.length === 1 ? "" : "s"} moved to the next available instructor day.`,
            });
        } catch (error) {
            setFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "The selected groups could not be moved.",
            });
        } finally {
            setIsMovingBookings(false);
        }
    };

    if (isInitialLoading) return <PageSkeleton kind="session-management" />;

    return (
        <main className="student-page instructor-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Instructor operations</span>
                    <h1>Session management</h1>
                    <p>
                        Open booking slots, run the consultation queue, and keep
                        succeeding groups on schedule.
                    </p>
                </div>
            </div>

            {feedback && (
                <div
                    className={"instructor-feedback " + feedback.type}
                    role="status"
                >
                    <Icon
                        name={feedback.type === "success" ? "check" : "info"}
                        size={16}
                    />
                    <span>{feedback.message}</span>
                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setFeedback(null)}
                    >
                        <Icon name="close" size={14} />
                    </button>
                </div>
            )}

            <section className="instructor-session-grid">
                <article className="panel instructor-panel current-consultation">
                    <div className="instructor-panel-heading">
                        <div>
                            <span className="eyebrow">Queue control</span>
                            <h2>Current consultation</h2>
                        </div>
                        {currentBooking && (
                            <SessionBadge status={currentSessionStatus} />
                        )}
                    </div>

                    {currentBooking ? (
                        <>
                            <div className="instructor-current-group">
                                <span>Eligible group</span>
                                <h3>{currentBooking.groupName}</h3>
                                <p>
                                    {currentBooking.program || "Program"} ·{" "}
                                    {currentBooking.section || "Section"}
                                </p>
                            </div>
                            <div className="instructor-detail-grid">
                                <div>
                                    <span>Booking reference</span>
                                    <strong>{currentBooking.reference}</strong>
                                </div>
                                <div>
                                    <span>Purpose</span>
                                    <strong>{currentBooking.purpose}</strong>
                                </div>
                                <div>
                                    <span>Schedule</span>
                                    <strong>
                                        {currentSchedule
                                            ? `${formatDate(currentSchedule.date)} · ${formatTime(currentSchedule.startTime)}–${formatTime(currentSchedule.endTime)}`
                                            : "Schedule unavailable"}
                                    </strong>
                                </div>
                                <div>
                                    <span>Location</span>
                                    <strong>
                                        {slots.find(
                                            (slot) =>
                                                slot.id ===
                                                currentBooking.slotId,
                                        )?.location ?? "Not assigned"}
                                    </strong>
                                </div>
                                {sessions[currentBooking.reference]
                                    ?.actualStartAt && (
                                    <div>
                                        <span>Actual start</span>
                                        <strong>
                                            {new Date(
                                                sessions[
                                                    currentBooking.reference
                                                ].actualStartAt,
                                            ).toLocaleTimeString("en-PH", {
                                                hour: "numeric",
                                                minute: "2-digit",
                                            })}
                                        </strong>
                                    </div>
                                )}
                            </div>
                            <div className="instructor-session-controls">
                                {currentSessionStatus === "Not Started" && (
                                    <>
                                        <button
                                            type="button"
                                            className="primary-button"
                                            onClick={() =>
                                                runControl(
                                                    startConsultation,
                                                    "Consultation started.",
                                                )
                                            }
                                        >
                                            <Icon name="check" size={16} />
                                            Start consultation
                                        </button>
                                        <button
                                            type="button"
                                            className="instructor-end-button"
                                            onClick={handleNoShow}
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
                                            onClick={() =>
                                                runControl(
                                                    pauseConsultation,
                                                    "Consultation paused. Succeeding times will account for the pause.",
                                                )
                                            }
                                        >
                                            <Icon name="clock" size={16} />
                                            Pause consultation
                                        </button>
                                        <button
                                            type="button"
                                            className="instructor-end-button"
                                            onClick={handleEnd}
                                        >
                                            End consultation
                                        </button>
                                    </>
                                )}
                                {currentSessionStatus === "Paused" && (
                                    <>
                                        <button
                                            type="button"
                                            className="primary-button"
                                            onClick={() =>
                                                runControl(
                                                    resumeConsultation,
                                                    "Consultation resumed.",
                                                )
                                            }
                                        >
                                            <Icon name="check" size={16} />
                                            Resume consultation
                                        </button>
                                        <button
                                            type="button"
                                            className="instructor-end-button"
                                            onClick={handleEnd}
                                        >
                                            End consultation
                                        </button>
                                    </>
                                )}
                            </div>
                            <p className="instructor-control-note">
                                Booking approval and consultation session status
                                are tracked separately.
                            </p>
                        </>
                    ) : (
                        <div className="empty-state instructor-empty-state">
                            <div className="empty-state-icon">
                                <Icon name="users" size={22} />
                            </div>
                            <h3>No approved group is waiting</h3>
                            <p>
                                Groups appear here after NAS approves their
                                booking, in queue order.
                            </p>
                        </div>
                    )}
                </article>

                <article className="panel instructor-panel slot-management">
                    <div className="instructor-panel-heading">
                        <div>
                            <span className="eyebrow">
                                Booking availability
                            </span>
                            <h2>Consultation slots</h2>
                        </div>
                    </div>
                    <p className="instructor-panel-description">
                        Open a time for new student bookings or close it to stop
                        additional requests. Existing bookings are kept.
                    </p>
                    {slotDates.length > 0 ? (
                        <>
                            <label
                                className="instructor-date-select"
                                htmlFor="instructor-slot-date"
                            >
                                Consultation date
                                <select
                                    id="instructor-slot-date"
                                    value={selectedDate}
                                    onChange={(event) =>
                                        setSelectedDate(event.target.value)
                                    }
                                >
                                    {slotDates.map((date) => (
                                        <option key={date} value={date}>
                                            {formatDate(date)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div className="instructor-slot-list">
                                {slotsForDate.map((slot) => {
                                    const isOpen = slot.isOpen !== false;
                                    return (
                                        <div
                                            className="instructor-slot-row"
                                            key={slot.id}
                                        >
                                            <div>
                                                <strong>
                                                    {formatTime(slot.startTime)}
                                                    {" – "}
                                                    {formatTime(slot.endTime)}
                                                </strong>
                                            </div>
                                            <span
                                                className={
                                                    "instructor-slot-state " +
                                                    (isOpen ? "open" : "closed")
                                                }
                                            >
                                                {isOpen ? "Open" : "Closed"}
                                            </span>
                                            <button
                                                type="button"
                                                className={
                                                    "instructor-slot-toggle " +
                                                    (isOpen ? "close" : "open")
                                                }
                                                onClick={() =>
                                                    void handleSlotOpenChange(
                                                        slot.id,
                                                        !isOpen,
                                                    )
                                                }
                                            >
                                                {isOpen
                                                    ? "Close slot"
                                                    : "Open slot"}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <div className="empty-state instructor-empty-state">
                            <h3>No upcoming slots</h3>
                            <p>
                                Future consultation slots will appear here when
                                they are available.
                            </p>
                        </div>
                    )}
                </article>
            </section>

            {movableQueue.length > 0 && !activeSessionEntry && (
                <section className="panel instructor-panel instructor-move-panel">
                    <div className="instructor-panel-heading">
                        <div>
                            <span className="eyebrow">Early close</span>
                            <h2>Move remaining groups</h2>
                            <p>
                                Selected groups are assigned the earliest
                                available future slots in their current queue
                                order. Groups without an open slot wait first
                                for the next slot you open.
                            </p>
                        </div>
                    </div>
                    <div className="instructor-move-list">
                        {movableQueue.map((booking) => (
                            <label
                                className="instructor-move-row"
                                key={booking.reference}
                            >
                                <input
                                    type="checkbox"
                                    checked={selectedMoveReferences.includes(
                                        booking.reference,
                                    )}
                                    onChange={(event) =>
                                        setSelectedMoveReferences((current) =>
                                            event.target.checked
                                                ? [
                                                      ...current,
                                                      booking.reference,
                                                  ]
                                                : current.filter(
                                                      (reference) =>
                                                          reference !==
                                                          booking.reference,
                                                  ),
                                        )
                                    }
                                />
                                <span>
                                    <strong>
                                        {booking.groupName || booking.reference}
                                    </strong>
                                    <small>{booking.reference}</small>
                                </span>
                            </label>
                        ))}
                    </div>
                    <div className="instructor-move-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            disabled={isMovingBookings}
                            onClick={() =>
                                void moveGroups(
                                    movableQueue.map(
                                        (booking) => booking.reference,
                                    ),
                                )
                            }
                        >
                            {isMovingBookings
                                ? "Moving..."
                                : "Move all remaining"}
                        </button>
                        <button
                            type="button"
                            className="primary-button"
                            disabled={
                                isMovingBookings ||
                                selectedMoveReferences.length === 0
                            }
                            onClick={() =>
                                void moveGroups(selectedMoveReferences)
                            }
                        >
                            {isMovingBookings
                                ? "Moving..."
                                : `Move selected (${selectedMoveReferences.length})`}
                        </button>
                    </div>
                </section>
            )}

            {carriedForwardQueue.length > 0 && (
                <section className="panel instructor-panel instructor-carry-panel">
                    <div className="instructor-panel-heading">
                        <div>
                            <span className="eyebrow">Priority queue</span>
                            <h2>Waiting for an available slot</h2>
                            <p>
                                These groups will receive the first eligible
                                slots you open on or after their moved date.
                            </p>
                        </div>
                    </div>
                    <div className="instructor-carry-list">
                        {carriedForwardQueue.map((booking) => (
                            <div
                                className="instructor-carry-row"
                                key={booking.reference}
                            >
                                <strong>
                                    {booking.groupName || booking.reference}
                                </strong>
                                <span>{booking.reference}</span>
                                <small>
                                    From{" "}
                                    {formatDate(
                                        booking.carryForwardDate ?? todayKey,
                                    )}
                                </small>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </main>
    );
}
