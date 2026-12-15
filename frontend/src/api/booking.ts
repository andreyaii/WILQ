import { api, refreshAccessToken, tokenStore } from "./client";

export type ApiSlot = {
    id: number;
    date: string;
    startTime: string;
    endTime: string;
    instructor: string;
    capacity: number;
    open: boolean;
};

export type ApiBooking = {
    id: number;
    reference: string;
    slotId: number;
    groupName: string;
    purpose: string;
    notes: string | null;
    status: string;
    createdAt: string;
    updatedAt: string;
    expectedStartTime: string;
    queuePosition: number | null;
    actualStart: string | null;
    actualEnd: string | null;
    groupCode: string;
    program: string | null;
    section: string | null;
    representative: string | null;
    email: string | null;
    slotDate: string;
    slotStartTime: string;
    slotEndTime: string;
    instructor: string;
    reviewResult: string | null;
    reviewHistory?: {
        reviewResult: string | null;
        reviewedAt: string | null;
    }[];
    cancelledAt?: string | null;
    noShowAt?: string | null;
    deleted: boolean;
    slotOpen: boolean;
    slotCapacity: number;
    pausedAt: string | null;
    pausedSeconds: number;
    movedForward: boolean;
    carryForward: boolean;
    carryForwardDate: string | null;
};

export type BookingVerification = {
    reference: string;
    groupName: string;
    groupCode: string;
    consultationStart: string;
    consultationEnd: string;
    bookingType: string;
    instructor: string;
    operationalStatus: string;
    bookingStatus: string;
    reviewResult: string | null;
    reviewStatus: string;
};

export type EndForTodayResponse = {
    date: string;
    ended: boolean;
    assigned: number;
    pending: number;
    failed: number;
    bookings: ApiBooking[];
};

export type BookingAction = "start" | "pause" | "resume" | "end" | "no-show";

export const getStudentSlots = () => api.get<ApiSlot[]>("/student/slots");
export const getInstructorSlots = () => api.get<ApiSlot[]>("/instructor/slots");
export const getStudentBookings = () =>
    api.get<ApiBooking[]>("/student/bookings");
export const getNasBookings = () => api.get<ApiBooking[]>("/nas/bookings");
export const getInstructorBookings = () =>
    api.get<ApiBooking[]>("/instructor/bookings");
export const verifyNasBooking = (reference: string) =>
    api.get<BookingVerification>(
        `/nas/bookings/verification/${encodeURIComponent(reference)}`,
    );
export const verifyInstructorBooking = (reference: string) =>
    api.get<BookingVerification>(
        `/instructor/bookings/verification/${encodeURIComponent(reference)}`,
    );

export const createBooking = (slotId: number, purpose: string) =>
    api.post<ApiBooking>("/student/bookings", { slotId, purpose });

export const cancelBooking = (id: number) =>
    api.delete<ApiBooking>(`/student/bookings/${id}`);

export const reviewBooking = (
    id: number,
    result: "VALID" | "INVALID",
    remarks?: string,
) => 
    api.post<ApiBooking>(`/nas/bookings/${id}/review`, { result, remarks });

export const removeBooking = (id: number, reason: string) =>
    api.delete<ApiBooking>(
        `/nas/bookings/${id}?reason=${encodeURIComponent(reason)}`,
    );

export const swapBookingSlots = (sourceId: number, targetId: number) =>
    api.post<ApiBooking[]>("/nas/bookings/swap", { sourceId, targetId });

export const createSlot = (startTime: string, endTime: string) =>
    api.post<ApiSlot>("/instructor/slots", { startTime, endTime });

export const setSlotOpen = (id: number, open: boolean) =>
    api.put<ApiSlot>(`/instructor/slots/${id}/open?open=${open}`, {});

export const transitionBooking = (id: number, action: BookingAction) =>
    api.post<ApiBooking>(`/instructor/bookings/${id}/${action}`);

export const endForToday = (bookingIds: number[]) =>
    api.post<EndForTodayResponse>("/instructor/end-for-today", {
        bookingIds,
    });

export const reopenToday = (date: string) =>
    api.post<void>(`/instructor/reopen-today?date=${encodeURIComponent(date)}`);

export const getInstructorDayStatus = async (date: string) => {
    if (!tokenStore.get()) {
        await refreshAccessToken();
    }

    return api.get<boolean>(
        `/instructor/day-status?date=${encodeURIComponent(date)}`,
    );
};
