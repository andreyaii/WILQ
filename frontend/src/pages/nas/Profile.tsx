import { type SubmitEvent, useEffect, useState } from "react";
import { Icon } from "../../components/Icon.tsx";

type ProfileMode = "moderator" | "instructor";

function profileDefaults(mode: ProfileMode) {
    return mode === "instructor"
        ? {
              name: "WIL Instructor",
              email: "instructor@cit.edu",
              office: "WIL Office",
              role: "Consultation Facilitator",
          }
        : {
              name: "NAS Moderator",
              email: "nas.moderator@cit.edu",
              office: "WIL Office",
              role: "Non-Academic Scholar Moderator",
          };
}

export default function NasProfile({
    mode = "moderator",
}: {
    mode?: ProfileMode;
}) {
    const [saved, setSaved] = useState(false);
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [profile, setProfile] = useState(() => profileDefaults(mode));
    const isInstructor = mode === "instructor";
    const prefix = isInstructor ? "instructor" : "nas";
    useEffect(() => {
        setProfile(profileDefaults(mode));
        setSaved(false);
        setPasswordOpen(false);
        setDeleteOpen(false);
    }, [mode]);
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSaved(true);
    };
    const closeDangerModal = () => {
        setPasswordOpen(false);
        setDeleteOpen(false);
    };

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Account information</span>
                    <h1>Profile</h1>
                    <p>
                        {isInstructor
                            ? "Manage your instructor profile and workspace details."
                            : "Manage your NAS moderator profile and workspace details."}
                    </p>
                </div>
            </div>
            <div className="profile-layout">
                <section className="panel profile-card">
                    <div className="profile-hero">
                        <div className="avatar large">
                            {isInstructor ? "WI" : "NA"}
                        </div>
                        <div>
                            <h2>{profile.name}</h2>
                            <p>
                                {profile.office} · {profile.role}
                            </p>
                            <span>
                                <i />
                                {isInstructor
                                    ? "Instructor workspace"
                                    : "NAS Moderator workspace"}
                            </span>
                        </div>
                    </div>
                    <form onSubmit={submit}>
                        <div className="profile-fields">
                            <label htmlFor={`${prefix}-profile-name`}>
                                Full name
                                <div>
                                    <Icon name="user" size={16} />
                                    <input
                                        id={`${prefix}-profile-name`}
                                        value={profile.name}
                                        onChange={(event) => {
                                            setSaved(false);
                                            setProfile({
                                                ...profile,
                                                name: event.target.value,
                                            });
                                        }}
                                        required
                                    />
                                </div>
                            </label>
                            <label htmlFor={`${prefix}-profile-email`}>
                                Work email
                                <div>
                                    <Icon name="mail" size={16} />
                                    <input
                                        id={`${prefix}-profile-email`}
                                        type="email"
                                        value={profile.email}
                                        onChange={(event) => {
                                            setSaved(false);
                                            setProfile({
                                                ...profile,
                                                email: event.target.value,
                                            });
                                        }}
                                        required
                                    />
                                </div>
                            </label>
                            <label htmlFor={`${prefix}-profile-office`}>
                                Office
                                <div>
                                    <Icon name="grid" size={16} />
                                    <input
                                        id={`${prefix}-profile-office`}
                                        value={profile.office}
                                        onChange={(event) => {
                                            setSaved(false);
                                            setProfile({
                                                ...profile,
                                                office: event.target.value,
                                            });
                                        }}
                                    />
                                </div>
                            </label>
                            <label htmlFor={`${prefix}-profile-role`}>
                                Role
                                <div className="readonly-field">
                                    <Icon name="shield" size={16} />
                                    <input
                                        id={`${prefix}-profile-role`}
                                        value={profile.role}
                                        readOnly
                                        tabIndex={-1}
                                    />
                                </div>
                            </label>
                        </div>
                        {saved && (
                            <div
                                className="form-success profile-message"
                                role="status"
                            >
                                <Icon name="check" size={16} />
                                Profile changes saved for this preview.
                            </div>
                        )}
                        <div className="profile-footer">
                            <p>
                                <Icon name="shield" size={15} />
                                Profile changes are local to this preview.
                            </p>
                            <button className="primary-button" type="submit">
                                <Icon name="check" size={16} />
                                Save changes
                            </button>
                        </div>
                    </form>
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
                            <h3>Danger zone</h3>
                        </div>
                        <p className="danger-zone-desc">
                            {isInstructor
                                ? "Manage sign-in credentials or permanently remove this instructor account."
                                : "Manage sign-in credentials or permanently remove this moderator account."}
                        </p>
                        <div className="danger-zone-actions">
                            <button
                                type="button"
                                className="danger-zone-btn"
                                onClick={() => setPasswordOpen(true)}
                            >
                                Reset password
                            </button>
                            <button
                                type="button"
                                className="danger-zone-btn delete-account-btn"
                                onClick={() => setDeleteOpen(true)}
                            >
                                Delete account
                            </button>
                        </div>
                    </section>
                </aside>
            </div>
            {(passwordOpen || deleteOpen) && (
                <div
                    className="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    onClick={closeDangerModal}
                >
                    <div
                        className="password-reset-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="nas-review-topbar">
                            <h2>
                                {passwordOpen
                                    ? "Reset Password"
                                    : "Delete Account"}
                            </h2>
                            <button
                                type="button"
                                className="modal-close-button"
                                onClick={closeDangerModal}
                                aria-label="Close dialog"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                        <form
                            className="modal-body"
                            onSubmit={(event) => {
                                event.preventDefault();
                                closeDangerModal();
                            }}
                        >
                            <p className="modal-description">
                                {passwordOpen
                                    ? "Enter the current password and a new password for this moderator account."
                                    : "This action would permanently remove the moderator account. This preview does not change database records."}
                            </p>
                            {passwordOpen ? (
                                <>
                                    <div className="reset-field">
                                        <label
                                            htmlFor={`${prefix}-current-password`}
                                        >
                                            Current password
                                        </label>
                                        <div className="reset-input">
                                            <Icon name="lock" size={16} />
                                            <input
                                                id={`${prefix}-current-password`}
                                                type="password"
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
                                                type="password"
                                                minLength={6}
                                                required
                                            />
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="reset-field">
                                    <label htmlFor={`${prefix}-delete-password`}>
                                        Password confirmation
                                    </label>
                                    <div className="reset-input">
                                        <Icon name="lock" size={16} />
                                        <input
                                            id={`${prefix}-delete-password`}
                                            type="password"
                                            required
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={closeDangerModal}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={
                                        deleteOpen
                                            ? "danger-zone-btn"
                                            : "primary-button"
                                    }
                                >
                                    {passwordOpen
                                        ? "Update password"
                                        : "Confirm delete"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
}
