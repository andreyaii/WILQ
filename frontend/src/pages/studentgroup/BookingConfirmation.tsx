import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import BookingStepper from "../../components/BookingStepper.tsx";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    isActiveBooking,
    slotHasPassed,
    verifyStudentSlot,
} from "../../components/slotAvailability.ts";
import {
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";
import { type BookingDraft, isBookingDraft } from "./bookingWorkflow.ts";

export default function BookingConfirmation({
    isReview = false,
}: {
    isReview?: boolean;
}) {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        selectedSlotId,
        getSlot,
        createBooking,
        bookings,
        getRemainingSeats,
        isLoading,
        isInitialLoading,
        loadError,
    } = useStudentData();
    const routeSlotId =
        location.state &&
        typeof location.state === "object" &&
        "slotId" in location.state &&
        typeof location.state.slotId === "string"
            ? location.state.slotId
            : null;
    const slot = getSlot(routeSlotId ?? selectedSlotId ?? "");
    const initialDraft = isBookingDraft(location.state)
        ? location.state
        : undefined;
    const [purpose, setPurpose] = useState(
        initialDraft?.purpose ?? "Project Consultation",
    );
    const [notes, setNotes] = useState(initialDraft?.notes ?? "");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);
    const version = useRef(0);
    useEffect(
        () => () => {
            version.current += 1;
        },
        [],
    );
    const draft: BookingDraft = { purpose, notes };

    // StudentDataContext fetches only the signed-in group's bookings here.
    const activeBooking = bookings.some(isActiveBooking);
    const validationError = loadError
        ? "Your booking information could not be refreshed. Return to available slots and try again."
        : activeBooking
          ? "Your group already has an active booking. Review it before making another booking."
          : !slot
            ? "Please choose an available slot before continuing."
            : slot.isOpen === false ||
                slotHasPassed(slot) ||
                getRemainingSeats(slot) < 1
              ? "This consultation time is no longer available. Please choose another time."
              : "";
    const displayedError = error || (!submitting ? validationError : "");

    const continueToReview = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isLoading) return;
        if (validationError) {
            setError(validationError);
            return;
        }
        setError("");
        navigate("/student/booking-confirmation/review", {
            state: { ...draft, slotId: slot?.id },
        });
    };

    const confirmBooking = async () => {
        if (submittingRef.current) return;
        if (isLoading) return;
        if (!slot || validationError || slotHasPassed(slot)) {
            setError(
                validationError || "This consultation time has already passed.",
            );
            return;
        }
        const request = ++version.current;
        submittingRef.current = true;
        setSubmitting(true);
        setError("");
        try {
            const result = await verifyStudentSlot(slot.id);
            if (request !== version.current) return;
            if (result.error || slotHasPassed(slot)) {
                setError(
                    result.error ||
                        "This consultation time has already passed.",
                );
                return;
            }
            // Only this final action creates a real booking in the backend.
            const booking = await createBooking(slot.id, purpose, notes);
            if (request === version.current) {
                navigate(
                    "/student/bookings/" +
                        encodeURIComponent(booking.reference),
                );
            }
        } catch (reason) {
            if (request === version.current) {
                setError(
                    reason instanceof Error
                        ? reason.message
                        : "The booking could not be saved.",
                );
            }
        } finally {
            if (request === version.current) {
                submittingRef.current = false;
                setSubmitting(false);
            }
        }
    };

    const goToStep = (step: 1 | 2) => {
        if (submittingRef.current) return;
        navigate(
            step === 1 ? "/student/slots" : "/student/booking-confirmation",
            { state: { ...draft, slotId: slot?.id } },
        );
    };

    if (isInitialLoading) return <PageSkeleton kind="confirmation" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">
                        {isReview ? "Final review" : "Review your request"}
                    </span>
                    <h1>
                        {isReview ? "Confirm your booking" : "Booking details"}
                    </h1>
                    <p>
                        {isReview
                            ? "Check your booking details. You can go back to make changes before confirming."
                            : "Review the selected consultation slot and tell us what your group needs help with."}
                    </p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    disabled={submitting}
                    onClick={() => goToStep(isReview ? 2 : 1)}
                >
                    <Icon name="arrow" size={16} />
                    {isReview ? "Back to details" : "Back to slots"}
                </button>
            </div>
            <BookingStepper
                currentStep={isReview ? 3 : 2}
                onStepClick={goToStep}
            />
            {!slot ? (
                <section className="panel empty-state page-empty">
                    <div className="empty-state-icon">
                        <Icon name="calendar" size={24} />
                    </div>
                    <h2>No slot selected</h2>
                    <p>
                        Choose a date and time from the available schedule to
                        continue.
                    </p>
                    <button
                        className="primary-button"
                        type="button"
                        onClick={() => goToStep(1)}
                    >
                        Browse available slots
                        <Icon name="arrow" size={16} />
                    </button>
                </section>
            ) : (
                <div className="review-layout">
                    <section className="panel confirm-card">
                        <div className="review-hero">
                            <div className="large-icon">
                                <Icon name="calendar" size={22} />
                            </div>
                            <div>
                                <span className="eyebrow">
                                    Selected consultation
                                </span>
                                <h2>{slot.topic}</h2>
                                <p>
                                    {formatDate(slot.date)} ·{" "}
                                    {formatTime(slot.startTime)} –{" "}
                                    {formatTime(slot.endTime)}
                                </p>
                            </div>
                        </div>
                        <div className="detail-grid">
                            <div>
                                <span>Booking type</span>
                                <strong>{purpose}</strong>
                            </div>
                            <div>
                                <span>Facilitator</span>
                                <strong>Instructor</strong>
                            </div>
                            <div>
                                <span>Location</span>
                                <strong>{slot.location}</strong>
                            </div>
                            <div>
                                <span>Initial status</span>
                                <strong>Pending review</strong>
                            </div>
                        </div>
                        {displayedError && (
                            <div className="form-error" role="alert">
                                <Icon name="info" size={16} />
                                {displayedError}
                            </div>
                        )}
                        {isReview ? (
                            <>
                                {notes && (
                                    <div className="notes-field readonly-notes">
                                        <label>
                                            What your group would like to
                                            discuss
                                        </label>
                                        <p>{notes}</p>
                                    </div>
                                )}
                                <div className="confirmation-actions">
                                    <button
                                        className="secondary-button"
                                        type="button"
                                        disabled={submitting}
                                        onClick={() => goToStep(2)}
                                    >
                                        Edit booking details
                                    </button>
                                    <button
                                        className="primary-button"
                                        type="button"
                                        disabled={
                                            submitting ||
                                            isLoading ||
                                            Boolean(validationError)
                                        }
                                        onClick={confirmBooking}
                                    >
                                        {submitting
                                            ? "Submitting…"
                                            : "Confirm booking"}
                                        <Icon name="check" size={16} />
                                    </button>
                                </div>
                            </>
                        ) : (
                            <form onSubmit={continueToReview}>
                                <div className="notes-field">
                                    <label htmlFor="booking-purpose">
                                        Booking type
                                    </label>
                                    <select
                                        id="booking-purpose"
                                        value={purpose}
                                        onChange={(event) =>
                                            setPurpose(event.target.value)
                                        }
                                        required
                                    >
                                        <option>Project Consultation</option>
                                        <option>Proposal Review</option>
                                        <option>Progress Review</option>
                                        <option>Technical Consultation</option>
                                        <option>Other</option>
                                    </select>
                                </div>
                                <div className="notes-field">
                                    <label htmlFor="booking-notes">
                                        What would your group like to discuss?{" "}
                                        <em>Optional</em>
                                    </label>
                                    <textarea
                                        id="booking-notes"
                                        value={notes}
                                        onChange={(event) =>
                                            setNotes(event.target.value)
                                        }
                                        maxLength={1000}
                                        placeholder="Add a short note to help the facilitator prepare."
                                    />
                                    <small>
                                        {notes.length}/1000 characters
                                    </small>
                                </div>
                                <div className="confirmation-actions">
                                    <button
                                        className="secondary-button"
                                        type="button"
                                        onClick={() => goToStep(1)}
                                    >
                                        Change slot
                                    </button>
                                    <button
                                        className="primary-button"
                                        type="submit"
                                        disabled={
                                            isLoading ||
                                            Boolean(validationError)
                                        }
                                    >
                                        Continue to confirmation
                                        <Icon name="arrow" size={16} />
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                    <aside className="panel instructions">
                        <div className="large-icon">
                            <Icon name="info" size={20} />
                        </div>
                        <h2>
                            {isReview
                                ? "Before you confirm"
                                : "Before you continue"}
                        </h2>
                        <ul>
                            <li>
                                Make sure the selected date and time work for
                                your whole group.
                            </li>
                            <li>
                                Include enough detail for the facilitator to
                                understand your concern.
                            </li>
                            <li>
                                {isReview
                                    ? "You can return to the previous steps to change your slot or details."
                                    : "You can review and confirm the request before it is submitted."}
                            </li>
                            {isReview && (
                                <li>
                                    Your booking will be submitted as pending
                                    review.
                                </li>
                            )}
                        </ul>
                    </aside>
                </div>
            )}
        </main>
    );
}
