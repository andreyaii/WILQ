import {
    type ApiBooking,
    type ApiSlot,
    getStudentBookings,
    getStudentSlots,
} from "../api/booking";

import type {
    Booking,
    ConsultationSlot,
} from "../context/StudentDataContext.tsx";

export function manilaDateKey(now = Date.now()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const part = (type: string) =>
        parts.find((item) => item.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addCalendarDays(date: string, days: number) {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
}

export function weekStart(date: string) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return addCalendarDays(date, -((day + 6) % 7));
}

export function slotHasPassed(
    slot: Pick<ConsultationSlot, "date" | "startTime">,
    now = Date.now(),
) {
    const time =
        slot.startTime.length === 5 ? `${slot.startTime}:00` : slot.startTime;
    const start = Date.parse(`${slot.date}T${time}+08:00`);
    return !Number.isFinite(start) || start <= now;
}

export function isActiveBooking(booking: Booking) {
    return (
        !booking.deleted &&
        (booking.status === "Pending" ||
            booking.status === "Approved" ||
            (booking.status === "Rejected" && Boolean(booking.reviewResult)))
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
        ["INVALID", "FAKE", "DUPLICATE"].includes(booking.reviewResult ?? "")
    ) {
        return Boolean(booking.reviewResult);
    }
    return true;
}

export function availableSlotIds(slots: ApiSlot[]) {
    return new Set(
        slots
            .filter(
                (slot) =>
                    slot.open && slot.capacity > 0 && !slotHasPassed(slot),
            )
            .map((slot) => String(slot.id)),
    );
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
            ? "Your group already has an active booking. Review it before making another booking."
            : !ids.has(slotId)
              ? "This consultation time is no longer available. Please choose another time."
              : "",
    };
}
