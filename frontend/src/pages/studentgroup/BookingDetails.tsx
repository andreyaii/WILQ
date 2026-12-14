import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import BookingConsultationInfo, {
    consultationScheduleLabel,
    formatConsultationDate,
    formatConsultationTime,
} from "../../components/BookingConsultationInfo.tsx";
import { Icon, type IconName } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    type Booking,
    type BookingStatus,
    formatDate,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

type FeedbackKind = "error" | "info" | "success";

function BookingFeedback({
    children,
    kind,
    role,
}: {
    children: string;
    kind: FeedbackKind;
    role: "alert" | "status";
}) {
    return (
        <div
            className={`booking-feedback booking-feedback-${kind}`}
            role={role}
            aria-live={role === "alert" ? "assertive" : "polite"}
        >
            <Icon name="info" size={16} />
            <span>{children}</span>
        </div>
    );
}

function StatusBadge({ status }: { status: BookingStatus }) {
    return (
        <span
            className={
                "status status-" + status.toLowerCase().replaceAll(" ", "-")
            }
        >
            <i />
            {status === "Pending" ? "Pending review" : status}
        </span>
    );
}

function timestamp(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Timestamp unavailable";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(date);
}

type BookingHistoryEvent = {
    key: string;
    label: string;
    icon: IconName;
    timestamp: string | null;
    order: number;
};

const reviewEvents: Record<string, { label: string; icon: IconName }> = {
    VALID: { label: "Booking approved", icon: "check" },
    INVALID: { label: "Booking marked invalid", icon: "danger" },
    DUPLICATE: {
        label: "Duplicate booking detected",
        icon: "danger",
    },
    FAKE: { label: "Booking marked fake", icon: "danger" },
};

function validTimestamp(value?: string | null) {
    return value && !Number.isNaN(new Date(value).getTime()) ? value : null;
}

function bookingHistoryEvents(booking: Booking): BookingHistoryEvent[] {
    const events: BookingHistoryEvent[] = [
        {
            key: "submitted",
            label: "Booking submitted",
            icon: "file",
            timestamp: validTimestamp(booking.createdAt),
            order: 0,
        },
    ];
    const reviews =
        booking.reviewHistory ??
        (booking.reviewResult
            ? [{ reviewResult: booking.reviewResult, reviewedAt: null }]
            : []);

    reviews.forEach((review, index) => {
        const result = review.reviewResult?.toUpperCase();
        if (!result) return;
        const reviewEvent = reviewEvents[result];

        if (reviewEvent) {
            events.push({
                key: `review-${index}`,
                ...reviewEvent,
                timestamp: validTimestamp(review.reviewedAt),
                order: index + 1,
            });
        }
    });

    if (booking.status === "Cancelled" || booking.cancelledAt) {
        events.push({
            key: "cancelled",
            label: "Booking cancelled",
            icon: "close",
            timestamp: validTimestamp(booking.cancelledAt),
            order: events.length,
        });
    }
    if (booking.status === "Completed" || booking.actualEndAt) {
        events.push({
            key: "completed",
            label: "Consultation completed",
            icon: "check",
            timestamp: validTimestamp(booking.actualEndAt),
            order: events.length,
        });
    }
    if (booking.status === "No Show" || booking.noShowAt) {
        events.push({
            key: "no-show",
            label: "Marked as no show",
            icon: "danger",
            timestamp: validTimestamp(booking.noShowAt),
            order: events.length,
        });
    }

    return events.sort((left, right) => {
        if (left.timestamp && right.timestamp) {
            return (
                new Date(left.timestamp).getTime() -
                    new Date(right.timestamp).getTime() ||
                left.order - right.order
            );
        }
        if (left.timestamp) return -1;
        if (right.timestamp) return 1;
        return left.order - right.order;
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
        isLoading,
        loadError,
        refresh,
    } = useStudentData();
    const booking = getBooking(decodeURIComponent(bookingId));
    const slot = booking ? getSlot(booking.slotId) : undefined;
    const schedule = booking
        ? getBookingSchedule(booking.reference)
        : undefined;
    const [showCancellationToast, setShowCancellationToast] = useState(false);
    const [error, setError] = useState("");
    const [cancelAction, setCancelAction] = useState<
        "cancel" | "rebook" | null
    >(null);
    const [isCancelling, setIsCancelling] = useState(false);
    const [copyStatus, setCopyStatus] = useState<
        "idle" | "copying" | "copied" | "failed"
    >("idle");
    const cancelTriggerRef = useRef<HTMLButtonElement>(null);
    const keepBookingRef = useRef<HTMLButtonElement>(null);
    const dialogRef = useRef<HTMLElement>(null);
    const bookingHeadingRef = useRef<HTMLHeadingElement>(null);
    const isCancellingRef = useRef(false);

    isCancellingRef.current = isCancelling;

    useEffect(() => {
        if (!showCancellationToast) return;
        const timer = window.setTimeout(
            () => setShowCancellationToast(false),
            3500,
        );
        return () => window.clearTimeout(timer);
    }, [showCancellationToast]);

    useEffect(() => {
        if (copyStatus === "idle" || copyStatus === "copying") return;
        const timer = window.setTimeout(
            () => setCopyStatus("idle"),
            copyStatus === "copied" ? 2000 : 5000,
        );
        return () => window.clearTimeout(timer);
    }, [copyStatus]);

    useEffect(() => {
        if (!cancelAction) return;

        keepBookingRef.current?.focus();
        const handleDialogKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                if (!isCancellingRef.current) setCancelAction(null);
                return;
            }

            if (event.key !== "Tab") return;
            const buttons =
                dialogRef.current?.querySelectorAll<HTMLButtonElement>(
                    "button:not(:disabled)",
                );
            if (!buttons?.length) {
                event.preventDefault();
                return;
            }

            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleDialogKeyDown);
        return () => {
            document.removeEventListener("keydown", handleDialogKeyDown);
            window.requestAnimationFrame(() => {
                if (cancelTriggerRef.current?.isConnected) {
                    cancelTriggerRef.current.focus();
                } else {
                    bookingHeadingRef.current?.focus();
                }
            });
        };
    }, [cancelAction]);

    if (isInitialLoading) return <PageSkeleton kind="booking-details" />;

    if (!booking) {
        return (
            <main className="student-page booking-details-page">
                <header className="page-header detail-title">
                    <div>
                        <h1>
                            {loadError
                                ? "Booking details unavailable"
                                : "Booking not found"}
                        </h1>
                        <p>
                            {loadError
                                ? "We couldn’t load your booking information."
                                : "This booking could not be found in your group’s bookings."}
                        </p>
                    </div>
                    <button
                        className="secondary-button"
                        type="button"
                        onClick={() => navigate("/student/bookings")}
                    >
                        <span className="booking-back-arrow">
                            <Icon name="arrow" size={16} />
                        </span>
                        Back to my bookings
                    </button>
                </header>
                <section className="panel booking-unavailable">
                    {loadError && (
                        <BookingFeedback kind="error" role="alert">
                            {loadError}
                        </BookingFeedback>
                    )}
                    <div className="booking-unavailable-actions">
                        {loadError && (
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => void refresh()}
                                disabled={isLoading}
                            >
                                {isLoading ? "Refreshing…" : "Try again"}
                            </button>
                        )}
                        <button
                            className="primary-button"
                            type="button"
                            onClick={() => navigate("/student/bookings")}
                        >
                            Go to my bookings
                        </button>
                    </div>
                </section>
            </main>
        );
    }

    const canCancel =
        booking.status === "Pending" ||
        booking.status === "Approved" ||
        booking.status === "Rejected";
    const queuePosition =
        booking.status === "Approved" &&
        Number.isSafeInteger(booking.queueOrder) &&
        booking.queueOrder !== undefined &&
        booking.queueOrder >= 0
            ? booking.queueOrder + 1
            : undefined;
    const scheduleDate = booking.carryForward
        ? undefined
        : (schedule?.date ?? slot?.date);
    const scheduleStart = booking.carryForward
        ? undefined
        : (schedule?.startTime ?? slot?.startTime);
    const scheduleEnd = booking.carryForward
        ? undefined
        : (schedule?.endTime ?? slot?.endTime);
    const datePresentation = formatConsultationDate(scheduleDate);
    const timeRange = formatConsultationTime(
        scheduleStart,
        scheduleEnd,
        booking.carryForward ? "Awaiting available slot" : "Unavailable",
    );
    const displayedScheduleLabel = booking.carryForward
        ? "Schedule"
        : consultationScheduleLabel(
              booking.status,
              booking.movedForward ?? false,
          );

    const openCancellation = (
        action: "cancel" | "rebook",
        trigger: HTMLButtonElement,
    ) => {
        cancelTriggerRef.current = trigger;
        setError("");
        setShowCancellationToast(false);
        setCancelAction(action);
    };

    const confirmCancellation = async () => {
        if (!cancelAction || isCancelling) return;
        const action = cancelAction;
        dialogRef.current?.focus();
        setIsCancelling(true);
        setError("");
        try {
            await cancelBooking(booking.reference);
            cancelTriggerRef.current = null;
            setCancelAction(null);
            if (action === "rebook") {
                navigate("/student/slots");
            } else {
                setShowCancellationToast(true);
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

    const handleRebook = (trigger: HTMLButtonElement) => {
        setError("");
        if (
            booking.movedForward &&
            !booking.carryForward &&
            booking.status === "Approved"
        ) {
            openCancellation("rebook", trigger);
            return;
        }
        navigate("/student/slots");
    };

    const copyReference = async () => {
        if (copyStatus === "copying") return;
        setCopyStatus("copying");
        try {
            await navigator.clipboard.writeText(booking.reference);
            setCopyStatus("copied");
        } catch {
            setCopyStatus("failed");
        }
    };

    const recoveryAction =
        booking.status === "Cancelled" ||
        booking.status === "No Show" ||
        (booking.movedForward && booking.status === "Approved");
    const recoveryActionLabel =
        booking.status === "Cancelled" || booking.status === "No Show"
            ? "Book a consultation"
            : "Choose another slot";
    return (
        <main className="student-page booking-details-page">
            <header className="page-header detail-title">
                <div>
                    <h1>Booking details</h1>
                    <p>View your consultation information.</p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    onClick={() => navigate("/student/bookings")}
                >
                    <span className="booking-back-arrow">
                        <Icon name="arrow" size={16} />
                    </span>
                    Back to my bookings
                </button>
            </header>

            {showCancellationToast && (
                <div
                    className="booking-cancellation-toast"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    <span className="booking-cancellation-toast-icon">
                        <Icon name="check" size={16} />
                    </span>
                    <span>Booking cancelled successfully.</span>
                    <button
                        type="button"
                        className="booking-cancellation-toast-dismiss"
                        aria-label="Dismiss cancellation notification"
                        onClick={() => setShowCancellationToast(false)}
                    >
                        <Icon name="close" size={16} />
                    </button>
                </div>
            )}

            <div className="booking-details-content">
                <section
                    className="panel booking-overview-card"
                    aria-labelledby="booking-overview-title"
                >
                    <div className="booking-overview-heading">
                        <h2
                            id="booking-overview-title"
                            ref={bookingHeadingRef}
                            tabIndex={-1}
                        >
                            Booking status
                        </h2>
                        <StatusBadge status={booking.status} />
                    </div>

                    <BookingConsultationInfo
                        reference={booking.reference}
                        date={scheduleDate}
                        scheduleLabel={displayedScheduleLabel}
                        startTime={scheduleStart}
                        endTime={scheduleEnd}
                        scheduleFallback={
                            booking.carryForward
                                ? "Awaiting available slot"
                                : "Time unavailable"
                        }
                        instructor={
                            booking.carryForward
                                ? "Not assigned"
                                : (slot?.instructor ?? "Not assigned")
                        }
                        bookingType={booking.purpose}
                        queuePosition={queuePosition}
                    />

                    <div className="booking-meta-grid">
                        <div className="booking-meta-field booking-reference-field">
                            <span className="booking-detail-label">
                                Booking reference
                            </span>
                            <div className="booking-reference-value">
                                <strong>{booking.reference}</strong>
                                <button
                                    className="booking-copy-button"
                                    type="button"
                                    onClick={() => void copyReference()}
                                    disabled={copyStatus === "copying"}
                                    aria-label="Copy full booking reference"
                                    aria-busy={copyStatus === "copying"}
                                    title="Copy booking reference"
                                >
                                    {copyStatus === "copied" ? (
                                        <Icon name="check" size={17} />
                                    ) : (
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
                                            <rect
                                                x="8"
                                                y="8"
                                                width="12"
                                                height="12"
                                                rx="2"
                                            />
                                            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            <span
                                className="booking-copy-feedback"
                                role="status"
                                aria-live="polite"
                            >
                                {copyStatus === "copied"
                                    ? "Reference copied."
                                    : copyStatus === "failed"
                                      ? "Copy unavailable. Select the reference to copy it."
                                      : ""}
                            </span>
                        </div>
                        {(canCancel || recoveryAction) && (
                            <div className="booking-detail-actions">
                                {canCancel && (
                                    <button
                                        className="danger-button booking-cancel-inline"
                                        type="button"
                                        onClick={(event) =>
                                            openCancellation(
                                                "cancel",
                                                event.currentTarget,
                                            )
                                        }
                                    >
                                        <Icon name="close" size={16} />
                                        Cancel booking
                                    </button>
                                )}
                                {recoveryAction && (
                                    <button
                                        className="primary-button book-consultation booking-recovery-inline"
                                        type="button"
                                        onClick={(event) =>
                                            handleRebook(event.currentTarget)
                                        }
                                    >
                                        {recoveryActionLabel}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {booking.notes && (
                        <div className="booking-notes">
                            <h3>Notes from your group</h3>
                            <p>{booking.notes}</p>
                        </div>
                    )}
                </section>

                <section
                    className="panel booking-history-card"
                    aria-labelledby="booking-history-title"
                >
                    <h2 id="booking-history-title">Booking history</h2>
                    <ol className="booking-history-list">
                        {bookingHistoryEvents(booking).map((event) => (
                            <li key={event.key}>
                                <span
                                    className="booking-history-marker"
                                    aria-hidden="true"
                                >
                                    <Icon name={event.icon} size={15} />
                                </span>
                                <strong>{event.label}</strong>
                                {event.timestamp ? (
                                    <time dateTime={event.timestamp}>
                                        {timestamp(event.timestamp)}
                                    </time>
                                ) : (
                                    <span className="booking-history-timestamp-unavailable">
                                        Timestamp unavailable
                                    </span>
                                )}
                            </li>
                        ))}
                    </ol>
                </section>
            </div>

            {cancelAction && (
                <div
                    className="modal-backdrop booking-cancel-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="cancel-booking-title"
                    aria-describedby="cancel-booking-description booking-cancel-summary"
                    onClick={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !isCancelling
                        ) {
                            setCancelAction(null);
                        }
                    }}
                >
                    <section
                        ref={dialogRef}
                        tabIndex={-1}
                        className="password-reset-modal cancellation-modal booking-cancel-modal"
                        onClick={(event) => event.stopPropagation()}
                        aria-busy={isCancelling}
                    >
                        <div className="modal-header">
                            <div className="modal-title-wrap">
                                <h2 id="cancel-booking-title">
                                    Cancel booking?
                                </h2>
                                <p
                                    className="modal-description"
                                    id="cancel-booking-description"
                                >
                                    Are you sure you want to cancel this
                                    consultation?
                                </p>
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
                            <div
                                className="booking-cancel-summary"
                                id="booking-cancel-summary"
                                role="group"
                                aria-label="Consultation details"
                            >
                                <h3>{booking.purpose}</h3>
                                <dl>
                                    <div>
                                        <dt>Date</dt>
                                        <dd>
                                            {datePresentation && scheduleDate
                                                ? formatDate(scheduleDate)
                                                : booking.carryForward
                                                  ? "Awaiting available slot"
                                                  : "Unavailable"}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Time</dt>
                                        <dd>
                                            {scheduleStart && scheduleEnd
                                                ? timeRange
                                                : booking.carryForward
                                                  ? "Awaiting available slot"
                                                  : "Unavailable"}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                            {error && (
                                <BookingFeedback kind="error" role="alert">
                                    {error}
                                </BookingFeedback>
                            )}
                            <div className="modal-footer">
                                <button
                                    ref={keepBookingRef}
                                    type="button"
                                    className="secondary-button booking-cancel-keep-button"
                                    onClick={() => setCancelAction(null)}
                                    disabled={isCancelling}
                                >
                                    Keep booking
                                </button>
                                <button
                                    type="button"
                                    className="danger-button booking-cancel-confirm-button"
                                    onClick={() => void confirmCancellation()}
                                    disabled={isCancelling}
                                >
                                    {isCancelling
                                        ? "Cancelling…"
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
