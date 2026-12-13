import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    type BookingStatus,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

function StatusBadge({ status }: { status: BookingStatus }) {
    return (
        <span
            className={
                "status status-" + status.toLowerCase().replaceAll(" ", "-")
            }
        >
            <i />
            {status}
        </span>
    );
}

function timestamp(value: string) {
    return new Date(value).toLocaleString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

export default function BookingDetails() {
    const navigate = useNavigate();
    const { bookingId = "" } = useParams();
    const {
        getSlot,
        getBooking,
        getBookingSchedule,
        cancelBooking,
        isInitialLoading,
    } = useStudentData();
    const booking = getBooking(decodeURIComponent(bookingId));
    const slot = booking ? getSlot(booking.slotId) : undefined;
    const schedule = booking
        ? getBookingSchedule(booking.reference)
        : undefined;
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [cancelAction, setCancelAction] = useState<"cancel" | "rebook" | null>(
        null,
    );
    const [isCancelling, setIsCancelling] = useState(false);

    if (isInitialLoading) return <PageSkeleton kind="booking-details" />;

    if (!booking) {
        return (
            <main className="student-page">
                <div className="page-header">
                    <div>
                        <span className="eyebrow">Booking details</span>
                        <h1>Booking not found</h1>
                        <p>
                            This reference may not exist in the current browser
                            workspace.
                        </p>
                    </div>
                </div>
                <section className="panel empty-state page-empty">
                    <div className="empty-state-icon">
                        <Icon name="file" size={23} />
                    </div>
                    <h2>We couldn’t find that booking</h2>
                    <p>Return to My Bookings to choose a valid reference.</p>
                    <button
                        className="primary-button"
                        type="button"
                        onClick={() => navigate("/student/bookings")}
                    >
                        Go to my bookings
                    </button>
                </section>
            </main>
        );
    }

    const canCancel =
        booking.status === "Pending" ||
        booking.status === "Approved" ||
        booking.status === "Rejected";
    const timelineLabel =
        booking.status === "Pending"
            ? "Awaiting review"
            : booking.status === "Approved"
              ? "Booking approved"
              : booking.status === "Completed"
                ? "Consultation completed"
                : booking.status === "Cancelled"
                  ? "Booking cancelled"
                  : booking.status === "No Show"
                    ? "Marked no-show; please rebook"
                    : "Booking rejected";

    const handleCancel = async () => {
        setError("");
        setMessage("");
        setCancelAction("cancel");
    };

    const confirmCancellation = async () => {
        if (!cancelAction) return;
        const action = cancelAction;
        setIsCancelling(true);
        setError("");
        try {
            await cancelBooking(booking.reference);
            setCancelAction(null);
            if (action === "rebook") {
                navigate("/student/slots");
            } else {
                setMessage(
                    "Booking cancelled. Its slot is now available to other groups.",
                );
            }
        } catch (reason) {
            setError(
                reason instanceof Error
                    ? reason.message
                    : "The booking could not be cancelled.",
            );
        } finally {
            setIsCancelling(false);
        }
    };

    const handleRebook = async () => {
        setError("");
        if (
            booking.movedForward &&
            !booking.carryForward &&
            booking.status === "Approved"
        ) {
            setError("");
            setCancelAction("rebook");
            return;
        }
        navigate("/student/slots");
    };

    return (
        <main className="student-page">
            <div className="page-header detail-title">
                <div>
                    <span className="eyebrow">
                        Booking reference · {booking.reference}
                    </span>
                    <h1>Booking details</h1>
                    <p>
                        Review the consultation schedule and current booking
                        status.
                    </p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    onClick={() => navigate("/student/bookings")}
                >
                    <Icon name="arrow" size={16} />
                    Back to my bookings
                </button>
            </div>

            <div className="details-layout">
                <div>
                    <section className="panel booking-detail-card">
                        <div className="detail-card-heading">
                            <div className="large-icon">
                                <Icon name="calendar" size={22} />
                            </div>
                            <div>
                                <h2>{booking.purpose}</h2>
                                <p>
                                    {slot?.topic ?? "Consultation slot"} ·{" "}
                                    {booking.reference}
                                </p>
                            </div>
                            <div className="detail-status">
                                <StatusBadge status={booking.status} />
                            </div>
                        </div>
                        <div className="detail-grid compact">
                            <div>
                                <span>Date</span>
                                <strong>
                                    {booking.carryForward
                                        ? "Awaiting available slot"
                                        : slot
                                          ? formatDate(
                                                schedule?.date ?? slot.date,
                                            )
                                          : "Not available"}
                                </strong>
                            </div>
                            <div>
                                <span>Time</span>
                                <strong>
                                    {booking.carryForward
                                        ? "You are prioritized when a slot opens"
                                        : slot
                                          ? formatTime(
                                                schedule?.startTime ??
                                                    slot.startTime,
                                            ) +
                                            " – " +
                                            formatTime(
                                                schedule?.endTime ??
                                                    slot.endTime,
                                            )
                                          : "Not available"}
                                </strong>
                            </div>
                            <div>
                                <span>Facilitator</span>
                                <strong>
                                    {slot?.instructor ?? "Not assigned"}
                                </strong>
                            </div>
                            <div>
                                <span>Location</span>
                                <strong>
                                    {slot?.location ?? "Check with WIL"}
                                </strong>
                            </div>
                            <div>
                                <span>Submitted</span>
                                <strong>{timestamp(booking.createdAt)}</strong>
                            </div>
                            <div>
                                <span>Last updated</span>
                                <strong>{timestamp(booking.updatedAt)}</strong>
                            </div>
                        </div>
                        {(booking.status === "No Show" ||
                            booking.movedForward) && (
                            <div className="notice-banner booking-rebook-notice">
                                <Icon name="info" size={17} />
                                <span>
                                    {booking.status === "No Show"
                                        ? "Your group was marked as a no-show. Please book another available consultation slot."
                                        : booking.carryForward
                                          ? "Your group has priority for the next available slot. If you prefer another schedule, rebook here."
                                          : "The instructor ended early and your booking was moved. If this schedule does not work, choose another slot."}
                                </span>
                                <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => void handleRebook()}
                                >
                                    Rebook
                                </button>
                            </div>
                        )}
                        {booking.notes && (
                            <div className="notes-field readonly-notes">
                                <label>Notes from your group</label>
                                <p>{booking.notes}</p>
                            </div>
                        )}
                    </section>

                    <section className="panel updates-card">
                        <span className="eyebrow">Status history</span>
                        <h2>Booking updates</h2>
                        <div className="timeline">
                            <div>
                                <i>
                                    <Icon name="check" size={14} />
                                </i>
                                <section>
                                    <strong>Booking submitted</strong>
                                    <p>
                                        Your group submitted this consultation
                                        request.
                                    </p>
                                    <span>{timestamp(booking.createdAt)}</span>
                                </section>
                            </div>
                            <div className="current">
                                <i>
                                    <Icon
                                        name={
                                            booking.status === "Cancelled" ||
                                            booking.status === "Rejected" ||
                                            booking.status === "No Show"
                                                ? "info"
                                                : "clock"
                                        }
                                        size={14}
                                    />
                                </i>
                                <section>
                                    <strong>{timelineLabel}</strong>
                                    <p>
                                        {booking.status === "Pending"
                                            ? "No approval decision has been recorded yet."
                                            : booking.status === "Approved"
                                              ? "Your booking has been marked approved in this workspace."
                                              : booking.status === "Completed"
                                                ? "This consultation has been marked completed."
                                                : booking.status === "Cancelled"
                                                  ? "Your group cancelled this booking."
                                                  : booking.status === "No Show"
                                                    ? "The instructor recorded a no-show. Please book another available consultation slot."
                                                    : "This booking has been marked rejected."}
                                    </p>
                                    <span>{timestamp(booking.updatedAt)}</span>
                                </section>
                            </div>
                        </div>
                    </section>
                </div>

                <aside>
                    <section className="panel queue-card">
                        <span className="live-label">
                            <i /> Booking status
                        </span>
                        <h2>{booking.status}</h2>
                        <p>
                            {booking.status === "Pending"
                                ? "The request is waiting for review. Queue information is not available until a facilitator session is running."
                                : booking.status === "Approved"
                                  ? "Keep this reference handy. Live queue details will appear when a facilitator starts the session."
                                  : booking.status === "No Show"
                                    ? "Your group must select another available consultation slot."
                                    : booking.carryForward
                                      ? "Your group is first in line for the next available slot."
                                      : "This booking is no longer waiting for a consultation."}
                        </p>
                        <div className="queue-number">
                            <span>Booking reference</span>
                            <strong className="reference-number">
                                {booking.reference}
                            </strong>
                        </div>
                        {canCancel && (
                            <button
                                className="danger-button full"
                                type="button"
                                onClick={handleCancel}
                            >
                                <Icon name="close" size={16} />
                                Cancel booking
                            </button>
                        )}
                        {message && (
                            <p className="form-success" role="status">
                                {message}
                            </p>
                        )}
                        {error && (
                            <p className="form-error" role="alert">
                                {error}
                            </p>
                        )}
                        <button
                            className="secondary-button full support-action"
                            type="button"
                            onClick={() => navigate("/student/support")}
                        >
                            <Icon name="info" size={16} />
                            View support details
                        </button>
                    </section>

                    <section className="panel instructions">
                        <h2>What happens next?</h2>
                        <ul>
                            <li>
                                Keep the booking reference for any follow-up.
                            </li>
                            <li>Check My Bookings for status changes.</li>
                            <li>
                                Use Support details if your schedule looks
                                incorrect.
                            </li>
                        </ul>
                    </section>
                </aside>
            </div>
            {cancelAction && (
                <div
                    className="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="cancel-booking-title"
                    onClick={() => {
                        if (!isCancelling) setCancelAction(null);
                    }}
                >
                    <section
                        className="password-reset-modal cancellation-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div className="modal-title-wrap">
                                <div className="reset-modal-icon">
                                    <Icon name="info" size={18} />
                                </div>
                                <div>
                                    <h2 id="cancel-booking-title">
                                        Cancel booking?
                                    </h2>
                                    <p>{booking.reference}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="modal-close-button"
                                onClick={() => setCancelAction(null)}
                                disabled={isCancelling}
                                aria-label="Close dialog"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p className="modal-description">
                                {cancelAction === "rebook"
                                    ? "This will cancel the moved booking so you can choose another available slot. Continue?"
                                    : "Are you sure you want to cancel this booking? Its slot will become available to other groups."}
                            </p>
                            {error && (
                                <p className="form-error" role="alert">
                                    {error}
                                </p>
                            )}
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={() => setCancelAction(null)}
                                    disabled={isCancelling}
                                >
                                    Keep booking
                                </button>
                                <button
                                    type="button"
                                    className="danger-button"
                                    onClick={() => void confirmCancellation()}
                                    disabled={isCancelling}
                                >
                                    {isCancelling
                                        ? "Cancelling..."
                                        : "Cancel booking"}
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}
