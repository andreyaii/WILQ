const BASE_URL = "http://localhost:8080/api";

// Access token lives in memory only (never localStorage).
// The refresh token is an HttpOnly cookie the browser manages for us.
let accessToken: string | null = null;

export const tokenStore = {
    get: () => accessToken,
    set: (token: string | null) => {
        accessToken = token;
    },
};

export class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

type RequestOptions = {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    /** Attach the access token. Default true; login/register pass false. */
    auth?: boolean;
};

async function send(path: string, init: RequestInit): Promise<Response> {
    try {
        return await fetch(`${BASE_URL}${path}`, {
            ...init,
            credentials: "include",
        });
    } catch {
        throw new ApiError(
            0,
            "Cannot reach the server. Check your connection and try again.",
        );
    }
}

function fallbackMessage(status: number): string {
    switch (status) {
        case 400:
            return "Invalid request. Please check your input.";
        case 401:
            return "Invalid username or password.";
        case 403:
            return "You do not have permission to perform this action.";
        case 409:
            return "That username is already taken.";
        default:
            return status >= 500
                ? "The server ran into a problem. Please try again shortly."
                : `Request failed (${status}).`;
    }
}

async function toApiError(response: Response): Promise<ApiError> {
    let message = fallbackMessage(response.status);
    try {
        const body: unknown = await response.json();
        if (body && typeof body === "object") {
            const record = body as Record<string, unknown>;
            const detail = record.message ?? record.detail; // Spring default / ProblemDetail
            if (typeof detail === "string" && detail) message = detail;
        }
    } catch {
        // Non-JSON body — keep the fallback.
    }
    return new ApiError(response.status, message);
}

// Single-flight: parallel 401s share one refresh call, so the backend's
// rotating refresh token is never consumed twice.
let refreshInFlight: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
    refreshInFlight ??= send("/auth/refresh", { method: "POST" })
        .then(async (response) => {
            if (!response.ok) throw await toApiError(response);
            const data = (await response.json()) as { accessToken: string };
            tokenStore.set(data.accessToken);
            return data.accessToken;
        })
        .finally(() => {
            refreshInFlight = null;
        });
    return refreshInFlight;
}

export async function api<T>(
    path: string,
    options: RequestOptions = {},
): Promise<T> {
    const { method = "GET", body, auth = true } = options;
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = auth ? tokenStore.get() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    const init: RequestInit = {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    };

    let response = await send(path, init);

    // Token expired mid-session: refresh once and retry.
    if (response.status === 401 && token) {
        try {
            const fresh = await refreshAccessToken();
            response = await send(path, {
                ...init,
                headers: { ...headers, Authorization: `Bearer ${fresh}` },
            });
        } catch {
            // Refresh failed — surface the original 401 below.
        }
    }

    if (!response.ok) throw await toApiError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
}

// ------------------------------

async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;

    const headers = {
        "Content-Type": "application/json",
        ...options.headers,
    };

    const config = {
        ...options,
        headers,
    };

    const response = await fetch(url, config);

    // If the response is not OK, throw a normalized error
    if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(
            errorBody.message ||
                `Request failed with status ${response.status}`,
        );
    }

    return response.json();
}

export const api = {
    get: (endpoint, options) =>
        request(endpoint, { method: "GET", ...options }),
    post: (endpoint, body, options) =>
        request(endpoint, {
            method: "POST",
            body: JSON.stringify(body),
            ...options,
        }),
    put: (endpoint, body, options) =>
        request(endpoint, {
            method: "PUT",
            body: JSON.stringify(body),
            ...options,
        }),
    delete: (endpoint, options) =>
        request(endpoint, { method: "DELETE", ...options }),
};
