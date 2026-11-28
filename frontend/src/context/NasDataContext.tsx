import { createContext, type ReactNode, useContext, useMemo } from "react";
import { type BookingStatus, useStudentData } from "./StudentDataContext.tsx";

export type NasBookingStatus =
    | "Pending"
    | "Valid"
    | "Invalid"
    | "Cancelled"
    | "Completed";
export type QueueStatus = "Waiting" | "Next" | "In progress";

export type NasBooking = {
    reference: string;
    groupName: string;
    representative: string;
    program: string;
    section: string;
    purpose: string;
    date: string;
    startTime: string;
    endTime: string;
    instructor: string;
    location: string;
    notes: string;
    status: NasBookingStatus;
    queueStatus: QueueStatus;
    queueOrder: number;
    submittedAt: string;
};

type Value = {
    bookings: NasBooking[];
    setBookingStatus: (reference: string, status: NasBookingStatus) => void;
    reorderBookings: (source: string, target: string) => void;
    deleteBooking: (reference: string) => void;
};

const Context = createContext<Value | null>(null);

function toNasStatus(status: BookingStatus): NasBookingStatus {
    switch (status) {
        case "Approved":
            return "Valid";
        case "Rejected":
            return "Invalid";
        case "Cancelled":
            return "Cancelled";
        case "Completed":
            return "Completed";
        default:
            return "Pending";
    }
}

function toStudentStatus(status: NasBookingStatus): BookingStatus {
    switch (status) {
        case "Valid":
            return "Approved";
        case "Invalid":
            return "Rejected";
        case "Completed":
            return "Completed";
        case "Cancelled":
            return "Cancelled";
        default:
            return "Pending";
    }
}

export function NasDataProvider({ children }: { children: ReactNode }) {
    const {
        bookings: studentBookings,
        slots,
        profile,
        updateBookingStatus,
        deleteBooking: removeBooking,
        reorderBookings,
    } = useStudentData();

    const value = useMemo<Value>(() => {
        const sortedQueue = [...studentBookings]
            .filter(
                (booking) =>
                    booking.status === "Pending" ||
                    booking.status === "Approved",
            )
            .sort(
                (left, right) =>
                    (left.queueOrder ?? Number.MAX_SAFE_INTEGER) -
                        (right.queueOrder ?? Number.MAX_SAFE_INTEGER) ||
                    left.createdAt.localeCompare(right.createdAt),
            );
        const queuePosition = new Map(
            sortedQueue.map((booking, index) => [booking.reference, index]),
        );

        const bookings: NasBooking[] = studentBookings.map((booking) => {
            const slot = slots.find((item) => item.id === booking.slotId);
            const position = queuePosition.get(booking.reference);
            return {
                reference: booking.reference,
                groupName: booking.groupName || profile.groupName,
                representative:
                    booking.representative || profile.representative,
                program: booking.program || profile.program,
                section: booking.section || profile.section,
                purpose: booking.purpose,
                date: slot?.date ?? "",
                startTime: slot?.startTime ?? "",
                endTime: slot?.endTime ?? "",
                instructor: slot?.instructor ?? "Not assigned",
                location: slot?.location ?? "Schedule unavailable",
                notes: booking.notes,
                status: toNasStatus(booking.status),
                queueStatus: position === 0 ? "Next" : "Waiting",
                queueOrder:
                    booking.queueOrder ?? position ?? Number.MAX_SAFE_INTEGER,
                submittedAt: booking.createdAt,
            };
        });

        return {
            bookings,
            setBookingStatus: (reference, status) => {
                if (
                    status !== "Pending" &&
                    status !== "Valid" &&
                    status !== "Invalid"
                )
                    return;
                updateBookingStatus(reference, toStudentStatus(status));
            },
            reorderBookings,
            deleteBooking: removeBooking,
        };
    }, [
        studentBookings,
        slots,
        profile,
        updateBookingStatus,
        removeBooking,
        reorderBookings,
    ]);

    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useNasData() {
    const value = useContext(Context);
    if (!value)
        throw new Error("useNasData must be used within NasDataProvider");
    return value;
}
