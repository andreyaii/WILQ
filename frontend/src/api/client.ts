const BASE_URL = (
    import.meta.env.VITE_API_BASE_URL?.trim() ||
    (import.meta.env.DEV ? "http://localhost:8080/api" : "/api")
).replace(/\/+$/, "");

const resolvedBaseUrl = new URL(BASE_URL, window.location.origin);
if (
    window.location.protocol === "https:" &&
    resolvedBaseUrl.protocol !== "https:"
) {
    throw new Error("VITE_API_BASE_URL must use HTTPS on secure pages.");
}

// Store the access token in memory.
let accessToken: string | null = null;

export const tokenStore = {
    get: () => accessToken,

    set: (token: string | null) => {
        accessToken = token;
    },
};

export class ApiError extends Error {
    status: number;
    code?: string;
    fieldErrors?: Record<string, unknown>;

    constructor(status: number, message: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

type RequestOptions = {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
    auth?: boolean;
    responseType?: "json" | "void";
};

type ApiOptions = Pick<RequestOptions, "auth">;

async function send(path: string, init: RequestInit): Promise<Response> {
    try {
        return await fetch(`${BASE_URL}${path}`, {
            ...init,
            credentials: "include",
        });
    } catch {
        // biome-ignore lint/style/useErrorCause: The cause is not needed here, as the error is always the same.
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
            return "Authentication failed or session expired.";

        case 403:
            return "You do not have permission to perform this action.";

        case 404:
            return "The requested resource was not found.";

        case 409:
            return "The request conflicts with an existing record.";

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
            const detail = record.message ?? record.detail;

            if (typeof detail === "string" && detail) {
                message = detail;
            }
            const error = new ApiError(response.status, message);
            if (typeof record.code === "string") error.code = record.code;
            if (record.fieldErrors && typeof record.fieldErrors === "object") {
                error.fieldErrors = record.fieldErrors as Record<
                    string,
                    unknown
                >;
            }
            return error;
        }
    } catch {
        // Use the fallback message for non-JSON responses.
    }

    return new ApiError(response.status, message);
}

// Prevent simultaneous refresh token requests.
let refreshInFlight: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
    refreshInFlight ??= send("/auth/refresh", {
        method: "POST",
    })
        .then(async (response) => {
            if (response.status === 204 || response.status === 401) {
                tokenStore.set(null);
                return null;
            }

            if (!response.ok) {
                throw await toApiError(response);
            }

            const data = (await response.json()) as {
                accessToken: string;
            };

            tokenStore.set(data.accessToken);

            return data.accessToken;
        })
        .finally(() => {
            refreshInFlight = null;
        });

    return refreshInFlight;
}

async function request<T>(
    endpoint: string,
    options: RequestOptions = {},
): Promise<T> {
    const { method = "GET", body, auth = true } = options;

    const headers: Record<string, string> = {};

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const token = auth ? tokenStore.get() : null;

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const config: RequestInit = {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    };

    let response = await send(endpoint, config);

    // Refresh an expired access token and retry once.
    if (response.status === 401 && token) {
        try {
            const currentToken = tokenStore.get();

            const freshToken =
                currentToken && currentToken !== token
                    ? currentToken
                    : await refreshAccessToken();

            if (freshToken) {
                response = await send(endpoint, {
                    ...config,
                    headers: {
                        ...headers,
                        Authorization: `Bearer ${freshToken}`,
                    },
                });
            }
        } catch {
            // Surface the original authentication error.
        }
    }

    if (!response.ok) {
        throw await toApiError(response);
    }

    if (response.status === 204 || options.responseType === "void") {
        return undefined as T;
    }

    return (await response.json()) as T;
}

export const api = {
    get: <T>(endpoint: string, options: ApiOptions = {}) =>
        request<T>(endpoint, {
            ...options,
            method: "GET",
        }),

    post: <T>(endpoint: string, body?: unknown, options: ApiOptions = {}) =>
        request<T>(endpoint, {
            ...options,
            method: "POST",
            body,
        }),

    put: <T>(endpoint: string, body: unknown, options: ApiOptions = {}) =>
        request<T>(endpoint, {
            ...options,
            method: "PUT",
            body,
        }),

    delete: <T>(
        endpoint: string,
        options: ApiOptions & Pick<RequestOptions, "responseType"> = {},
    ) =>
        request<T>(endpoint, {
            ...options,
            method: "DELETE",
        }),
};
