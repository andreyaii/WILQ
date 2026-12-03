import { type SubmitEvent, useState } from "react";
import { useNavigate } from "react-router";
import { changePassword } from "../../api/account.ts";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import { useAuth } from "../../context/AuthContext.tsx";
import { useStudentData } from "../../context/StudentDataContext.tsx";

type ProfileMode = "moderator" | "instructor";

export default function NasProfile({
    mode = "moderator",
}: {
    mode?: ProfileMode;
}) {
    const navigate = useNavigate();
    const { currentUser, logout } = useAuth();
    const { isInitialLoading } = useStudentData();
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPasswords, setShowPasswords] = useState(false);
    const [passwordError, setPasswordError] = useState("");
    const [passwordSuccess, setPasswordSuccess] = useState("");
    const [isSavingPassword, setIsSavingPassword] = useState(false);
    const isInstructor = mode === "instructor";
    const prefix = isInstructor ? "instructor" : "nas";
    const roleLabel = isInstructor
        ? "Consultation Facilitator"
        : "Non-Academic Scholar Moderator";

    const closePasswordModal = () => {
        setPasswordOpen(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordError("");
        setShowPasswords(false);
    };

    const submitPassword = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        setPasswordError("");
        setPasswordSuccess("");
        if (newPassword !== confirmPassword) {
            setPasswordError("New passwords do not match.");
            return;
        }

        setIsSavingPassword(true);
        try {
            await changePassword(currentPassword, newPassword);
        } catch (error) {
            setPasswordError(
                error instanceof Error
                    ? error.message
                    : "The password could not be updated.",
            );
            setIsSavingPassword(false);
            return;
        }

        setPasswordSuccess("Password updated. Signing you out...");
        setIsSavingPassword(false);
        let authNotice: { type: "success" | "error"; message: string } = {
            type: "success",
            message: "Password updated. Sign in again with your new password.",
        };
        try {
            await logout();
        } catch (error) {
            console.error(
                "Could not complete server sign-out after the password changed.",
                error,
            );
            authNotice = {
                type: "error",
                message:
                    "Password updated, but server sign-out could not be confirmed. Please sign in again.",
            };
        }
        navigate("/login", { replace: true, state: { authNotice } });
    };

    if (isInitialLoading) return <PageSkeleton kind="staff-profile" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Account information</span>
                    <h1>Profile</h1>
                    <p>
                        View your account details and manage your sign-in
                        password.
                    </p>
                </div>
            </div>
            <div className="profile-layout nas-profile-layout">
                <section className="panel profile-card">
                    <div className="profile-hero">
                        <div className="avatar large">
                            {isInstructor ? "WI" : "NA"}
                        </div>
                        <div>
                            <h2>{currentUser?.username ?? "Staff account"}</h2>
                            <p>WIL Office · {roleLabel}</p>
                            <span>
                                <i />
                                {isInstructor
                                    ? "Instructor workspace"
                                    : "NAS Moderator workspace"}
                            </span>
                        </div>
                    </div>
                    <div className="profile-fields">
                        <label htmlFor={`${prefix}-profile-username`}>
                            Username
                            <div className="readonly-field">
                                <Icon name="user" size={16} />
                                <input
                                    id={`${prefix}-profile-username`}
                                    value={currentUser?.username ?? ""}
                                    readOnly
                                    tabIndex={-1}
                                />
                            </div>
                        </label>
                        <label htmlFor={`${prefix}-profile-email`}>
                            Work email
                            <div className="readonly-field">
                                <Icon name="mail" size={16} />
                                <input
                                    id={`${prefix}-profile-email`}
                                    value="Not provided"
                                    readOnly
                                    tabIndex={-1}
                                />
                            </div>
                        </label>
                        <label htmlFor={`${prefix}-profile-office`}>
                            Office
                            <div className="readonly-field">
                                <Icon name="grid" size={16} />
                                <input
                                    id={`${prefix}-profile-office`}
                                    value="WIL Office"
                                    readOnly
                                    tabIndex={-1}
                                />
                            </div>
                        </label>
                        <label htmlFor={`${prefix}-profile-role`}>
                            Role
                            <div className="readonly-field">
                                <Icon name="shield" size={16} />
                                <input
                                    id={`${prefix}-profile-role`}
                                    value={roleLabel}
                                    readOnly
                                    tabIndex={-1}
                                />
                            </div>
                        </label>
                    </div>
                    <div className="profile-footer">
                        <p>
                            <Icon name="shield" size={15} />
                            Staff account details are managed by the WILQ
                            administrator.
                        </p>
                    </div>
                </section>
                <aside>
                    <section className="panel security-card">
                        <div className="large-icon">
                            <Icon name="shield" size={21} />
                        </div>
                        <h2>
                            {isInstructor
                                ? "Instructor access"
                                : "Moderator access"}
                        </h2>
                        <p>
                            {isInstructor
                                ? "Manage consultation sessions and view submitted booking details."
                                : "Review bookings, validate entries, and maintain the consultation queue."}
                        </p>
                        <div>
                            <span>Workspace</span>
                            <strong>
                                {isInstructor
                                    ? "WIL Instructor"
                                    : "NAS Moderator"}
                            </strong>
                        </div>
                    </section>
                    <section className="panel danger-zone-card">
                        <div className="danger-zone-header">
                            <Icon name="info" size={16} />
                            <h3>Account security</h3>
                        </div>
                        <p className="danger-zone-desc">
                            Change your account password. Contact the WILQ
                            administrator for other account changes.
                        </p>
                        <div className="danger-zone-actions">
                            <button
                                type="button"
                                className="danger-zone-btn"
                                onClick={() => {
                                    setPasswordSuccess("");
                                    setPasswordError("");
                                    setPasswordOpen(true);
                                }}
                            >
                                Reset password
                            </button>
                        </div>
                    </section>
                </aside>
            </div>
            {passwordOpen && (
                <div
                    className="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={`${prefix}-password-title`}
                    onClick={closePasswordModal}
                >
                    <div
                        className="password-reset-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="nas-review-topbar">
                            <h2 id={`${prefix}-password-title`}>
                                Reset Password
                            </h2>
                            <button
                                type="button"
                                className="modal-close-button"
                                onClick={closePasswordModal}
                                aria-label="Close dialog"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                        <form className="modal-body" onSubmit={submitPassword}>
                            <p className="modal-description">
                                Enter your current password and choose a new
                                password with at least 8 characters.
                            </p>
                            <div className="reset-field">
                                <label htmlFor={`${prefix}-current-password`}>
                                    Current password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id={`${prefix}-current-password`}
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={currentPassword}
                                        onChange={(event) =>
                                            setCurrentPassword(
                                                event.target.value,
                                            )
                                        }
                                        required
                                    />
                                </div>
                            </div>
                            <div className="reset-field">
                                <label htmlFor={`${prefix}-new-password`}>
                                    New password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id={`${prefix}-new-password`}
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={newPassword}
                                        onChange={(event) =>
                                            setNewPassword(event.target.value)
                                        }
                                        minLength={8}
                                        maxLength={72}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="reset-field">
                                <label htmlFor={`${prefix}-confirm-password`}>
                                    Confirm new password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id={`${prefix}-confirm-password`}
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={confirmPassword}
                                        onChange={(event) =>
                                            setConfirmPassword(
                                                event.target.value,
                                            )
                                        }
                                        minLength={8}
                                        maxLength={72}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="reset-toggle-wrap">
                                <button
                                    type="button"
                                    className="text-button"
                                    aria-pressed={showPasswords}
                                    onClick={() =>
                                        setShowPasswords((shown) => !shown)
                                    }
                                >
                                    <Icon name="eye" size={14} />
                                    <span>
                                        {showPasswords
                                            ? "Hide passwords"
                                            : "Show passwords"}
                                    </span>
                                </button>
                            </div>
                            {passwordError && (
                                <div className="form-error" role="alert">
                                    {passwordError}
                                </div>
                            )}
                            {passwordSuccess && (
                                <div className="form-success" role="status">
                                    {passwordSuccess}
                                </div>
                            )}
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={closePasswordModal}
                                >
                                    Close
                                </button>
                                <button
                                    type="submit"
                                    className="primary-button"
                                    disabled={isSavingPassword}
                                >
                                    {isSavingPassword
                                        ? "Updating..."
                                        : "Update password"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
}
