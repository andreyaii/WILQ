import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
    type BookingVerification as Booking,
    verifyInstructorBooking,
    verifyNasBooking,
} from "../../api/booking";
import { ApiError } from "../../api/client";
import {
    ConsultationDetails,
    consultationScheduleLabel,
} from "../../components/BookingConsultationInfo";
import BookingReference from "../../components/BookingReference";
import BookingStatusBadge from "../../components/BookingStatusBadge";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";

const referencePattern = /^WILQ-[a-z0-9]+(?:-[a-z0-9]+)*$/i;

function VerificationResult({ booking }: { booking: Booking }) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, []);
    const [date, startTime] = booking.consultationStart.split("T");
    const endTime = booking.consultationEnd.split("T")[1];
    return (
        <section
            className="panel booking-overview-card booking-verification-result"
            aria-labelledby="verification-status"
        >
            <div className="booking-overview-heading">
                <h2 id="verification-status" ref={heading} tabIndex={-1}>
                    Booking status
                </h2>
                <BookingStatusBadge status={booking.bookingStatus} />
            </div>
            <div className="verification-group">
                <span className="booking-detail-label">Student group</span>
                <h3>{booking.groupName}</h3>
                <span>{booking.groupCode}</span>
            </div>
            <ConsultationDetails
                date={date}
                startTime={startTime}
                endTime={endTime}
                scheduleLabel={consultationScheduleLabel(booking.bookingStatus)}
                instructor={booking.instructor}
                bookingType={booking.bookingType}
            />
            <BookingReference reference={booking.reference} />
        </section>
    );
}

function Lookup({
    reference,
    verify,
}: {
    reference: string;
    verify: typeof verifyNasBooking;
}) {
    const navigate = useNavigate();
    const input = useRef<HTMLInputElement>(null);
    const [value, setValue] = useState(reference);
    const [loading, setLoading] = useState(Boolean(reference));
    const [booking, setBooking] = useState<Booking | null>(null);
    const [error, setError] = useState("");
    const [serviceError, setServiceError] = useState("");

    useEffect(() => {
        if (!loading) return;
        let active = true;
        async function lookup() {
            try {
                if (!referencePattern.test(reference)) {
                    setError("Enter a valid booking reference.");
                    return;
                }
                const response = await verify(reference);
                if (active) setBooking(response);
            } catch (reason) {
                if (!active) return;
                const status = reason instanceof ApiError ? reason.status : 0;
                if (status === 404) setError("Booking record not found.");
                else if (status === 400)
                    setError("Enter a valid booking reference.");
                else
                    setServiceError(
                        "Unable to verify this booking. Please try again.",
                    );
            } finally {
                if (active) setLoading(false);
            }
        }
        queueMicrotask(() => {
            if (active) void lookup();
        });
        return () => {
            active = false;
        };
    }, [loading, reference, verify]);

    function clear() {
        setLoading(false);
        setBooking(null);
        setError("");
        setServiceError("");
    }
    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (loading) return;
        const ref = value.trim();
        clear();
        setValue(ref);
        if (!referencePattern.test(ref)) {
            setError(
                ref
                    ? "Enter a valid booking reference."
                    : "Enter a booking reference.",
            );
            input.current?.focus();
        } else if (ref === reference) {
            setLoading(true);
        } else {
            navigate("/booking-verification/" + encodeURIComponent(ref));
        }
    }

    return (
        <>
            <section
                className="panel booking-verification-tools"
                aria-label="Booking lookup"
            >
                <form
                    className="booking-verification-form"
                    aria-busy={loading}
                    noValidate
                    onSubmit={submit}
                >
                    <label className="booking-verification-field">
                        Booking reference
                        <input
                            ref={input}
                            value={value}
                            placeholder="Enter booking reference"
                            autoComplete="off"
                            required
                            aria-invalid={!!error}
                            aria-describedby={
                                error ? "verification-error" : undefined
                            }
                            onChange={(event) => {
                                clear();
                                setValue(event.target.value);
                            }}
                        />
                    </label>
                    <button
                        className="primary-button book-consultation"
                        type="submit"
                        disabled={loading}
                    >
                        <Icon name="search" size={16} />
                        {loading ? "Searching…" : "Search"}
                    </button>
                </form>
                {(error || serviceError) && (
                    <p
                        id="verification-error"
                        className="booking-verification-error"
                        role="alert"
                    >
                        <Icon name="info" size={16} />
                        {error || serviceError}
                    </p>
                )}
            </section>
            {booking && <VerificationResult booking={booking} />}
        </>
    );
}

export default function BookingVerification() {
    const { reference = "" } = useParams();
    const { currentUser } = useAuth();
    const role = currentUser?.role;
    return (
        <main className="student-page booking-details-page booking-verification-page">
            <header className="page-header detail-title">
                <div>
                    <h1>Booking verification</h1>
                    <p>
                        Enter a booking reference to verify its current status.
                    </p>
                </div>
            </header>
            {currentUser && (role === "NAS" || role === "INSTRUCTOR") ? (
                <Lookup
                    key={currentUser.id + reference}
                    reference={reference}
                    verify={
                        role === "NAS"
                            ? verifyNasBooking
                            : verifyInstructorBooking
                    }
                />
            ) : (
                <p role="alert">
                    Booking verification is available to NAS moderators and
                    assigned instructors.
                </p>
            )}
        </main>
    );
}
