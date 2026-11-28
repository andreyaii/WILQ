import { type SubmitEvent, useEffect, useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import {
    type NasBooking,
    type NasBookingStatus,
    useNasData,
} from "../../context/NasDataContext.tsx";

export function NasStatusBadge({ status }: { status: NasBookingStatus }) {
    return (
        <span className={"status nas-status-" + status.toLowerCase()}>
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
}: {
    booking: NasBooking;
    onClose: () => void;
}) {
    const { setBookingStatus, deleteBooking } = useNasData();
    const [confirmDelete, setConfirmDelete] = useState(false);

    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape")
                confirmDelete ? setConfirmDelete(false) : onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [confirmDelete, onClose]);

    const confirm = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        deleteBooking(booking.reference);
        setConfirmDelete(false);
        onClose();
    };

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
                            <span>Representative</span>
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
                    {confirmDelete ? (
                        <form className="nas-confirm-delete" onSubmit={confirm}>
                            <div>
                                <strong>Delete invalid booking?</strong>
                                <p>
                                    This removes the submission from the
                                    moderator workspace.
                                </p>
                            </div>
                            <div>
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={() => setConfirmDelete(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="nas-review-action nas-review-delete"
                                >
                                    Confirm delete
                                </button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <button
                                type="button"
                                aria-pressed={booking.status === "Invalid"}
                                className={
                                    booking.status === "Invalid"
                                        ? "nas-review-action nas-review-invalid selected"
                                        : "nas-review-action nas-review-invalid"
                                }
                                onClick={() =>
                                    setBookingStatus(
                                        booking.reference,
                                        "Invalid",
                                    )
                                }
                            >
                                <Icon name="close" size={15} />
                                Mark invalid
                            </button>
                            <div className="nas-review-action-group">
                                <button
                                    type="button"
                                    className={
                                        booking.status === "Valid"
                                            ? "nas-review-action nas-review-valid success"
                                            : "nas-review-action nas-review-valid"
                                    }
                                    onClick={() =>
                                        setBookingStatus(
                                            booking.reference,
                                            "Valid",
                                        )
                                    }
                                >
                                    <Icon name="check" size={15} />
                                    Mark valid
                                </button>
                                <button
                                    type="button"
                                    className="nas-review-action nas-review-delete"
                                    onClick={() => setConfirmDelete(true)}
                                >
                                    Delete invalid
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
