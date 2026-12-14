import { QRCodeSVG } from "qrcode.react";
import {
    type BookingStatus,
    formatDate,
    formatTime,
} from "../context/StudentDataContext.tsx";

export function formatConsultationDate(value?: string) {
    if (!value) return undefined;

    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return undefined;

    return formatDate(value, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    });
}

export function formatConsultationTime(
    startTime?: string,
    endTime?: string,
    fallback = "Time unavailable",
) {
    return startTime && endTime
        ? `${formatTime(startTime)} – ${formatTime(endTime)}`
        : fallback;
}

export function consultationScheduleLabel(
    status: BookingStatus,
    movedForward = false,
) {
    switch (status) {
        case "Pending":
        case "Rejected":
            return "Requested schedule";
        case "Approved":
            return "Confirmed schedule";
        case "Cancelled":
            return movedForward ? "Last scheduled time" : "Original schedule";
        case "Completed":
        case "No Show":
            return "Consultation schedule";
    }
}

type BookingConsultationInfoProps = {
    reference: string;
    date?: string;
    scheduleLabel: string;
    startTime?: string;
    endTime?: string;
    scheduleFallback?: string;
    instructor: string;
    bookingType: string;
    queuePosition?: number;
};

export default function BookingConsultationInfo({
    reference,
    date,
    scheduleLabel,
    startTime,
    endTime,
    scheduleFallback = "Time unavailable",
    instructor,
    bookingType,
    queuePosition,
}: BookingConsultationInfoProps) {
    const fullDate = formatConsultationDate(date);
    const timeRange = formatConsultationTime(
        startTime,
        endTime,
        scheduleFallback,
    );

    return (
        <div className="booking-summary-grid">
            {reference ? (
                <div
                    className="booking-qr"
                    role="img"
                    aria-label={`Booking QR code for reference ${reference}`}
                >
                    <QRCodeSVG
                        value={`${window.location.origin}/booking-verification/${encodeURIComponent(reference)}`}
                        size={120}
                        level="M"
                        marginSize={4}
                        aria-hidden="true"
                    />
                </div>
            ) : (
                <p className="booking-qr-unavailable" role="status">
                    Booking QR unavailable.
                </p>
            )}
            <div className="booking-consultation-information">
                <h3 className="booking-consultation-date">
                    {fullDate ? (
                        <time dateTime={date}>{fullDate}</time>
                    ) : (
                        "Consultation date unavailable"
                    )}
                </h3>
                <div className="booking-consultation-meta">
                    <div className="booking-schedule-detail">
                        <span className="booking-detail-label">
                            {scheduleLabel}
                        </span>
                        <strong className="booking-consultation-time">
                            {timeRange}
                        </strong>
                    </div>
                    <div className="booking-instructor-detail">
                        <span className="booking-detail-label">Instructor</span>
                        <strong>{instructor}</strong>
                    </div>
                    <div className="booking-type-detail">
                        <span className="booking-detail-label">
                            Booking type
                        </span>
                        <strong>{bookingType}</strong>
                    </div>
                    {queuePosition !== undefined && (
                        <div className="booking-queue-position">
                            <span className="booking-detail-label">Queue</span>
                            <strong>#{queuePosition}</strong>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
