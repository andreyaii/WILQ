export type RoleName = "NAS" | "INSTRUCTOR" | "STUDENT_GROUP";

export type AccountResponse = {
    id: string;
    username: string;
    email: string | null;
    role: RoleName;
};
