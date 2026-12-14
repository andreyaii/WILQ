import type { NasBookingStatus } from "./NasDataContext";
import type { BookingStatus } from "./StudentDataContext";

export function bookingStatus(
    operational: string,
    review?: string | null,
): BookingStatus {
    switch (operational) {
        case "Completed":
        case "Cancelled":
        case "No Show":
            return operational;
        case "Rejected":
        case "Removed":
            return "Rejected";
    }
    if (review === "VALID") return "Approved";
    if (review === "INVALID" || review === "DUPLICATE" || review === "FAKE")
        return "Rejected";
    return "Pending";
}

export function nasBookingStatus(status: BookingStatus): NasBookingStatus {
    if (status === "Rejected") return "Invalid";
    if (status === "Approved") return "Valid";
    return status;
}
