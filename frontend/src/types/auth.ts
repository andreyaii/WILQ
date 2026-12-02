export type LoginRequest = {
    username: string;
    password: string;
};

export type RegisterRequest = {
    username: string;
    password: string;
    groupName: string;
    projectType: string;
    email?: string;
    program?: string;
    section?: string;
};

export type AuthResponse = {
    accessToken: string;
    refreshToken: string | null;
};
