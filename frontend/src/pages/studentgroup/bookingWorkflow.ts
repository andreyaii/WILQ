export const BOOKING_TYPES = [
    "Project Consultation",
    "Proposal Review",
    "Progress Review",
    "Technical Consultation",
    "Other",
] as const;

export type BookingPurpose = (typeof BOOKING_TYPES)[number];

export type BookingDraft = {
    purpose: BookingPurpose | "";
};

export function isBookingPurpose(value: unknown): value is BookingPurpose {
    return (
        typeof value === "string" &&
        BOOKING_TYPES.some((bookingType) => bookingType === value)
    );
}

export function isBookingDraft(value: unknown): value is BookingDraft {
    if (!value || typeof value !== "object") {
        return false;
    }

    const draft = value as { purpose?: unknown };
    return draft.purpose === "" || isBookingPurpose(draft.purpose);
}
