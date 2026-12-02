import { api } from "./client";
import type {
    LoginRequest,
    RegisterRequest,
    AuthResponse,
} from "../types/auth";
import type { AccountResponse } from "../types/account";

export const register = async (credentials: RegisterRequest) => {
    return api.post<AccountResponse>("/auth/register", credentials, { auth: false });
};

export const login = async (credentials: LoginRequest) => {
    return api.post<AuthResponse>("/auth/login", credentials, { auth: false });
};

export const logout = async () => {
    return api.post<void>("/auth/logout", undefined, { auth: false });
};
