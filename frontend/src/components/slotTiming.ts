import type { ApiSlot } from "../api/booking";
import type { ConsultationSlot } from "../context/StudentDataContext";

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

export function slotHasPassed(
    slot: Pick<ConsultationSlot, "date" | "startTime">,
    now = Date.now(),
) {
    const time =
        slot.startTime.length === 5 ? `${slot.startTime}:00` : slot.startTime;
    const start = Date.parse(`${slot.date}T${time}+08:00`);
    return !Number.isFinite(start) || start <= now;
}

export function availableSlotIds(slots: ApiSlot[], now = Date.now()) {
    return new Set(
        slots
            .filter(
                (slot) =>
                    slot.open && slot.capacity > 0 && !slotHasPassed(slot, now),
            )
            .map((slot) => String(slot.id)),
    );
}

export function instructorSlotState(
    slot: ConsultationSlot,
    today: string,
    dayClosed: boolean | null,
    now: number,
) {
    if (slotHasPassed(slot, now)) return "Time passed";
    if (slot.date === today) {
        if (dayClosed === null) return "Status unavailable";
        if (dayClosed) return "Day closed";
    }
    if (slot.isOpen === false) return "Closed";
    if (slot.isOpen && slot.capacity > 0) return "Available";
    if (slot.isOpen && slot.capacity === 0) return "Booked";
    return "Status unavailable";
}
