import { type SubmitEvent, useState } from "react";
import { useLocation } from "react-router";
import { register } from "../../api/auth";
import willogo from "../../assets/willogo.png";
import wilqlogo from "../../assets/wilqlogo.png";
import ContactOfficeCard from "../../components/ContactOfficeCard";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import type { LandingProps } from "../../types/landing";

type AuthMode = "login" | "signup";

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

export default function Landing({ onLogin }: LandingProps) {
    const { login, isInitializing } = useAuth();
    const location = useLocation();

    const initialAuthNotice = (() => {
        const state = location.state;
        if (
            typeof state !== "object" ||
            state === null ||
            !("authNotice" in state)
        ) {
            return null;
        }
        const notice = state.authNotice;
        if (
            typeof notice !== "object" ||
            notice === null ||
            !("type" in notice) ||
            !("message" in notice) ||
            (notice.type !== "success" && notice.type !== "error") ||
            typeof notice.message !== "string"
        ) {
            return null;
        }
        return { type: notice.type, message: notice.message };
    })();

    const [mode, setMode] = useState<AuthMode>("login");
    const [showContact, setShowContact] = useState(false);

    const [groupName, setGroupName] = useState("");
    const [projectType, setProjectType] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [passwordInvalid, setPasswordInvalid] = useState(false);
    const [shakePassword, setShakePassword] = useState(false);
    const [signupPasswordError, setSignupPasswordError] = useState("");
    const [confirmPasswordError, setConfirmPasswordError] = useState("");

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(
        initialAuthNotice?.type === "error" ? initialAuthNotice.message : "",
    );
    const [success, setSuccess] = useState(
        initialAuthNotice?.type === "success" ? initialAuthNotice.message : "",
    );

    const isSignup = mode === "signup";
    const isBusy = isLoading || isInitializing;

    const switchMode = (newMode: AuthMode) => {
        setMode(newMode);
        setError("");
        setSuccess("");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setPasswordInvalid(false);
        setShakePassword(false);
        setSignupPasswordError("");
        setConfirmPasswordError("");
    };

    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isBusy) {
            return;
        }

        setError("");
        setSuccess("");
        setPasswordInvalid(false);
        setShakePassword(false);
        setSignupPasswordError("");
        setConfirmPasswordError("");

        if (isSignup) {
            if (!groupName.trim() || !projectType || !username.trim()) {
                setError("Complete all required fields.");
                return;
            }
            if (password.length < 8) {
                setSignupPasswordError(
                    "Password must be at least 8 characters long.",
                );
                return;
            }
            if (
                password.length > 64 ||
                new TextEncoder().encode(password).length > 72
            ) {
                setSignupPasswordError(
                    "Password must be no more than 64 characters.",
                );
                return;
            }
            if (password !== confirmPassword) {
                setConfirmPasswordError("Passwords do not match.");
                return;
            }
        } else if (!username.trim() || !password) {
            setError("Enter your username and password.");
            return;
        }

        setIsLoading(true);

        try {
            if (isSignup) {
                await register({
                    groupName: groupName.trim(),
                    projectType: projectType.trim(),
                    username: username.trim(),
                    password,
                });

                switchMode("login");

                setGroupName("");
                setProjectType("");

                setSuccess(
                    "Account created successfully!",
                );
            } else {
                const account = await login({
                    username: username.trim(),
                    password,
                });

                onLogin(account.role);
            }
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Something went wrong. Please try again.";
            if (
                !isSignup &&
                message.trim().toLowerCase() === "invalid credentials"
            ) {
                setPasswordInvalid(true);
                window.requestAnimationFrame(() => setShakePassword(true));
            } else {
                setError(message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    if (showContact) {
        return (
            <div className="landing-page">
                <header className="landing-header">
                    <img
                        className="landing-logo"
                        src={willogo}
                        alt="WILOCAT Innovation Labs"
                    />
                </header>
                <main className="landing-main">
                    <section
                        className="landing-auth"
                        aria-labelledby="contact-heading"
                    >
                        <ContactOfficeCard
                            onBack={() => {
                                switchMode("login");
                                setShowContact(false);
                            }}
                        />
                    </section>
                </main>
            </div>
        );
    }

    return (
        <div className="landing-page">
            <header className="landing-header">
                <img
                    className="landing-logo"
                    src={willogo}
                    alt="WILOCAT Innovation Labs"
                />
            </header>
            <main className="landing-main">
                <section
                    className="landing-auth"
                    aria-labelledby="login-heading"
                >
                    <img
                        className="landing-auth-logo"
                        src={wilqlogo}
                        alt="WILQ"
                    />

                    <h1 id="login-heading">
                        {isSignup
                            ? "Create your account"
                            : "Log in to your account"}
                    </h1>

                    <p>
                        {isSignup
                            ? "Create your student group account to begin managing consultation bookings."
                            : "Enter your credentials to access your WILQ account."}
                    </p>

                    <div className="landing-context-bar">
                        <button
                            type="button"
                            className={isSignup ? "active" : ""}
                            onClick={() => switchMode("signup")}
                            aria-pressed={isSignup}
                            disabled={isBusy}
                        >
                            Sign up
                        </button>

                        <button
                            type="button"
                            className={!isSignup ? "active" : ""}
                            onClick={() => switchMode("login")}
                            aria-pressed={!isSignup}
                            disabled={isBusy}
                        >
                            Log in
                        </button>
                    </div>

                    {error && (
                        <div
                            className="landing-alert landing-alert-error"
                            role="alert"
                        >
                            <span>{error}</span>
                        </div>
                    )}

                    {success && (
                        <div
                            className="landing-alert landing-alert-success"
                            role="status"
                        >
                            <span>{success}</span>
                        </div>
                    )}

                    <form
                        onSubmit={submit}
                        aria-busy={isBusy}
                        noValidate={isSignup}
                    >
                        {isSignup && (
                            <>
                                <label htmlFor="landing-groupname">
                                    Group name *
                                </label>

                                <div className="landing-input">
                                    <span className="landing-field-icon">
                                        <Icon name="users" size={18} />
                                    </span>

                                    <input
                                        id="landing-groupname"
                                        name="groupName"
                                        value={groupName}
                                        onChange={(event) =>
                                            setGroupName(event.target.value)
                                        }
                                        placeholder="e.g. Group Alpha"
                                        maxLength={150}
                                        disabled={isBusy}
                                        required
                                    />
                                </div>

                                <label htmlFor="landing-project-type">
                                    Project type *
                                </label>

                                <div className="landing-input">
                                    <span className="landing-field-icon">
                                        <Icon name="file" size={18} />
                                    </span>

                                    <select
                                        id="landing-project-type"
                                        name="projectType"
                                        className={`flex-1 min-w-0 h-full border-0 bg-transparent px-2.25 text-[11px] leading-normal font-normal font-[inherit] outline-none cursor-pointer ${
                                            projectType
                                                ? "text-(--ink)"
                                                : "text-[#a29ba5]"
                                        }`}
                                        value={projectType}
                                        onChange={(event) =>
                                            setProjectType(event.target.value)
                                        }
                                        disabled={isBusy}
                                        required
                                    >
                                        <option value="" disabled>
                                            Select project type
                                        </option>
                                        <option
                                            value="Capstone"
                                            className="text-(--ink)"
                                        >
                                            Capstone
                                        </option>
                                        <option
                                            value="Software Engineering"
                                            className="text-(--ink)"
                                        >
                                            Software Engineering
                                        </option>
                                        <option
                                            value="Technopreneurship"
                                            className="text-(--ink)"
                                        >
                                            Technopreneurship
                                        </option>
                                        <option
                                            value="Others"
                                            className="text-(--ink)"
                                        >
                                            Others
                                        </option>
                                    </select>
                                </div>
                            </>
                        )}

                        <label htmlFor="landing-username">Username *</label>

                        <div className="landing-input">
                            <span className="landing-field-icon">
                                <Icon name="user" size={18} />
                            </span>

                            <input
                                id="landing-username"
                                name="username"
                                autoComplete="username"
                                value={username}
                                onChange={(event) => {
                                    setUsername(event.target.value);
                                    setPasswordInvalid(false);
                                    setShakePassword(false);
                                }}
                                placeholder="Enter your username"
                                maxLength={isSignup ? 100 : undefined}
                                disabled={isBusy}
                                required
                            />
                        </div>

                        <label htmlFor="landing-password">Password *</label>

                        <div
                            className={[
                                "landing-input",
                                passwordInvalid && "landing-input-invalid",
                                shakePassword && "landing-input-shake",
                            ]
                                .filter(Boolean)
                                .join(" ")}
                        >
                            <span className="landing-field-icon">
                                <Icon name="lock" size={18} />
                            </span>

                            <input
                                id="landing-password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                aria-invalid={
                                    passwordInvalid ||
                                    Boolean(signupPasswordError)
                                }
                                aria-describedby={
                                    passwordInvalid || signupPasswordError
                                        ? passwordInvalid
                                            ? "landing-password-error"
                                            : "landing-signup-password-error"
                                        : undefined
                                }
                                autoComplete={
                                    isSignup
                                        ? "new-password"
                                        : "current-password"
                                }
                                value={password}
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setPasswordInvalid(false);
                                    setShakePassword(false);
                                    setSignupPasswordError("");
                                }}
                                placeholder={
                                    isSignup
                                        ? "At least 8 characters"
                                        : "Enter your password"
                                }
                                minLength={isSignup ? 8 : undefined}
                                maxLength={isSignup ? 64 : undefined}
                                disabled={isBusy}
                                required
                            />

                            <button
                                type="button"
                                className="landing-password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                            >
                                <EyeIcon hidden={showPassword} />
                            </button>
                        </div>
                        {passwordInvalid && (
                            <span
                                id="landing-password-error"
                                className="landing-password-error-message"
                                role="alert"
                            >
                                Invalid credentials. Check your username and
                                password.
                            </span>
                        )}
                        {signupPasswordError && (
                            <span
                                id="landing-signup-password-error"
                                className="landing-inline-error"
                                role="alert"
                            >
                                {signupPasswordError}
                            </span>
                        )}

                        {isSignup && (
                            <>
                                <label htmlFor="landing-confirm-password">
                                    Confirm password *
                                </label>

                                <div className="landing-input">
                                    <span className="landing-field-icon">
                                        <Icon name="lock" size={18} />
                                    </span>

                                    <input
                                        id="landing-confirm-password"
                                        name="confirmPassword"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        aria-invalid={Boolean(
                                            confirmPasswordError,
                                        )}
                                        aria-describedby={
                                            confirmPasswordError
                                                ? "landing-confirm-password-error"
                                                : undefined
                                        }
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(event) => {
                                            setConfirmPassword(
                                                event.target.value,
                                            );
                                            setConfirmPasswordError("");
                                        }}
                                        placeholder="Confirm your password"
                                        disabled={isBusy}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="landing-password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                !showConfirmPassword,
                                            )
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirmation password"
                                                : "Show confirmation password"
                                        }
                                    >
                                        <EyeIcon hidden={showConfirmPassword} />
                                    </button>
                                </div>
                                {confirmPasswordError && (
                                    <span
                                        id="landing-confirm-password-error"
                                        className="landing-inline-error"
                                        role="alert"
                                    >
                                        {confirmPasswordError}
                                    </span>
                                )}
                            </>
                        )}

                        <button
                            className="landing-submit"
                            type="submit"
                            disabled={isBusy}
                        >
                            {isInitializing
                                ? "Checking session..."
                                : isLoading
                                  ? isSignup
                                      ? "Creating account..."
                                      : "Logging in..."
                                  : isSignup
                                    ? "Create account"
                                    : "Log in"}

                            <Icon name="arrow" size={18} />
                        </button>
                    </form>

                    <div className="landing-support">
                        <span>Need help accessing your account?</span>
                        <button
                            type="button"
                            onClick={() => setShowContact(true)}
                            disabled={isBusy}
                            className="cursor-pointer border-0 bg-transparent
                                       font-[inherit] font-semibold
                                       text-(--ink) hover:underline
                                       disabled:cursor-not-allowed"
                        >
                            Contact the WIL Office.
                        </button>
                    </div>
                </section>
            </main>
        </div>
    );
}
