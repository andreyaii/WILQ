import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useState,
} from "react";
import {
    getAccount,
    type StaffProfileUpdate,
    updateStaffProfile,
} from "../api/account";
import { login as loginRequest, logout as logoutRequest } from "../api/auth";
import { refreshAccessToken, tokenStore } from "../api/client";
import type { AccountResponse } from "../types/account";
import type { LoginRequest } from "../types/auth";

type AuthContextValue = {
    currentUser: AccountResponse | null;
    isAuthenticated: boolean;
    isInitializing: boolean;
    login: (credentials: LoginRequest) => Promise<AccountResponse>;
    saveStaffProfile: (profile: StaffProfileUpdate) => Promise<AccountResponse>;
    logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [currentUser, setCurrentUser] = useState<AccountResponse | null>(
        null,
    );

    const [isInitializing, setIsInitializing] = useState(true);

    useEffect(() => {
        let active = true;

        const restoreSession = async () => {
            try {
                const accessToken = await refreshAccessToken();

                if (!active || !accessToken) {
                    return;
                }

                const account = await getAccount();

                if (active) {
                    setCurrentUser(account);
                }
            } catch {
                if (active) {
                    tokenStore.set(null);
                    setCurrentUser(null);
                }
            } finally {
                if (active) {
                    setIsInitializing(false);
                }
            }
        };

        void restoreSession();

        return () => {
            active = false;
        };
    }, []);

    const login = async (
        credentials: LoginRequest,
    ): Promise<AccountResponse> => {
        const response = await loginRequest(credentials);

        tokenStore.set(response.accessToken);

        try {
            const account = await getAccount();

            setCurrentUser(account);

            return account;
        } catch (error) {
            try {
                await logoutRequest();
            } catch {
                // Server-side logout could not be completed.
            } finally {
                tokenStore.set(null);
                setCurrentUser(null);
            }

            throw error;
        }
    };

    const saveStaffProfile = async (profile: StaffProfileUpdate) => {
        const updated = await updateStaffProfile(profile);
        setCurrentUser((user) => (user?.id === updated.id ? updated : user));
        return updated;
    };

    const logout = async (): Promise<void> => {
        try {
            await logoutRequest();
        } finally {
            tokenStore.set(null);
            setCurrentUser(null);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                currentUser,
                isAuthenticated: currentUser !== null,
                isInitializing,
                login,
                saveStaffProfile,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used within AuthProvider");
    }

    return context;
}
