
import { type SubmitEvent, useState } from "react";
import { register } from "../../api/auth";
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

    const [mode, setMode] = useState<AuthMode>("login");

    const [groupName, setGroupName] = useState("");
    const [projectType, setProjectType] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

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
    };

    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isBusy) {
            return;
        }

        setError("");
        setSuccess("");

        if (isSignup && password !== confirmPassword) {
            setError("Passwords do not match.");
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
                    "Account created successfully! Please log in to continue.",
                );
            } else {
                const account = await login({
                    username: username.trim(),
                    password,
                });

                onLogin(account.role);
            }
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Something went wrong. Please try again.",
            );
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="landing-page">
            <main className="landing-main">
                <section
                    className="landing-auth"
                    aria-labelledby="login-heading"
                >
                    <img
                        className="landing-auth-logo"
                        src="/WILQ-Logo-Square.svg"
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
                            : "Welcome back. Enter your credentials to access your WILQ account."}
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

                                    <input
                                        id="landing-project-type"
                                        name="projectType"
                                        value={projectType}
                                        onChange={(event) =>
                                            setProjectType(event.target.value)
                                        }
                                        placeholder="e.g. Capstone"
                                        maxLength={100}
                                        disabled={isBusy}
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <label htmlFor="landing-username">
                            Username *
                        </label>

                        <div className="landing-input">
                            <span className="landing-field-icon">
                                <Icon name="user" size={18} />
                            </span>

                            <input
                                id="landing-username"
                                name="username"
                                autoComplete="username"
                                value={username}
                                onChange={(event) =>
                                    setUsername(event.target.value)
                                }
                                placeholder="Enter your username"
                                maxLength={isSignup ? 100 : undefined}
                                disabled={isBusy}
                                required
                            />
                        </div>

                        <label htmlFor="landing-password">
                            Password *
                        </label>

                        <div className="landing-input">
                            <span className="landing-field-icon">
                                <Icon name="lock" size={18} />
                            </span>

                            <input
                                id="landing-password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete={
                                    isSignup
                                        ? "new-password"
                                        : "current-password"
                                }
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                placeholder={
                                    isSignup
                                        ? "At least 8 characters"
                                        : "Enter your password"
                                }
                                minLength={isSignup ? 8 : undefined}
                                maxLength={isSignup ? 72 : undefined}
                                disabled={isBusy}
                                required
                            />

                            <button
                                type="button"
                                className="landing-password-toggle"
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                            >
                                <EyeIcon hidden={showPassword} />
                            </button>
                        </div>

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
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(event) =>
                                            setConfirmPassword(
                                                event.target.value,
                                            )
                                        }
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
                                        <EyeIcon
                                            hidden={showConfirmPassword}
                                        />
                                    </button>
                                </div>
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
                        <strong>Contact the WIL office.</strong>
                    </div>
                </section>
            </main>
        </div>
    );
}
