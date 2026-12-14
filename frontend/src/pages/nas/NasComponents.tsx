import { useRef, useState } from "react";
import {
    formatConsultationDate,
    formatConsultationTime,
} from "../../components/BookingConsultationInfo";
import BookingReference from "../../components/BookingReference";
import BookingStatusBadge from "../../components/BookingStatusBadge";
import { Icon } from "../../components/Icon";
import {
    type NasBooking,
    type NasBookingStatus,
    useNasData,
} from "../../context/NasDataContext.tsx";
import { Feedback, ProfileDialog } from "../common/ProfileDialogs";

export function BookingSuccessToast({ message }: { message: string }) {
    return (
        <div className="submission-feedback" role="status">
            {message && (
                <div className="booking-cancellation-toast" key={message}>
                    <span
                        className="booking-cancellation-toast-icon"
                        aria-hidden="true"
                    >
                        <Icon name="check" size={16} />
                    </span>
                    {message}
                </div>
            )}
        </div>
    );
}

export function NasStatusBadge({ status }: { status: NasBookingStatus }) {
    return <BookingStatusBadge status={status} label={status} />;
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
    const [saving, setSaving] = useState<"Valid" | "Invalid" | null>(null);
    const pending = useRef(false);
    const program = [booking.program.trim(), booking.section.trim()]
        .filter(Boolean)
        .join(" / ");
    const submitted = new Date(booking.submittedAt);
    const updateStatus = async (status: "Valid" | "Invalid") => {
        if (!booking.canReview || pending.current || booking.status === status)
            return;
        pending.current = true;
        setSaving(status);
        setReviewError("");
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
            pending.current = false;
            setSaving(null);
        }
    };

    return (
        <div className="group-profile nas-dialog-host">
            <ProfileDialog
                title={booking.canReview ? "Review booking" : "Booking details"}
                className="gp-unsaved-dialog submission-review"
                busy={!!saving}
                onCancel={onClose}
                closeLabel="Close booking"
                showCloseButton
                closeOnBackdrop
            >
                <div className="submission-status">
                    <span>Booking status</span>
                    <NasStatusBadge status={booking.status} />
                </div>
                <div className="verification-group">
                    <span className="booking-detail-label">Student group</span>
                    <h3>{booking.groupName.trim() || "Not provided"}</h3>
                    <span>{booking.groupCode || "Not provided"}</span>
                    <dl className="submission-facts">
                        <div>
                            <dt>Group leader</dt>
                            <dd>
                                {booking.representative.trim() ||
                                    "Not provided"}
                            </dd>
                        </div>
                        <div>
                            <dt>Program and section</dt>
                            <dd>{program || "Not provided"}</dd>
                        </div>
                    </dl>
                </div>
                <div className="booking-consultation-information">
                    <h3 className="booking-consultation-date">
                        {formatConsultationDate(booking.date) ??
                            "Consultation date unavailable"}
                    </h3>
                    <dl className="submission-facts">
                        <div>
                            <dt>
                                {booking.sessionStatus === "Not Started"
                                    ? "Requested schedule"
                                    : "Consultation schedule"}
                            </dt>
                            <dd>
                                {formatConsultationTime(
                                    booking.startTime,
                                    booking.endTime,
                                    booking.carryForward
                                        ? "Awaiting available slot"
                                        : "Time unavailable",
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt>Instructor</dt>
                            <dd>{booking.instructor}</dd>
                        </div>
                        <div>
                            <dt>Booking type</dt>
                            <dd>{booking.purpose}</dd>
                        </div>
                        <div>
                            <dt>Submitted</dt>
                            <dd>
                                <time dateTime={booking.submittedAt}>
                                    {submitted.toLocaleString("en-PH", {
                                        dateStyle: "medium",
                                        timeStyle: "short",
                                    })}
                                </time>
                            </dd>
                        </div>
                    </dl>
                </div>
                {booking.notes.trim() && (
                    <div className="booking-notes">
                        <h3>Booking notes</h3>
                        <p>{booking.notes}</p>
                    </div>
                )}
                <BookingReference reference={booking.reference} />
                {reviewError && <Feedback error message={reviewError} />}
                {booking.canReview && (
                    <div className="gp-actions">
                        <button
                            type="button"
                            className="secondary-button submission-destructive"
                            disabled={!!saving || booking.status === "Invalid"}
                            onClick={() => void updateStatus("Invalid")}
                        >
                            {saving === "Invalid" ? "Saving…" : "Mark invalid"}
                        </button>
                        <button
                            type="button"
                            className="primary-button"
                            disabled={!!saving || booking.status === "Valid"}
                            onClick={() => void updateStatus("Valid")}
                        >
                            {saving === "Valid" ? "Saving…" : "Mark valid"}
                        </button>
                    </div>
                )}
            </ProfileDialog>
        </div>
    );
}
