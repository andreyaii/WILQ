import {
    type ReactNode,
    type SubmitEvent,
    useEffect,
    useRef,
    useState,
} from "react";
import { useNavigate } from "react-router";
import { changePassword } from "../../api/account";
import { ApiError } from "../../api/client";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";

export function ProfileDialog({
    title,
    children,
    busy,
    onCancel,
    initialFocus = "input",
    descriptionId,
    className,
    closeOnBackdrop = false,
    showCloseButton = false,
    closeLabel = "Keep editing",
}: {
    title: string;
    children: ReactNode;
    busy: boolean;
    onCancel: () => void;
    initialFocus?: "input" | "cancel";
    descriptionId?: string;
    className?: string;
    closeOnBackdrop?: boolean;
    showCloseButton?: boolean;
    closeLabel?: string;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const trigger = document.activeElement;
        dialog.showModal();
        if (initialFocus === "cancel")
            dialog
                .querySelector<HTMLButtonElement>("[data-dialog-initial-focus]")
                ?.focus();
        else dialog.querySelector<HTMLInputElement>("input")?.focus();
        return () => {
            dialog.close();
            if (trigger instanceof HTMLElement && trigger.isConnected)
                trigger.focus();
        };
    }, [initialFocus]);
    return (
        <dialog
            className={className ? "gp-dialog " + className : "gp-dialog"}
            ref={ref}
            aria-labelledby="gp-dialog-title"
            aria-describedby={descriptionId}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onCancel();
            }}
            onClick={(event) => {
                if (
                    !closeOnBackdrop ||
                    busy ||
                    event.target !== event.currentTarget
                )
                    return;
                const bounds = event.currentTarget.getBoundingClientRect();
                if (
                    event.clientX < bounds.left ||
                    event.clientX > bounds.right ||
                    event.clientY < bounds.top ||
                    event.clientY > bounds.bottom
                )
                    onCancel();
            }}
        >
            {showCloseButton ? (
                <div className="gp-dialog-heading">
                    <h2 id="gp-dialog-title">{title}</h2>
                    <button
                        type="button"
                        className="gp-dialog-close"
                        aria-label={closeLabel}
                        onClick={onCancel}
                        disabled={busy}
                    >
                        <Icon name="close" size={16} />
                    </button>
                </div>
            ) : (
                <h2 id="gp-dialog-title">{title}</h2>
            )}
            {children}
        </dialog>
    );
}

export function Feedback({
    message,
    error = false,
}: {
    message: string;
    error?: boolean;
}) {
    return (
        <div
            className={error ? "gp-error" : "gp-success"}
            role={error ? "alert" : "status"}
        >
            {message && (
                <>
                    <Icon name={error ? "info" : "check"} size={16} />
                    {message}
                </>
            )}
        </div>
    );
}
type PasswordField = "current" | "password" | "confirm";
type PasswordIssues = Partial<Record<PasswordField, string>>;
type PasswordValues = Record<PasswordField, string>;

function readPasswordValues(form: HTMLFormElement): PasswordValues {
    const data = new FormData(form);
    return {
        current: String(data.get("current") ?? ""),
        password: String(data.get("password") ?? ""),
        confirm: String(data.get("confirm") ?? ""),
    };
}

function validatePassword(values: PasswordValues): PasswordIssues {
    const issues: PasswordIssues = {};
    if (!values.current.trim())
        issues.current = "Please enter your current password.";
    if (!values.password.trim()) {
        issues.password = "Please enter a new password.";
    } else if (values.password.length < 8) {
        issues.password = "Password must be at least 8 characters long.";
    } else if (values.password.length > 64) {
        issues.password = "Password must be no more than 64 characters long.";
    } else if (values.current && values.password === values.current) {
        issues.password = "Choose a different new password.";
    }
    if (!values.confirm.trim())
        issues.confirm = "Please confirm your new password.";
    else if (values.password && values.password !== values.confirm)
        issues.confirm = "Passwords do not match.";
    return issues;
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
    const navigate = useNavigate();
    const { logout } = useAuth();

    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [changed, setChanged] = useState(false);
    const [issues, setIssues] = useState<PasswordIssues>({});
    const [submitted, setSubmitted] = useState(false);
    const busyRef = useRef(false);
    const inputRefs = useRef<Record<PasswordField, HTMLInputElement | null>>({
        current: null,
        password: null,
        confirm: null,
    });

    function focusFirstIssue(next: PasswordIssues) {
        const first = (["current", "password", "confirm"] as const).find(
            (field) => next[field],
        );
        if (first)
            requestAnimationFrame(() => inputRefs.current[first]?.focus());
    }

    function onPasswordInput(
        field: PasswordField,
        form: HTMLFormElement | null,
    ) {
        setError("");
        if (!submitted || !form) return;
        const next = validatePassword(readPasswordValues(form));
        if (
            field !== "current" &&
            issues.current === "Current password is incorrect."
        )
            next.current = issues.current;
        if (
            field !== "password" &&
            issues.password === "Choose a different new password."
        )
            next.password = issues.password;
        setIssues(next);
    }

    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busyRef.current) return;
        const form = event.currentTarget;
        const values = readPasswordValues(form);
        const nextIssues = validatePassword(values);
        setSubmitted(true);
        setIssues(nextIssues);
        setError("");
        if (Object.keys(nextIssues).length) {
            focusFirstIssue(nextIssues);
            return;
        }
        busyRef.current = true;
        setBusy(true);
        try {
            await changePassword(values.current, values.password);
        } catch (reason) {
            const serverMessage =
                reason instanceof ApiError ? reason.message : "";
            const backendIssues: PasswordIssues = {};
            if (serverMessage === "Current password is incorrect")
                backendIssues.current = "Current password is incorrect.";
            else if (serverMessage === "New password must be different")
                backendIssues.password = "Choose a different new password.";
            if (Object.keys(backendIssues).length) {
                setIssues(backendIssues);
                focusFirstIssue(backendIssues);
            } else {
                setError(
                    "The password could not be changed. Please try again.",
                );
            }
            busyRef.current = false;
            setBusy(false);
            return;
        }
        setChanged(true);
        let authNotice = {
            type: "success",
            message: "Password updated. Sign in again with your new password.",
        };
        try {
            await logout();
        } catch {
            authNotice = {
                type: "error",
                message:
                    "Password updated, but server sign-out could not be confirmed. Please sign in again.",
            };
        }
        navigate("/login", { replace: true, state: { authNotice } });
    };
    const type = visible ? "text" : "password";
    return (
        <ProfileDialog title="Change password" onCancel={onClose} busy={busy}>
            <form noValidate onSubmit={submit}>
                <fieldset disabled={busy}>
                    <label className="gp-password-field">
                        Current password
                        <input
                            ref={(input) => {
                                inputRefs.current.current = input;
                            }}
                            type={type}
                            name="current"
                            autoComplete="current-password"
                            required
                            aria-invalid={Boolean(issues.current)}
                            aria-describedby={
                                issues.current
                                    ? "gp-current-password-error"
                                    : undefined
                            }
                            onChange={(event) =>
                                onPasswordInput(
                                    "current",
                                    event.currentTarget.form,
                                )
                            }
                        />
                        {issues.current && (
                            <small
                                id="gp-current-password-error"
                                className="gp-error"
                                role="alert"
                            >
                                <Icon name="info" size={16} />
                                {issues.current}
                            </small>
                        )}
                    </label>
                    <label className="gp-password-field">
                        New password
                        <input
                            ref={(input) => {
                                inputRefs.current.password = input;
                            }}
                            type={type}
                            name="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            aria-invalid={Boolean(issues.password)}
                            aria-describedby={
                                issues.password
                                    ? "gp-new-password-error"
                                    : "gp-password-length"
                            }
                            onChange={(event) =>
                                onPasswordInput(
                                    "password",
                                    event.currentTarget.form,
                                )
                            }
                        />
                        {issues.password ? (
                            <small
                                id="gp-new-password-error"
                                className="gp-error"
                                role="alert"
                            >
                                <Icon name="info" size={16} />
                                {issues.password}
                            </small>
                        ) : (
                            <small id="gp-password-length">
                                Password must be at least 8 characters long.
                            </small>
                        )}
                    </label>
                    <label className="gp-password-field">
                        Confirm new password
                        <input
                            ref={(input) => {
                                inputRefs.current.confirm = input;
                            }}
                            type={type}
                            name="confirm"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            aria-invalid={Boolean(issues.confirm)}
                            aria-describedby={
                                issues.confirm
                                    ? "gp-confirm-password-error"
                                    : undefined
                            }
                            onChange={(event) =>
                                onPasswordInput(
                                    "confirm",
                                    event.currentTarget.form,
                                )
                            }
                        />
                        {issues.confirm && (
                            <small
                                id="gp-confirm-password-error"
                                className="gp-error"
                                role="alert"
                            >
                                <Icon name="info" size={16} />
                                {issues.confirm}
                            </small>
                        )}
                    </label>
                    <label className="gp-show">
                        <input
                            type="checkbox"
                            checked={visible}
                            onChange={(event) =>
                                setVisible(event.target.checked)
                            }
                        />
                        Show passwords
                    </label>
                    <Feedback error message={error} />
                    {changed && (
                        <p role="status">Password updated. Signing you out…</p>
                    )}
                    <div className="gp-actions">
                        <button
                            className="secondary-button"
                            type="button"
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button
                            className="primary-button gp-password-submit"
                            type="submit"
                        >
                            {busy ? "Changing…" : "Change password"}
                        </button>
                    </div>
                </fieldset>
            </form>
        </ProfileDialog>
    );
}

export function AccountSecurity({
    saving = false,
    dirty = false,
}: {
    saving?: boolean;
    dirty?: boolean;
}) {
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);
    return (
        <>
            <section
                className="panel gp-bar gp-security"
                aria-labelledby="gp-security"
            >
                <div>
                    <h2 id="gp-security">Account security</h2>
                    <p>Changing your password signs you out.</p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    disabled={saving}
                    onClick={() =>
                        dirty ? setConfirming(true) : setPasswordOpen(true)
                    }
                >
                    Change password
                </button>
            </section>
            {passwordOpen && (
                <PasswordDialog onClose={() => setPasswordOpen(false)} />
            )}
            {confirming && (
                <DiscardDialog
                    busy={saving}
                    onCancel={() => setConfirming(false)}
                    onDiscard={() => {
                        setConfirming(false);
                        setPasswordOpen(true);
                    }}
                >
                    Changing your password signs you out and discards unsaved
                    profile changes.
                </DiscardDialog>
            )}
        </>
    );
}

export function DiscardDialog({
    busy,
    onCancel,
    onDiscard,
    children,
}: {
    busy: boolean;
    onCancel: () => void;
    onDiscard: () => void;
    children: ReactNode;
}) {
    return (
        <ProfileDialog
            title="Discard unsaved changes?"
            busy={busy}
            onCancel={onCancel}
            initialFocus="cancel"
            descriptionId="gp-profile-unsaved-description"
            className="gp-unsaved-dialog"
            showCloseButton
        >
            <p
                id="gp-profile-unsaved-description"
                className="gp-unsaved-description"
            >
                {children}
            </p>
            <div className="gp-actions gp-unsaved-actions">
                <button
                    type="button"
                    className="secondary-button"
                    data-dialog-initial-focus
                    disabled={busy}
                    onClick={onCancel}
                >
                    Keep editing
                </button>
                <button
                    type="button"
                    className="primary-button gp-discard-button"
                    disabled={busy}
                    onClick={onDiscard}
                >
                    Discard changes
                </button>
            </div>
        </ProfileDialog>
    );
}
