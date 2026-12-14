import type { AccountResponse } from "../types/account";
import { api } from "./client";

export const getAccount = async () => {
    return api.get<AccountResponse>("/users/me");
};

export const changePassword = (currentPassword: string, newPassword: string) =>
    api.put<void>("/users/password", { currentPassword, newPassword });

export type StaffProfileUpdate = Pick<AccountResponse, "username" | "email">;

export const updateStaffProfile = (profile: StaffProfileUpdate) =>
    api.put<AccountResponse>("/users/me", profile);
