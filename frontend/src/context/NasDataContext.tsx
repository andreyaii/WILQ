import { createContext, type ReactNode, useContext, useMemo } from "react";
import {
    type BookingStatus,
    type ConsultationSessionStatus,
    useStudentData,
} from "./StudentDataContext.tsx";

export type NasBookingStatus =
    | "Pending"
    | "Valid"
    | "Invalid"
    | "Cancelled"
    | "Completed";
export type QueueStatus = "Waiting" | "Next" | "In progress";

export type NasBooking = {
    id: string;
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
    sessionStatus: ConsultationSessionStatus | "Not Started";
    actualStartAt?: string;
    actualEndAt?: string;
    queueStatus: QueueStatus;
    queueOrder: number;
    submittedAt: string;
};

type Value = {
    bookings: NasBooking[];
    setBookingStatus: (
        reference: string,
        status: NasBookingStatus,
    ) => Promise<void>;
    reorderBookings: (source: string, target: string) => Promise<void>;
    deleteBooking: (reference: string) => Promise<void>;
    deleteBookings: (references: string[]) => Promise<void>;
};

const Context = createContext<Value | null>(null);

function toNasStatus(
    status: BookingStatus,
    reviewResult?: string,
): NasBookingStatus {
    if (status === "Completed") return "Completed";
    if (status === "Cancelled") return "Cancelled";
    if (
        status === "Rejected" ||
        reviewResult === "INVALID" ||
        reviewResult === "FAKE" ||
        reviewResult === "DUPLICATE"
    ) {
        return "Invalid";
    }
    if (reviewResult === "VALID") return "Valid";
    return "Pending";
}

function toStudentStatus(status: NasBookingStatus): BookingStatus {
    return status === "Invalid" ? "Rejected" : "Approved";
}

export function NasDataProvider({ children }: { children: ReactNode }) {
    const {
        bookings: sourceBookings,
        slots,
        sessions,
        getBookingSchedule,
        updateBookingStatus,
        deleteBooking: removeBooking,
        deleteBookings: removeBookings,
        reorderBookings,
    } = useStudentData();

    const value = useMemo<Value>(() => {
        const sortedQueue = [...sourceBookings]
            .filter(
                (booking) =>
                    booking.status === "Approved" &&
                    booking.reviewResult === "VALID",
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

        const bookings: NasBooking[] = sourceBookings.map((booking) => {
            const slot = slots.find((item) => item.id === booking.slotId);
            const schedule = getBookingSchedule(booking.reference);
            const session = sessions[booking.reference];
            const position = queuePosition.get(booking.reference);
            const status = toNasStatus(booking.status, booking.reviewResult);
            const sessionStatus =
                session?.status ??
                (booking.status === "Completed" ? "Completed" : "Not Started");
            return {
                id: booking.id,
                reference: booking.reference,
                groupName: booking.groupName ?? "",
                representative: booking.representative ?? "",
                program: booking.program ?? "",
                section: booking.section ?? "",
                purpose: booking.purpose,
                date: schedule?.date ?? slot?.date ?? "",
                startTime: schedule?.startTime ?? slot?.startTime ?? "",
                endTime: schedule?.endTime ?? slot?.endTime ?? "",
                instructor: slot?.instructor ?? "Not assigned",
                location: slot?.location ?? "Location not specified",
                notes: booking.notes,
                status,
                sessionStatus,
                actualStartAt: session?.actualStartAt,
                actualEndAt: session?.actualEndAt,
                queueStatus:
                    sessionStatus === "In Progress" ||
                    sessionStatus === "Paused"
                        ? "In progress"
                        : position === 0
                          ? "Next"
                          : "Waiting",
                queueOrder:
                    booking.queueOrder ?? position ?? Number.MAX_SAFE_INTEGER,
                submittedAt: booking.createdAt,
            };
        });

        return {
            bookings,
            setBookingStatus: async (reference, status) => {
                if (status !== "Valid" && status !== "Invalid") {
                    throw new Error(
                        "A booking review must be marked valid or invalid.",
                    );
                }
                await updateBookingStatus(reference, toStudentStatus(status));
            },
            reorderBookings,
            deleteBooking: removeBooking,
            deleteBookings: removeBookings,
        };
    }, [
        sourceBookings,
        slots,
        sessions,
        getBookingSchedule,
        updateBookingStatus,
        removeBooking,
        removeBookings,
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
