export const projectTypes = [
    "Capstone",
    "Software Engineering",
    "Technopreneurship",
    "Others",
];
export type Field =
    | "groupName"
    | "projectType"
    | "username"
    | "password"
    | "confirmPassword";
export type Errors = Partial<Record<Field, string>>;

const byteError = "Some characters take up more space. Try a shorter password.";

export function validate(
    values: Record<Field, string>,
    registering: boolean,
): Errors {
    const errors: Errors = {};
    const { groupName, projectType, username, password, confirmPassword } =
        values;
    if (registering) {
        if (!groupName.trim())
            errors.groupName = "Please enter your group name.";
        else if (groupName.trim().length > 150)
            errors.groupName = "Use 150 characters or fewer.";
        if (!projectTypes.includes(projectType))
            errors.projectType = "Please select your project type.";
    }
    if (!username.trim()) errors.username = "Please enter a username.";
    else if (registering && username.trim().length > 100)
        errors.username = "Use 100 characters or fewer.";
    if (!password.trim())
        errors.password = registering
            ? "Enter a password with 8–64 characters."
            : "Please enter a password.";
    else if (registering) {
        if (password.length < 8)
            errors.password = "Password must contain at least 8 characters.";
        else if (password.length > 64)
            errors.password = "Password must not exceed 64 characters.";
        else if (new TextEncoder().encode(password).length > 72)
            errors.password = byteError;
    }
    if (registering) {
        if (!confirmPassword)
            errors.confirmPassword = "Please confirm your password.";
        else if (password !== confirmPassword)
            errors.confirmPassword = "Passwords do not match.";
    }
    return errors;
}

export function requestFailure(
    error: unknown,
    registering: boolean,
): { fields?: Errors; message?: string } {
    if (error instanceof Error && "status" in error) {
        const { status, message } = error;
        if (status === 0)
            return {
                message:
                    "Cannot reach WILQ. Check your connection and try again.",
            };
        if (!registering && (status === 401 || status === 409))
            return {
                message: "The login information you entered is incorrect.",
            };
        if (status === 409) {
            if (message === "Username is already taken")
                return {
                    fields: { username: "This username is already taken." },
                };
            return {
                message:
                    "These details conflict with an existing record. Check your information and try again.",
            };
        }
        if (status === 400) {
            if (message === "Password exceeds the allowed length")
                return { fields: { password: byteError } };
            const fields: Errors = {};
            const names = /^Invalid request: \[(.*)\]$/
                .exec(message)?.[1]
                .split(", ");
            if (names?.includes("username"))
                fields.username = "Please check your username.";
            if (names?.includes("password"))
                fields.password = "Please check your password.";
            if (registering && names?.includes("groupName"))
                fields.groupName = "Please check your group name.";
            if (registering && names?.includes("projectType"))
                fields.projectType = "Please select a valid project type.";
            if (Object.keys(fields).length) return { fields };
            return { message: "Please check your entries and try again." };
        }
    }
    return {
        message:
            "WILQ could not complete your request. Please try again shortly.",
    };
}
