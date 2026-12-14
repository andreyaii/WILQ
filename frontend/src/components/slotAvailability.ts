import {
    type ApiBooking,
    getStudentBookings,
    getStudentSlots,
} from "../api/booking";

import type { Booking } from "../context/StudentDataContext.tsx";

import { availableSlotIds } from "./slotTiming";

export { availableSlotIds, manilaDateKey, slotHasPassed } from "./slotTiming";

export function addCalendarDays(date: string, days: number) {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
}

export function weekStart(date: string) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return addCalendarDays(date, -((day + 6) % 7));
}

export function isActiveBooking(booking: Booking) {
    return (
        !booking.deleted &&
        (booking.status === "Pending" || booking.status === "Approved")
    );
}

// Mirrors the current StudentDataContext.mapApiBooking status mapping.
function isActiveApiBooking(booking: ApiBooking) {
    if (
        booking.deleted ||
        booking.status === "Completed" ||
        booking.status === "Cancelled"
    ) {
        return false;
    }
    if (
        booking.status === "Rejected" ||
        booking.status === "Removed" ||
        booking.reviewResult === "INVALID"
    ) {
        return false;
    }
    return true;
}

// Both GET endpoints already exist. This does not create or reserve anything.
export async function verifyStudentSlot(slotId: string) {
    const [slots, bookings] = await Promise.all([
        getStudentSlots(),
        getStudentBookings(),
    ]);
    const ids = availableSlotIds(slots);
    const active = bookings.some(isActiveApiBooking);
    return {
        ids,
        error: active
            ? "Your group already has an active booking."
            : !ids.has(slotId)
              ? "This consultation time is no longer available. Please choose another time."
              : "",
        bookingReferences: bookings.map((booking) => booking.reference),
    };
}
