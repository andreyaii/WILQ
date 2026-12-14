import { createContext, type ReactNode, useContext, useMemo } from "react";
import { useFeedback } from "../pages/common/ProfileForm";
import { canDeleteBooking } from "./bookingDeletion";
import { nasBookingStatus } from "./bookingStatus";
import {
    type ConsultationSessionStatus,
    useStudentData,
} from "./StudentDataContext.tsx";

export type NasBookingStatus =
    | "Pending"
    | "Valid"
    | "Invalid"
    | "Cancelled"
    | "Completed"
    | "No Show";
type QueueStatus = "Waiting" | "Next" | "In progress";

export type NasBooking = {
    id: string;
    reference: string;
    groupName: string;
    groupCode: string;
    canReview: boolean;
    canDelete: boolean;
    representative: string;
    program: string;
    section: string;
    purpose: string;
    date: string;
    startTime: string;
    endTime: string;
    scheduledDate: string;
    scheduledStartTime: string;
    scheduledEndTime: string;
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
    carryForward?: boolean;
};

type Value = {
    bookings: NasBooking[];
    isInitialLoading: boolean;
    setBookingStatus: (
        reference: string,
        status: NasBookingStatus,
    ) => Promise<void>;
    swapBookingSlots: (source: string, target: string) => Promise<void>;
    deleteBookings: ReturnType<typeof useStudentData>["deleteBookings"];
    message: string;
    setMessage: (message: string) => void;
};

const Context = createContext<Value | null>(null);

export function NasDataProvider({ children }: { children: ReactNode }) {
    const {
        bookings: sourceBookings,
        slots,
        sessions,
        isInitialLoading,
        getBookingSchedule,
        updateBookingStatus,
        deleteBookings: removeBookings,
        swapBookingSlots,
    } = useStudentData();

    const [message, setMessage] = useFeedback(3000);
    const value = useMemo<Value>(() => {
        const slotsById = new Map(slots.map((slot) => [slot.id, slot]));
        const queuedByInstructorAndDay = new Map<
            string,
            typeof sourceBookings
        >();
        for (const booking of sourceBookings) {
            if (
                booking.status !== "Approved" ||
                booking.reviewResult !== "VALID" ||
                booking.carryForward
            )
                continue;
            const slot = slotsById.get(booking.slotId);
            if (!slot) continue;
            const key = JSON.stringify([slot.instructor, slot.date]);
            const rows = queuedByInstructorAndDay.get(key) ?? [];
            rows.push(booking);
            queuedByInstructorAndDay.set(key, rows);
        }
        const queuePosition = new Map<string, number>();
        for (const rows of queuedByInstructorAndDay.values()) {
            rows.sort((left, right) => {
                const leftSlot = slotsById.get(left.slotId);
                const rightSlot = slotsById.get(right.slotId);
                return (
                    (leftSlot?.startTime ?? "").localeCompare(
                        rightSlot?.startTime ?? "",
                    ) || left.reference.localeCompare(right.reference)
                );
            });
            rows.forEach((booking, index) =>
                queuePosition.set(booking.reference, index),
            );
        }

        const bookings: NasBooking[] = sourceBookings.map((booking) => {
            const slot = slotsById.get(booking.slotId);
            const schedule = getBookingSchedule(booking.reference);
            const session = sessions[booking.reference];
            const position = queuePosition.get(booking.reference);
            const status = nasBookingStatus(booking.status);
            const sessionStatus =
                session?.status ??
                (booking.status === "Completed" ? "Completed" : "Not Started");
            const canReview = booking.operationalStatus === "Approved";
            return {
                id: booking.id,
                groupCode: booking.groupCode ?? "",
                canReview,
                canDelete: canDeleteBooking(booking) && !session,
                reference: booking.reference,
                groupName: booking.groupName ?? "",
                representative: booking.representative ?? "",
                program: booking.program ?? "",
                section: booking.section ?? "",
                purpose: booking.purpose,
                date: booking.carryForward
                    ? (booking.carryForwardDate ?? "")
                    : (schedule?.date ?? slot?.date ?? ""),
                startTime: booking.carryForward
                    ? ""
                    : (schedule?.startTime ?? slot?.startTime ?? ""),
                endTime: booking.carryForward
                    ? ""
                    : (schedule?.endTime ?? slot?.endTime ?? ""),
                scheduledDate: booking.carryForward
                    ? (booking.carryForwardDate ?? "")
                    : (slot?.date ?? schedule?.date ?? ""),
                scheduledStartTime: booking.carryForward
                    ? ""
                    : (slot?.startTime ?? schedule?.startTime ?? ""),
                scheduledEndTime: booking.carryForward
                    ? ""
                    : (slot?.endTime ?? schedule?.endTime ?? ""),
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
                    position ?? booking.queueOrder ?? Number.MAX_SAFE_INTEGER,
                submittedAt: booking.createdAt,
                carryForward: booking.carryForward,
            };
        });

        return {
            bookings,
            isInitialLoading,
            setBookingStatus: async (reference, status) => {
                if (status !== "Valid" && status !== "Invalid") {
                    throw new Error(
                        "A booking review must be marked valid or invalid.",
                    );
                }
                await updateBookingStatus(
                    reference,
                    status === "Valid" ? "Approved" : "Rejected",
                );
                setMessage("Booking marked as " + status.toLowerCase() + ".");
            },
            swapBookingSlots,
            message,
            setMessage,
            deleteBookings: removeBookings,
        };
    }, [
        sourceBookings,
        slots,
        sessions,
        isInitialLoading,
        getBookingSchedule,
        updateBookingStatus,
        message,
        setMessage,
        removeBookings,
        swapBookingSlots,
    ]);

    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useNasData() {
    const value = useContext(Context);
    if (!value)
        throw new Error("useNasData must be used within NasDataProvider");
    return value;
}
