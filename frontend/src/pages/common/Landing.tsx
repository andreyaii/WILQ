import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { register } from "../../api/auth";
import willogo from "../../assets/willogo.png";
import wilqlogo from "../../assets/wilqlogo.png";
import ContactOfficeCard from "../../components/ContactOfficeCard";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import type { LandingProps } from "../../types/landing";

import {
    type Errors,
    type Field,
    projectTypes,
    requestFailure,
    validate,
} from "./authValidation";

function EyeIcon({ hidden }: { hidden: boolean }) {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.5" />
            {hidden && <path d="m4 4 16 16" />}
        </svg>
    );
}

const empty = {
    groupName: "",
    projectType: "",
    username: "",
    password: "",
    confirmPassword: "",
};

export default function Landing({
    onLogin,
    registerPage = false,
}: LandingProps & { registerPage?: boolean }) {
    const { login, isInitializing } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [notice, setNotice] = useState(() => {
        const value = location.state?.authNotice;
        return !registerPage &&
            typeof value?.message === "string" &&
            ["success", "error"].includes(value.type)
            ? value
            : null;
    });
    useEffect(() => {
        if (location.state?.authNotice)
            void navigate(location.pathname, { replace: true, state: null });
    }, [location, navigate]);

    const [contact, setContact] = useState(false);
    const [values, setValues] = useState(empty);
    const [visible, setVisible] = useState({
        password: false,
        confirmPassword: false,
    });
    const [attempted, setAttempted] = useState(false);
    const [remote, setRemote] = useState<Errors>({});
    const [loading, setLoading] = useState(false);
    const busy = loading || isInitializing;
    const errors: Errors = attempted
        ? { ...remote, ...validate(values, registerPage) }
        : {};
    const form = useRef<HTMLFormElement>(null);
    const alert = useRef<HTMLDivElement>(null);

    function focusError() {
        requestAnimationFrame(() => {
            const invalid = form.current?.querySelector<HTMLElement>(
                '[aria-invalid="true"]',
            );
            (invalid ?? alert.current)?.focus();
        });
    }

    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        setNotice(null);
        setAttempted(true);
        const issues = attempted ? errors : validate(values, registerPage);
        if (Object.values(issues).some(Boolean)) {
            focusError();
            return;
        }
        const current = event.currentTarget;
        const credentials = {
            username: values.username.trim(),
            password: values.password,
        };
        setLoading(true);
        try {
            if (registerPage) {
                const account = await register({
                    ...credentials,
                    groupName: values.groupName.trim(),
                    projectType: values.projectType,
                });
                if (!current.isConnected) return;
                if (!account?.id || account.role !== "STUDENT_GROUP")
                    throw new Error();
                setValues(empty);
                void navigate("/login", {
                    replace: true,
                    state: {
                        authNotice: {
                            type: "success",
                            message:
                                "Account created successfully! You can now log in with your registered credentials.",
                        },
                    },
                });
            } else {
                const account = await login(credentials);
                if (current.isConnected) onLogin(account.role);
            }
        } catch (error) {
            if (!current.isConnected) return;
            const failure = requestFailure(error, registerPage);
            setRemote(failure.fields ?? {});
            if (failure.message)
                setNotice({ type: "error", message: failure.message });
            focusError();
        } finally {
            setLoading(false);
        }
    }

    function field(name: Field, label: string, placeholder: string) {
        const secret = name === "password" || name === "confirmPassword";
        const error = errors[name];
        const hint = registerPage && name === "password" && !error;
        const props = {
            id: name,
            name,
            required: true,
            disabled: busy,
            value: values[name],
            "aria-invalid": Boolean(error),
            "aria-describedby":
                [hint && "passwordHint", error && name + "Error"]
                    .filter(Boolean)
                    .join(" ") || undefined,
            onChange: (
                event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
            ) => {
                setValues({ ...values, [name]: event.target.value });
                setRemote({ ...remote, [name]: undefined });
                setNotice(null);
            },
        };
        return (
            <div className="auth-field">
                <label htmlFor={name}>{label}</label>
                <div
                    className={error ? "auth-control invalid" : "auth-control"}
                >
                    {!registerPage && (
                        <Icon name={secret ? "lock" : "user"} size={18} />
                    )}
                    {name === "projectType" ? (
                        <select {...props}>
                            <option disabled value="">
                                {placeholder}
                            </option>
                            {projectTypes.map((type) => (
                                <option key={type}>{type}</option>
                            ))}
                        </select>
                    ) : (
                        <input
                            {...props}
                            placeholder={placeholder}
                            type={
                                secret && !visible[name] ? "password" : "text"
                            }
                            autoComplete={
                                secret
                                    ? registerPage
                                        ? "new-password"
                                        : "current-password"
                                    : name === "username"
                                      ? "username"
                                      : "off"
                            }
                        />
                    )}
                    {secret && (
                        <button
                            type="button"
                            disabled={busy}
                            aria-label={
                                (visible[name] ? "Hide " : "Show ") +
                                (name === "password"
                                    ? "password"
                                    : "confirmation password")
                            }
                            onClick={() =>
                                setVisible({
                                    ...visible,
                                    [name]: !visible[name],
                                })
                            }
                        >
                            <EyeIcon hidden={visible[name]} />
                        </button>
                    )}
                </div>
                {error && (
                    <div
                        role="alert"
                        id={name + "Error"}
                        className="auth-error"
                    >
                        <Icon name="info" size={16} />
                        {error}
                    </div>
                )}
                {hint && (
                    <p id="passwordHint">
                        Password must be at least 8 characters long.
                    </p>
                )}
            </div>
        );
    }

    return (
        <div className={registerPage ? "registration-page" : "landing-page"}>
            {!registerPage && (
                <header>
                    <img src={willogo} alt="Wildcat Innovation Labs" />
                </header>
            )}
            <main
                className={
                    registerPage
                        ? "registration-column"
                        : "landing-auth auth-login"
                }
                aria-labelledby={contact ? "contact-heading" : "auth-heading"}
            >
                {contact ? (
                    <ContactOfficeCard onBack={() => setContact(false)} />
                ) : (
                    <>
                        {registerPage ? (
                            <>
                                <Link
                                    className="registration-back"
                                    to="/login"
                                    aria-label="Back to login"
                                >
                                    <Icon name="arrow" size={18} />
                                </Link>
                                <img
                                    className="registration-logo"
                                    src={wilqlogo}
                                    alt="WILQ"
                                />
                            </>
                        ) : (
                            <div className="auth-brand">
                                <img
                                    className="landing-auth-logo"
                                    src={wilqlogo}
                                    alt="WILQ"
                                />
                            </div>
                        )}
                        <h1 id="auth-heading">
                            {registerPage
                                ? "Create your student group account"
                                : "Log in to your account"}
                        </h1>
                        <p>
                            {registerPage
                                ? "Register your group to manage consultation bookings and queue updates."
                                : ""}
                        </p>
                        {notice && (
                            <div
                                ref={alert}
                                tabIndex={-1}
                                className="auth-notice"
                                role={
                                    notice.type === "success"
                                        ? "status"
                                        : "alert"
                                }
                            >
                                {notice.type === "success" ? (
                                    <Icon name="check" />
                                ) : registerPage ? (
                                    <Icon name="danger" />
                                ) : (
                                    <Icon name="info" size={16} />
                                )}
                                {notice.message}
                            </div>
                        )}
                        <form
                            ref={form}
                            noValidate
                            onSubmit={submit}
                            aria-busy={busy}
                        >
                            {registerPage && (
                                <fieldset aria-label="Group information">
                                    {field(
                                        "groupName",
                                        "Group name",
                                        "Enter your group name",
                                    )}
                                    {field(
                                        "projectType",
                                        "Project type",
                                        "Select a project type",
                                    )}
                                </fieldset>
                            )}
                            <fieldset
                                aria-label={
                                    registerPage
                                        ? "Account credentials"
                                        : undefined
                                }
                            >
                                {field(
                                    "username",
                                    "Username",
                                    registerPage
                                        ? "Choose a username"
                                        : "Enter your username",
                                )}
                                {field(
                                    "password",
                                    "Password",
                                    registerPage
                                        ? "Create a password"
                                        : "Enter your password",
                                )}
                                {registerPage &&
                                    field(
                                        "confirmPassword",
                                        "Confirm password",
                                        "Re-enter your password",
                                    )}
                            </fieldset>
                            {registerPage && (
                                <p className="registration-reminder">
                                    Only one account is needed per student
                                    group. Please coordinate with your group
                                    members before registering.
                                </p>
                            )}
                            <button
                                className="landing-submit"
                                disabled={busy}
                                type="submit"
                            >
                                {isInitializing
                                    ? "Checking session..."
                                    : loading
                                      ? registerPage
                                          ? "Creating account..."
                                          : "Logging in..."
                                      : registerPage
                                        ? "Submit"
                                        : "Log in"}
                            </button>
                        </form>
                        <div className="sr-only" role="status">
                            {busy &&
                                (isInitializing
                                    ? "Checking session"
                                    : registerPage
                                      ? "Creating account"
                                      : "Logging in")}
                        </div>
                        {!registerPage && (
                            <Link className="auth-create" to="/register">
                                Create an account
                            </Link>
                        )}
                        {!registerPage && (
                            <div className="auth-support">
                                Need help?{" "}
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                        setValues({
                                            ...empty,
                                            username: values.username,
                                        });
                                        setVisible({
                                            password: false,
                                            confirmPassword: false,
                                        });
                                        setAttempted(false);
                                        setRemote({});
                                        setNotice(null);
                                        setContact(true);
                                    }}
                                >
                                    Contact the WIL Office
                                </button>
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
