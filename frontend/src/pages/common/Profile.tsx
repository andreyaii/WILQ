import { type SubmitEvent, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import type { StudentDetails } from "../../api/studentGroup.ts";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import { useAuth } from "../../context/AuthContext.tsx";
import {
    type StudentProfile,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

type EditableStudentProfileField =
    | "groupName"
    | "program"
    | "section"
    | "email";

const EMPTY_STUDENT_DETAILS: StudentDetails = {
    studentNumber: "",
    firstName: "",
    lastName: "",
    email: "",
};

const memberCellClassName = (value: string) =>
    value.trim() ? undefined : "profile-member-empty-cell";

export default function Profile() {
    const navigate = useNavigate();
    const { currentUser, isInitializing, logout } = useAuth();
    const {
        profile,
        updateProfile,
        addGroupMember,
        removeGroupMember,
        resetPassword,
        isInitialLoading,
    } = useStudentData();
    const [draft, setDraft] = useState<StudentProfile>(profile);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [isAddingMember, setIsAddingMember] = useState(false);
    const [isSubmittingMember, setIsSubmittingMember] = useState(false);
    const [removingMemberId, setRemovingMemberId] = useState<string | null>(
        null,
    );
    const [membersExpanded, setMembersExpanded] = useState(false);
    const [memberDraft, setMemberDraft] = useState<StudentDetails>(
        EMPTY_STUDENT_DETAILS,
    );
    const [memberError, setMemberError] = useState("");

    // Password reset modal state
    const [isResetModalOpen, setIsResetModalOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmNewPassword, setConfirmNewPassword] = useState("");
    const [showPasswords, setShowPasswords] = useState(false);
    const [resetError, setResetError] = useState("");
    const [resetSuccess, setResetSuccess] = useState("");
    const [isResettingPassword, setIsResettingPassword] = useState(false);
    const [isProfileDirty, setIsProfileDirty] = useState(false);

    useEffect(() => {
        if (!isProfileDirty) {
            setDraft(profile);
        }
    }, [profile, isProfileDirty]);

    // Close modal on Escape key
    useEffect(() => {
        if (!isResetModalOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setIsResetModalOpen(false);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isResetModalOpen]);

    const update = (field: EditableStudentProfileField, value: string) => {
        setDraft((current) => ({ ...current, [field]: value }));
        setIsProfileDirty(true);
        setSaved(false);
        setError("");
    };

    const updateLeader = (field: keyof StudentDetails, value: string) => {
        setDraft((current) => ({
            ...current,
            leader: { ...current.leader, [field]: value },
        }));
        setIsProfileDirty(true);
        setSaved(false);
        setError("");
    };

    const removeMember = async (memberId: string) => {
        const member = profile.members.find((item) => item.id === memberId);
        if (!member) return;
        if (!window.confirm(`Remove ${member.fullName} from the group?`))
            return;

        setRemovingMemberId(memberId);
        try {
            await removeGroupMember(memberId);
            setMemberError("");
        } catch (reason) {
            setMemberError(
                reason instanceof Error
                    ? reason.message
                    : "The member could not be removed.",
            );
        } finally {
            setRemovingMemberId(null);
        }
    };

    const addMember = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const newMember: StudentDetails = {
            studentNumber: memberDraft.studentNumber.trim(),
            firstName: memberDraft.firstName.trim(),
            lastName: memberDraft.lastName.trim(),
            email: memberDraft.email.trim(),
        };
        const members = profile.members ?? [];

        if (members.length >= 4) {
            setMemberError(
                "The group can have up to five people, including the group leader.",
            );
            return;
        }
        if (
            !newMember.studentNumber ||
            !newMember.firstName ||
            !newMember.lastName ||
            !newMember.email
        ) {
            setMemberError("Complete all student details.");
            return;
        }
        if (
            profile.leader.studentNumber.toLowerCase() ===
                newMember.studentNumber.toLowerCase() ||
            members.some(
                (member) =>
                    member.studentNumber.toLowerCase() ===
                    newMember.studentNumber.toLowerCase(),
            )
        ) {
            setMemberError(
                "A group member with that student number already exists.",
            );
            return;
        }

        setIsSubmittingMember(true);
        try {
            await addGroupMember(newMember);
            setMemberDraft(EMPTY_STUDENT_DETAILS);
            setMemberError("");
            setIsAddingMember(false);
            setMembersExpanded(true);
            setSaved(false);
        } catch (reason) {
            setMemberError(
                reason instanceof Error
                    ? reason.message
                    : "The member could not be added.",
            );
        } finally {
            setIsSubmittingMember(false);
        }
    };

    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const groupName = draft.groupName.trim();
        const groupCode = draft.groupCode.trim();
        const program = draft.program.trim();
        const section = draft.section.trim();
        const leader = {
            studentNumber: draft.leader.studentNumber.trim(),
            firstName: draft.leader.firstName.trim(),
            lastName: draft.leader.lastName.trim(),
            email: draft.leader.email.trim(),
        };
        if (!groupName || !program || !section) {
            setError("Group name, program, and section are required.");
            return;
        }
        if (
            !leader.studentNumber ||
            !leader.firstName ||
            !leader.lastName ||
            !leader.email
        ) {
            setError("Complete all group leader details before saving.");
            return;
        }
        setIsSavingProfile(true);
        try {
            await updateProfile({
                ...draft,
                groupName,
                groupCode,
                program,
                section,
                leader,
                representative: `${leader.firstName} ${leader.lastName}`,
            });
            setSaved(true);
            setError("");
            setIsProfileDirty(false);
        } catch (reason) {
            setSaved(false);
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Profile changes could not be saved.",
            );
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handlePasswordReset = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        setResetError("");
        setResetSuccess("");

        if (newPassword !== confirmNewPassword) {
            setResetError(
                "New passwords do not match. Please verify both fields.",
            );
            return;
        }

        setIsResettingPassword(true);
        try {
            await resetPassword(currentPassword, newPassword);
        } catch (reason) {
            setResetError(
                reason instanceof Error
                    ? reason.message
                    : "Failed to update password.",
            );
            setIsResettingPassword(false);
            return;
        }

        setResetSuccess("Password updated. Signing you out...");
        let authNotice: { type: "success" | "error"; message: string } = {
            type: "success",
            message: "Password updated. Sign in again with your new password.",
        };
        try {
            await logout();
        } catch (reason) {
            console.error(
                "Could not complete server sign-out after the password changed.",
                reason,
            );
            authNotice = {
                type: "error",
                message:
                    "Password updated, but server sign-out could not be confirmed. Please sign in again.",
            };
        }
        setIsResettingPassword(false);
        navigate("/login", { replace: true, state: { authNotice } });
    };

    const openResetModal = () => {
        setResetError("");
        setResetSuccess("");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        setIsResetModalOpen(true);
    };

    if (isInitializing) return <PageSkeleton kind="student-profile" />;
    if (currentUser?.role !== "STUDENT_GROUP") {
        const profilePath =
            currentUser?.role === "NAS"
                ? "/nas/profile"
                : currentUser?.role === "INSTRUCTOR"
                  ? "/instructor/profile"
                  : "/login";
        return <Navigate to={profilePath} replace />;
    }
    if (isInitialLoading) return <PageSkeleton kind="student-profile" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Group information</span>
                    <h1>Student Profile</h1>
                    <p>Manage your profile details and consultation group.</p>
                </div>
            </div>

            <div className="profile-layout">
                <section className="panel profile-card">
                    <section
                        className="profile-account-section"
                        aria-labelledby="profile-account-title"
                    >
                        <div className="profile-section-heading">
                            <div className="profile-section-icon">
                                <Icon name="user" size={18} />
                            </div>
                            <div>
                                <h2 id="profile-account-title">
                                    Group account information
                                </h2>
                                <p>
                                    Keep your group and leader details up to
                                    date.
                                </p>
                            </div>
                        </div>
                        <form onSubmit={submit}>
                            <div className="profile-fields">
                                <label htmlFor="profile-group">
                                    Group name *
                                    <div>
                                        <Icon name="users" size={16} />
                                        <input
                                            id="profile-group"
                                            value={draft.groupName}
                                            onChange={(event) =>
                                                update(
                                                    "groupName",
                                                    event.target.value,
                                                )
                                            }
                                            required
                                            maxLength={80}
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-group-code">
                                    Group code
                                    <div
                                        className="readonly-field"
                                        title="Group code cannot be edited"
                                    >
                                        <Icon name="hash" size={16} />
                                        <input
                                            id="profile-group-code"
                                            value={draft.groupCode}
                                            readOnly
                                            tabIndex={-1}
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-program">
                                    Program *
                                    <div>
                                        <Icon name="grid" size={16} />
                                        <input
                                            id="profile-program"
                                            value={draft.program}
                                            onChange={(event) =>
                                                update(
                                                    "program",
                                                    event.target.value,
                                                )
                                            }
                                            required
                                            maxLength={40}
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-section">
                                    Section *
                                    <div>
                                        <Icon name="hash" size={16} />
                                        <input
                                            id="profile-section"
                                            value={draft.section}
                                            onChange={(event) =>
                                                update(
                                                    "section",
                                                    event.target.value,
                                                )
                                            }
                                            required
                                            maxLength={30}
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-leader-student-number">
                                    Leader student number *
                                    <div
                                        className={
                                            profile.leader.studentNumber
                                                ? "readonly-field"
                                                : undefined
                                        }
                                        title={
                                            profile.leader.studentNumber
                                                ? "Student number cannot be changed after it is saved"
                                                : undefined
                                        }
                                    >
                                        <Icon name="hash" size={16} />
                                        <input
                                            id="profile-leader-student-number"
                                            value={draft.leader.studentNumber}
                                            onChange={(event) =>
                                                updateLeader(
                                                    "studentNumber",
                                                    event.target.value,
                                                )
                                            }
                                            maxLength={50}
                                            required
                                            readOnly={Boolean(
                                                profile.leader.studentNumber,
                                            )}
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-leader-first-name">
                                    Leader first name *
                                    <div>
                                        <Icon name="user" size={16} />
                                        <input
                                            id="profile-leader-first-name"
                                            value={draft.leader.firstName}
                                            onChange={(event) =>
                                                updateLeader(
                                                    "firstName",
                                                    event.target.value,
                                                )
                                            }
                                            maxLength={100}
                                            required
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-leader-last-name">
                                    Leader last name *
                                    <div>
                                        <Icon name="user" size={16} />
                                        <input
                                            id="profile-leader-last-name"
                                            value={draft.leader.lastName}
                                            onChange={(event) =>
                                                updateLeader(
                                                    "lastName",
                                                    event.target.value,
                                                )
                                            }
                                            maxLength={100}
                                            required
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-leader-email">
                                    Leader email *
                                    <div>
                                        <Icon name="mail" size={16} />
                                        <input
                                            id="profile-leader-email"
                                            type="email"
                                            value={draft.leader.email}
                                            onChange={(event) =>
                                                updateLeader(
                                                    "email",
                                                    event.target.value,
                                                )
                                            }
                                            maxLength={255}
                                            required
                                            placeholder="name@example.com"
                                        />
                                    </div>
                                </label>
                                <label htmlFor="profile-email">
                                    Contact email
                                    <div>
                                        <Icon name="mail" size={16} />
                                        <input
                                            id="profile-email"
                                            type="email"
                                            value={draft.email}
                                            onChange={(event) =>
                                                update(
                                                    "email",
                                                    event.target.value,
                                                )
                                            }
                                            maxLength={160}
                                            placeholder="name@example.com"
                                        />
                                    </div>
                                </label>
                            </div>
                            {error && (
                                <div
                                    className="form-error profile-message"
                                    role="alert"
                                >
                                    <Icon name="info" size={16} />
                                    {error}
                                </div>
                            )}
                            {saved && (
                                <div
                                    className="form-success profile-message"
                                    role="status"
                                >
                                    <Icon name="check" size={16} />
                                    Changes saved.
                                </div>
                            )}
                            <div className="profile-footer">
                                <p>
                                    <Icon name="shield" size={15} />
                                    Student details are self-reported and are
                                    not verified against an official student
                                    list.
                                </p>
                                <button
                                    className="primary-button"
                                    type="submit"
                                    disabled={isSavingProfile}
                                >
                                    <Icon name="check" size={16} />
                                    {isSavingProfile
                                        ? "Saving..."
                                        : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </section>
                    <section
                        className="profile-members"
                        aria-labelledby="profile-members-title"
                    >
                        <div className="profile-members-header">
                            <div>
                                <h3 id="profile-members-title">
                                    Group members
                                </h3>
                                <p>
                                    Group size: {1 + profile.members.length} / 5
                                    (including the group leader)
                                </p>
                            </div>
                            <div className="profile-members-actions">
                                <button
                                    className={`profile-members-toggle${membersExpanded ? " is-expanded" : ""}`}
                                    type="button"
                                    aria-expanded={membersExpanded}
                                    aria-controls="profile-members-list"
                                    onClick={() =>
                                        setMembersExpanded(
                                            (expanded) => !expanded,
                                        )
                                    }
                                >
                                    {membersExpanded
                                        ? "Hide members"
                                        : "Show members"}
                                </button>
                                <button
                                    className="profile-add-member-button"
                                    type="button"
                                    onClick={() => {
                                        setMembersExpanded(true);
                                        setIsAddingMember(true);
                                        setMemberError("");
                                    }}
                                    disabled={profile.members.length >= 4}
                                    title={
                                        profile.members.length >= 4
                                            ? "The group has reached its five-person limit."
                                            : undefined
                                    }
                                >
                                    + Add Member
                                </button>
                            </div>
                        </div>
                        <div
                            className="profile-members-list"
                            id="profile-members-list"
                            hidden={!membersExpanded}
                        >
                            {isAddingMember && profile.members.length < 4 && (
                                <form
                                    className="profile-member-form"
                                    onSubmit={addMember}
                                >
                                    <label htmlFor="member-student-number">
                                        Student number *
                                        <input
                                            id="member-student-number"
                                            value={memberDraft.studentNumber}
                                            onChange={(event) =>
                                                setMemberDraft((current) => ({
                                                    ...current,
                                                    studentNumber:
                                                        event.target.value,
                                                }))
                                            }
                                            maxLength={50}
                                            autoComplete="off"
                                            required
                                        />
                                    </label>
                                    <label htmlFor="member-first-name">
                                        First name *
                                        <input
                                            id="member-first-name"
                                            value={memberDraft.firstName}
                                            onChange={(event) =>
                                                setMemberDraft((current) => ({
                                                    ...current,
                                                    firstName:
                                                        event.target.value,
                                                }))
                                            }
                                            maxLength={100}
                                            required
                                        />
                                    </label>
                                    <label htmlFor="member-last-name">
                                        Last name *
                                        <input
                                            id="member-last-name"
                                            value={memberDraft.lastName}
                                            onChange={(event) =>
                                                setMemberDraft((current) => ({
                                                    ...current,
                                                    lastName:
                                                        event.target.value,
                                                }))
                                            }
                                            maxLength={100}
                                            required
                                        />
                                    </label>
                                    <label htmlFor="member-email">
                                        Email *
                                        <input
                                            id="member-email"
                                            type="email"
                                            value={memberDraft.email}
                                            onChange={(event) =>
                                                setMemberDraft((current) => ({
                                                    ...current,
                                                    email: event.target.value,
                                                }))
                                            }
                                            maxLength={255}
                                            required
                                            placeholder="name@example.com"
                                        />
                                    </label>
                                    <p className="profile-member-help">
                                        Student details are self-reported and
                                        are not checked against an official
                                        student list.
                                    </p>
                                    {memberError && (
                                        <div
                                            className="form-error profile-member-error"
                                            role="alert"
                                        >
                                            <Icon name="info" size={16} />
                                            {memberError}
                                        </div>
                                    )}
                                    <div className="profile-member-form-actions">
                                        <button
                                            className="secondary-button"
                                            type="button"
                                            onClick={() => {
                                                setIsAddingMember(false);
                                                setMemberDraft(
                                                    EMPTY_STUDENT_DETAILS,
                                                );
                                                setMemberError("");
                                            }}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            className="primary-button"
                                            type="submit"
                                            disabled={isSubmittingMember}
                                        >
                                            {isSubmittingMember
                                                ? "Adding..."
                                                : "Add member"}
                                        </button>
                                    </div>
                                </form>
                            )}
                            <div className="profile-member-table-wrap">
                                <table className="profile-member-table">
                                    <thead>
                                        <tr>
                                            <th>Student number</th>
                                            <th>First name</th>
                                            <th>Last name</th>
                                            <th>Email</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr className="profile-leader-row">
                                            <td
                                                className={memberCellClassName(
                                                    profile.leader
                                                        .studentNumber,
                                                )}
                                            >
                                                {profile.leader.studentNumber}
                                            </td>
                                            <td
                                                className={memberCellClassName(
                                                    profile.leader.firstName,
                                                )}
                                            >
                                                {profile.leader.firstName}
                                            </td>
                                            <td
                                                className={memberCellClassName(
                                                    profile.leader.lastName,
                                                )}
                                            >
                                                {profile.leader.lastName}
                                            </td>
                                            <td
                                                className={memberCellClassName(
                                                    profile.leader.email,
                                                )}
                                            >
                                                {profile.leader.email}
                                            </td>
                                            <td>
                                                <span className="profile-leader-badge">
                                                    Leader
                                                </span>
                                            </td>
                                        </tr>
                                        {profile.members.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className="profile-members-empty"
                                                >
                                                    No additional members added
                                                    yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            profile.members.map((member) => (
                                                <tr key={member.id}>
                                                    <td
                                                        className={memberCellClassName(
                                                            member.studentNumber,
                                                        )}
                                                    >
                                                        {member.studentNumber}
                                                    </td>
                                                    <td
                                                        className={memberCellClassName(
                                                            member.firstName,
                                                        )}
                                                    >
                                                        {member.firstName}
                                                    </td>
                                                    <td
                                                        className={memberCellClassName(
                                                            member.lastName,
                                                        )}
                                                    >
                                                        {member.lastName}
                                                    </td>
                                                    <td
                                                        className={memberCellClassName(
                                                            member.email,
                                                        )}
                                                    >
                                                        {member.email}
                                                    </td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="profile-remove-member"
                                                            disabled={
                                                                !member.id ||
                                                                removingMemberId ===
                                                                    member.id
                                                            }
                                                            onClick={() => {
                                                                if (member.id) {
                                                                    void removeMember(
                                                                        member.id,
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            {removingMemberId ===
                                                            member.id
                                                                ? "Removing..."
                                                                : "Remove"}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </section>
                    <section
                        className="profile-danger-zone"
                        aria-labelledby="profile-danger-title"
                    >
                        <div className="profile-security-icon">
                            <Icon name="shield" size={18} />
                        </div>
                        <div>
                            <h3 id="profile-danger-title">Account security</h3>
                            <p>
                                Change the group account password. This action
                                requires your current password.
                            </p>
                        </div>
                        <button
                            type="button"
                            className="profile-reset-button"
                            onClick={openResetModal}
                        >
                            Reset Password
                        </button>
                    </section>
                </section>
            </div>

            {/* Centered password reset modal with blurred backdrop */}
            {isResetModalOpen && (
                <div
                    className="modal-backdrop"
                    onClick={() => setIsResetModalOpen(false)}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-reset-title"
                >
                    <div
                        className="password-reset-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div className="modal-title-wrap">
                                <div className="reset-modal-icon">
                                    <Icon name="lock" size={18} />
                                </div>
                                <div>
                                    <h2 id="modal-reset-title">
                                        Reset password
                                    </h2>
                                    <p>
                                        Change your group account login password
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="modal-close-button"
                                onClick={() => setIsResetModalOpen(false)}
                                aria-label="Close dialog"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>

                        <form
                            onSubmit={handlePasswordReset}
                            className="modal-body"
                        >
                            <p className="modal-description">
                                Enter your current password to authenticate,
                                then set a new password for your group account.
                            </p>

                            <div className="reset-field">
                                <label htmlFor="modal-curr-pass">
                                    Current password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id="modal-curr-pass"
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={currentPassword}
                                        onChange={(e) =>
                                            setCurrentPassword(e.target.value)
                                        }
                                        placeholder="Enter current password"
                                        required
                                        autoFocus
                                    />
                                </div>
                            </div>

                            <div className="reset-field">
                                <label htmlFor="modal-new-pass">
                                    New password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id="modal-new-pass"
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={newPassword}
                                        onChange={(e) =>
                                            setNewPassword(e.target.value)
                                        }
                                        placeholder="At least 8 characters"
                                        minLength={8}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="reset-field">
                                <label htmlFor="modal-confirm-pass">
                                    Confirm new password
                                </label>
                                <div className="reset-input">
                                    <Icon name="lock" size={16} />
                                    <input
                                        id="modal-confirm-pass"
                                        type={
                                            showPasswords ? "text" : "password"
                                        }
                                        value={confirmNewPassword}
                                        onChange={(e) =>
                                            setConfirmNewPassword(
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Repeat new password"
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
                                        setShowPasswords(!showPasswords)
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

                            {resetError && (
                                <div
                                    className="form-error reset-message"
                                    role="alert"
                                >
                                    <Icon name="info" size={15} />
                                    <span>{resetError}</span>
                                </div>
                            )}

                            {resetSuccess && (
                                <div
                                    className="form-success reset-message"
                                    role="status"
                                >
                                    <Icon name="check" size={15} />
                                    <span>{resetSuccess}</span>
                                </div>
                            )}

                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={() => setIsResetModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    className="primary-button reset-submit-btn"
                                    type="submit"
                                    disabled={isResettingPassword}
                                >
                                    <Icon name="lock" size={15} />
                                    {isResettingPassword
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
