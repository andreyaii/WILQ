import { api } from "./client";
import type { AccountResponse } from "../types/account";

export const getAccount = async () => {
    return api.get<AccountResponse>("/users/me");
};

export const changePassword = (
    currentPassword: string,
    newPassword: string,
) => api.put<void>("/users/password", { currentPassword, newPassword });