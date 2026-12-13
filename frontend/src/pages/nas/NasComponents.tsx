import { useEffect, useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import {
    type NasBooking,
    type NasBookingStatus,
    useNasData,
} from "../../context/NasDataContext.tsx";

export function NasStatusBadge({ status }: { status: NasBookingStatus }) {
    return (
        <span
            className={
                "status nas-status-" + status.toLowerCase().replaceAll(" ", "-")
            }
        >
            <i />
            {status}
        </span>
    );
}
export function formatNasDate(date: string) {
    return new Date(date + "T00:00:00").toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}
export function formatNasTime(time: string) {
    const [hours, minutes] = time.split(":").map(Number);
    return new Date(2026, 0, 1, hours, minutes).toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
    });
}

export function BookingReviewModal({
    booking,
    onClose,
    onReviewed,
}: {
    booking: NasBooking;
    onClose: () => void;
    onReviewed: (status: "Valid" | "Invalid") => void;
}) {
    const { setBookingStatus } = useNasData();
    const [reviewError, setReviewError] = useState("");
    const [isSavingReview, setIsSavingReview] = useState(false);

    const updateStatus = async (status: "Valid" | "Invalid") => {
        setReviewError("");
        setIsSavingReview(true);
        try {
            await setBookingStatus(booking.reference, status);
            onReviewed(status);
        } catch (error) {
            setReviewError(
                error instanceof Error
                    ? error.message
                    : "The booking review could not be saved.",
            );
        } finally {
            setIsSavingReview(false);
        }
    };

    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nas-review-title"
            onClick={onClose}
        >
            <div
                className="nas-review-modal"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="nas-review-topbar">
                    <h2 id="nas-review-title">Review Booking</h2>
                    <button
                        type="button"
                        className="modal-close-button"
                        onClick={onClose}
                        aria-label="Close review"
                    >
                        <Icon name="close" size={15} />
                    </button>
                </div>
                <div className="nas-review-body">
                    {reviewError && (
                        <div className="form-error" role="alert">
                            {reviewError}
                        </div>
                    )}
                    <div className="nas-review-status">
                        <span>Current status</span>
                        <NasStatusBadge status={booking.status} />
                    </div>
                    {booking.status === "Valid" && (
                        <div className="nas-valid-success" role="status">
                            <Icon name="check" size={15} />
                            <span>Marked valid and ready for queue review</span>
                        </div>
                    )}
                    <div className="nas-detail-grid">
                        <div>
                            <span>Booking reference</span>
                            <strong>{booking.reference}</strong>
                        </div>
                        <div>
                            <span>Student group</span>
                            <strong>{booking.groupName}</strong>
                        </div>
                        <div>
                            <span>Group leader</span>
                            <strong>{booking.representative}</strong>
                        </div>
                        <div>
                            <span>Program & section</span>
                            <strong>
                                {booking.program} · {booking.section}
                            </strong>
                        </div>
                        <div>
                            <span>Submitted</span>
                            <strong>
                                {new Date(booking.submittedAt).toLocaleString(
                                    "en-PH",
                                    { dateStyle: "medium", timeStyle: "short" },
                                )}
                            </strong>
                        </div>
                        <div>
                            <span>Requested date</span>
                            <strong>{formatNasDate(booking.date)}</strong>
                        </div>
                        <div>
                            <span>Requested time</span>
                            <strong>
                                {formatNasTime(booking.startTime)}–
                                {formatNasTime(booking.endTime)}
                            </strong>
                        </div>
                        <div>
                            <span>Facilitator</span>
                            <strong>{booking.instructor}</strong>
                        </div>
                    </div>
                    <div className="nas-review-note">
                        <span>Booking notes</span>
                        <p>
                            {booking.notes ||
                                "No notes were included with this booking."}
                        </p>
                    </div>
                </div>
                <div className="nas-review-actions">
                    {["Pending", "Valid", "Invalid"].includes(
                        booking.status,
                    ) ? (
                        <div className="nas-review-action-group">
                            <button
                                type="button"
                                aria-pressed={booking.status === "Invalid"}
                                className={
                                    booking.status === "Invalid"
                                        ? "nas-review-action nas-review-invalid selected"
                                        : "nas-review-action nas-review-invalid"
                                }
                                onClick={() => void updateStatus("Invalid")}
                                disabled={isSavingReview}
                            >
                                <Icon name="close" size={15} />
                                Mark invalid
                            </button>
                            <button
                                type="button"
                                className={
                                    booking.status === "Valid"
                                        ? "nas-review-action nas-review-valid success"
                                        : "nas-review-action nas-review-valid"
                                }
                                onClick={() => void updateStatus("Valid")}
                                disabled={isSavingReview}
                            >
                                <Icon name="check" size={15} />
                                Mark valid
                            </button>
                        </div>
                    ) : (
                        <p className="nas-review-readonly-status">
                            This booking is closed and cannot be reclassified.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
