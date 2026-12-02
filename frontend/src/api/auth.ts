import type { AccountResponse } from "../types/account";
import type {
    AuthResponse,
    LoginRequest,
    RegisterRequest,
} from "../types/auth";
import { api } from "./client";

export const register = async (credentials: RegisterRequest) => {
    return api.post<AccountResponse>("/auth/register", credentials, {
        auth: false,
    });
};

export const login = async (credentials: LoginRequest) => {
    return api.post<AuthResponse>("/auth/login", credentials, { auth: false });
};

export const logout = async () => {
    return api.post<void>("/auth/logout", undefined, { auth: false });
};
