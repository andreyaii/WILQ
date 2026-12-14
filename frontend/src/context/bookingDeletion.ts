import type { Booking } from "./StudentDataContext";

export function canDeleteBooking(booking: Booking) {
    return (
        booking.operationalStatus === "Cancelled" ||
        (booking.operationalStatus === "Approved" &&
            booking.status === "Rejected")
    );
}

export async function deleteBatch(
    references: string[],
    refresh: () => Promise<Booking[] | undefined>,
    remove: (booking: Booking) => Promise<void>,
) {
    // A previous request may have committed even if its response was lost.
    const before = await refresh();
    if (!before) throw new Error("Refresh bookings before deleting.");
    const byReference = new Map(before.map((row) => [row.reference, row]));
    const targets = [...new Set(references)].filter((ref) =>
        byReference.has(ref),
    );
    const deleted: string[] = [];
    for (const reference of targets) {
        const booking = byReference.get(reference);
        if (!booking || !canDeleteBooking(booking)) continue;
        try {
            await remove(booking);
            deleted.push(reference);
        } catch {
            // Reconcile lost responses and refusals against the same list.
        }
    }
    const after = await refresh().catch(() => undefined);
    if (!after) {
        return {
            deleted,
            remaining: targets.filter((ref) => !deleted.includes(ref)),
            refreshed: false,
        };
    }
    const present = new Set(after.map((row) => row.reference));
    return {
        deleted: targets.filter((ref) => !present.has(ref)),
        remaining: targets.filter((ref) => present.has(ref)),
        refreshed: true,
    };
}
