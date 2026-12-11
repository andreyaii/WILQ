import { api } from "./client";

export type StudentNotification = {
    id: number;
    title: string;
    message: string;
    createdAt: string;
    read: boolean;
};

export const getStudentNotifications = () =>
    api.get<StudentNotification[]>("/student/notifications");

export const markStudentNotificationRead = (id: number) =>
    api.put<StudentNotification>(`/student/notifications/${id}/read`, {});
