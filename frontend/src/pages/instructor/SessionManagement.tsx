import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import {
    type Booking,
    type ConsultationSessionStatus,
    type ConsultationSlot,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

function compareQueueOrder(left: Booking, right: Booking) {
    return (
        (left.queueOrder ?? Number.MAX_SAFE_INTEGER) -
            (right.queueOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.createdAt.localeCompare(right.createdAt)
    );
}

function isFutureSlot(slot: ConsultationSlot) {
    return new Date(`${slot.date}T${slot.startTime}:00`).getTime() > Date.now();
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
        getBookingSchedule,
        setSlotOpen,
        startConsultation,
        pauseConsultation,
        resumeConsultation,
        endConsultation,
    } = useStudentData();
    const [selectedDate, setSelectedDate] = useState("");
    const [feedback, setFeedback] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    const approvedQueue = useMemo(
        () =>
            bookings
                .filter(
                    (booking) =>
                        booking.status === "Approved" &&
                        booking.reviewResult === "VALID",
                )
                .sort(compareQueueOrder),
        [bookings],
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
    const succeedingBookings = approvedQueue.filter(
        (booking) => booking.reference !== currentBooking?.reference,
    );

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

            <section className="panel instructor-panel succeeding-schedule">
                <div className="instructor-panel-heading">
                    <div>
                        <span className="eyebrow">Queue projection</span>
                        <h2>Update succeeding schedule</h2>
                    </div>
                    <span className="instructor-auto-update">
                        <Icon name="check" size={14} />
                        Updates automatically
                    </span>
                </div>
                <p className="instructor-panel-description">
                    Succeeding groups follow the approved queue. Schedule
                    projections recalculate from the original slot durations and
                    recorded session times without changing shared slots.
                </p>
                {succeedingBookings.length > 0 ? (
                    <div className="table-scroll">
                        <table className="instructor-schedule-table">
                            <thead>
                                <tr>
                                    <th>Position</th>
                                    <th>Student group</th>
                                    <th>Booking reference</th>
                                    <th>Purpose</th>
                                    <th>Updated schedule</th>
                                    <th>Location</th>
                                </tr>
                            </thead>
                            <tbody>
                                {succeedingBookings.map((booking, index) => {
                                    const schedule = getBookingSchedule(
                                        booking.reference,
                                    );
                                    const slot = slots.find(
                                        (item) => item.id === booking.slotId,
                                    );
                                    return (
                                        <tr key={booking.reference}>
                                            <td>{index + 1}</td>
                                            <td>
                                                <strong>
                                                    {booking.groupName}
                                                </strong>
                                                <span>
                                                    {booking.program} ·{" "}
                                                    {booking.section}
                                                </span>
                                            </td>
                                            <td>{booking.reference}</td>
                                            <td>{booking.purpose}</td>
                                            <td>
                                                <strong>
                                                    {schedule
                                                        ? formatDate(
                                                              schedule.date,
                                                          )
                                                        : "Unavailable"}
                                                </strong>
                                                <span>
                                                    {schedule
                                                        ? `${formatTime(schedule.startTime)}–${formatTime(schedule.endTime)}`
                                                        : ""}
                                                </span>
                                            </td>
                                            <td>
                                                {slot?.location ??
                                                    "Not assigned"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="empty-state instructor-empty-state">
                        <h3>No succeeding groups</h3>
                        <p>
                            Approved bookings behind the current group will
                            appear here.
                        </p>
                    </div>
                )}
            </section>
        </main>
    );
}
