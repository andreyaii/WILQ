import {
    type ReactNode,
    type SubmitEvent,
    useEffect,
    useId,
    useRef,
    useState,
} from "react";
import { Navigate, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import type { StudentDetails } from "../../api/studentGroup";
import { Icon } from "../../components/Icon";
import PageSkeleton from "../../components/PageSkeleton";
import { useAuth } from "../../context/AuthContext";
import {
    type StudentProfile,
    useStudentData,
} from "../../context/StudentDataContext";

const emptyStudent: StudentDetails = {
    studentNumber: "",
    firstName: "",
    lastName: "",
    email: "",
};
const memberLimit = 5;
const disclaimer =
    "Student information is self-reported and not verified against official school records.";

function cleanStudent(student: StudentDetails): StudentDetails {
    return {
        firstName: student.firstName.trim(),
        lastName: student.lastName.trim(),
        studentNumber: student.studentNumber.trim(),
        email: student.email.trim(),
    };
}

function fullName(student: StudentDetails) {
    return [student.firstName, student.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
}

function incomplete(student: StudentDetails) {
    return Object.values(cleanStudent(student)).some((value) => !value);
}

function useUnsavedChanges(dirty: boolean) {
    useEffect(() => {
        if (!dirty) return;
        const confirmLeave = () =>
            window.confirm(
                "Leave Group profile and discard your unsaved changes?",
            );
        const unload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        // The workspace uses BrowserRouter with button-based sidebar navigation.
        const onClick = (event: MouseEvent) => {
            if (!(event.target instanceof Element)) return;
            const link = event.target.closest(
                '.sidebar .nav-item:not([aria-current]), .sidebar [aria-label="Log out"], a[href]',
            );
            if (link && !confirmLeave()) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        const onTraverse = (event: NavigateEvent) => {
            if (
                event.navigationType === "traverse" &&
                event.destination.sameDocument &&
                event.cancelable &&
                !confirmLeave()
            )
                event.preventDefault();
        };
        window.addEventListener("beforeunload", unload);
        document.addEventListener("click", onClick, true);
        window.navigation?.addEventListener("navigate", onTraverse);
        return () => {
            window.removeEventListener("beforeunload", unload);
            document.removeEventListener("click", onClick, true);
            window.navigation?.removeEventListener("navigate", onTraverse);
        };
    }, [dirty]);
}

function ProfileDialog({
    title,
    children,
    busy,
    onCancel,
}: {
    title: string;
    children: ReactNode;
    busy: boolean;
    onCancel: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const trigger = document.activeElement;
        dialog.showModal();
        dialog.querySelector("input")?.focus();
        return () => {
            dialog.close();
            if (trigger instanceof HTMLElement && trigger.isConnected)
                trigger.focus();
        };
    }, []);
    return (
        <dialog
            className="gp-dialog"
            ref={ref}
            aria-labelledby="gp-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onCancel();
            }}
        >
            <h2 id="gp-dialog-title">{title}</h2>
            {children}
        </dialog>
    );
}

function Feedback({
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

function useFeedback() {
    const [message, setMessage] = useState("");
    useEffect(() => {
        if (!message) return;
        const timer = window.setTimeout(() => setMessage(""), 4500);
        return () => window.clearTimeout(timer);
    }, [message]);
    return [message, setMessage] as const;
}

const prompts = {
    groupName: "Enter group name",
    program: "Select your program",
    section: "Enter section",
    contact: "Enter group contact email",
    firstName: "Enter first name",
    lastName: "Enter last name",
    studentNumber: "Enter student number",
    email: "Enter email address",
};
type FieldKey = keyof typeof prompts;
type Issues = Partial<Record<FieldKey, string>>;

function useValidation() {
    const [issues, setIssues] = useState<Issues>({});
    function report(form: HTMLFormElement, next: Issues) {
        setIssues(next);
        const first = Object.keys(next)[0];
        if (first)
            requestAnimationFrame(() =>
                form
                    .querySelector<HTMLInputElement>('[name="' + first + '"]')
                    ?.focus(),
            );
        return Boolean(first);
    }
    function validate(form: HTMLFormElement, extra: Issues = {}) {
        const next: Issues = {};
        for (const input of form.querySelectorAll<
            HTMLInputElement | HTMLSelectElement
        >("input, select")) {
            const name = input.name as FieldKey;
            if (
                !Object.hasOwn(prompts, name) ||
                (input instanceof HTMLInputElement && input.readOnly)
            )
                continue;
            if (input.required && !input.value.trim())
                next[name] = prompts[name] + ".";
            else if (input.validity.typeMismatch)
                next[name] = "Enter a valid email address.";
            else if (extra[name]) next[name] = extra[name];
        }
        return report(form, next);
    }
    function clear(name: FieldKey) {
        setIssues((previous) => ({ ...previous, [name]: undefined }));
    }
    function reportConflict(form: HTMLFormElement, reason: unknown) {
        if (!(reason instanceof Error)) return false;
        if (
            reason instanceof ApiError &&
            reason.status === 409 &&
            reason.code === "LEADER_IDENTITY_CONFLICT"
        ) {
            const next: Issues = {};
            for (const key of ["studentNumber", "email"] as const) {
                const issue = reason.fieldErrors?.[key];
                if (typeof issue === "string" && issue) next[key] = issue;
            }
            return report(form, next);
        }
        if (reason.message === "Email already belongs to another student")
            return report(form, {
                email: "Another student uses this email address.",
            });
        if (reason.message === "Student already belongs to a group")
            return report(form, {
                studentNumber: "This student already belongs to a group.",
            });
        return false;
    }
    return { issues, validate, clear, reportConflict };
}
type Validation = ReturnType<typeof useValidation>;

function ProfileField({
    name,
    label,
    validation,
    ...props
}: {
    name: FieldKey;
    label: string;
    validation: Validation;
} & React.InputHTMLAttributes<HTMLInputElement>) {
    const error = validation.issues[name];
    const id = useId();
    return (
        <div className="gp-field">
            <label htmlFor={id}>{label}</label>
            <div className="gp-input">
                <input
                    {...props}
                    name={name}
                    id={id}
                    placeholder={props.readOnly ? undefined : prompts[name]}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                        error ? id + "-error" : props["aria-describedby"]
                    }
                    onChange={(event) => {
                        validation.clear(name);
                        props.onChange?.(event);
                    }}
                />
                {props.readOnly && <Icon name="lock" size={15} />}
            </div>
            {error && (
                <small id={id + "-error"} className="gp-error" role="alert">
                    <Icon name="info" size={16} />
                    {error}
                </small>
            )}
        </div>
    );
}

function StudentFields({
    student,
    onChange,
    locked = false,
    member = false,
    validation,
}: {
    student: StudentDetails;
    onChange: (next: StudentDetails) => void;
    locked?: boolean;
    member?: boolean;
    validation: Validation;
}) {
    function field(key: keyof StudentDetails, label: string, limit: number) {
        const readOnly = locked && key === "studentNumber";
        return (
            <>
                <ProfileField
                    label={label}
                    validation={validation}
                    name={key}
                    value={student[key]}
                    type={key === "email" ? "email" : "text"}
                    required
                    maxLength={limit}
                    readOnly={readOnly}
                    aria-describedby={readOnly ? "gp-locked" : undefined}
                    onChange={(event) =>
                        onChange({ ...student, [key]: event.target.value })
                    }
                />
                {readOnly && (
                    <small className="sr-only" id="gp-locked">
                        The saved student number cannot be changed.
                    </small>
                )}
            </>
        );
    }
    const number = field("studentNumber", "Student number", 50);
    return (
        <>
            {member && number}
            <div className="gp-row">
                {field("firstName", "First name", 100)}
                {field("lastName", "Last name", 100)}
            </div>
            {!member && number}
            {field(
                "email",
                member ? "Email address" : "Leader email address",
                255,
            )}
        </>
    );
}

function AddMember({
    onClose,
    onAdded,
    profileDirty,
}: {
    onClose: () => void;
    onAdded: () => void;
    profileDirty: boolean;
}) {
    const { profile, addGroupMember } = useStudentData();
    const [draft, setDraft] = useState(emptyStudent);
    const validation = useValidation();
    const dirty = Object.values(draft).some(Boolean);
    useUnsavedChanges(dirty && !profileDirty);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busy) return;
        const student = cleanStudent(draft);
        const form = event.currentTarget;
        const issues: Issues = {};
        if (profile.members.length >= memberLimit - 1)
            return setError("All four additional member places are taken.");
        const people = [profile.leader, ...profile.members];
        if (
            people.some(
                (person) =>
                    person.studentNumber.toUpperCase() ===
                    student.studentNumber.toUpperCase(),
            )
        )
            issues.studentNumber =
                "This student number is already in your group.";
        if (
            people.some(
                (person) =>
                    person.email.toLowerCase() === student.email.toLowerCase(),
            )
        )
            issues.email = "This email address is already in your group.";
        if (validation.validate(form, issues)) return;
        setBusy(true);
        setError("");
        try {
            await addGroupMember(student);
            onAdded();
        } catch (reason) {
            setBusy(false);
            if (validation.reportConflict(form, reason)) return;
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Could not add this member. Please try again.",
            );
        }
    };
    const cancel = () => {
        if (!dirty || window.confirm("Discard the new member’s details?"))
            onClose();
    };
    return (
        <ProfileDialog title="Add member" onCancel={cancel} busy={busy}>
            <form noValidate onSubmit={submit} aria-busy={busy}>
                <fieldset disabled={busy}>
                    <StudentFields
                        student={draft}
                        validation={validation}
                        member
                        onChange={(value) => {
                            setDraft(value);
                            setError("");
                        }}
                    />
                    <p>{disclaimer}</p>
                    <Feedback error message={error} />
                    <div className="gp-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={cancel}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="primary-button">
                            {busy ? "Adding…" : "Add member"}
                        </button>
                    </div>
                </fieldset>
            </form>
        </ProfileDialog>
    );
}

function GroupMembers({
    profile,
    disabled,
    profileDirty,
}: {
    profile: StudentProfile;
    disabled: boolean;
    profileDirty: boolean;
}) {
    const { removeGroupMember, loadError } = useStudentData();
    const [open, setOpen] = useState(false);
    const [removing, setRemoving] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useFeedback();
    const heading = useRef<HTMLHeadingElement>(null);
    const { leader, members } = profile;
    // A saved leader has a student number (the student table's primary key).
    const hasLeader = Boolean(leader.studentNumber);
    const roster = [
        ...(hasLeader
            ? [{ student: leader, isLeader: true, id: undefined }]
            : []),
        ...members.map((student) => ({
            student,
            isLeader: false,
            id: student.id,
        })),
    ];
    const count = roster.length;
    const full = members.length >= memberLimit - 1;
    const remove = async (id: string, name: string) => {
        if (removing || !window.confirm("Remove " + name + " from the group?"))
            return;
        setRemoving(id);
        setMessage("");
        setError("");
        try {
            await removeGroupMember(id);
            setMessage("Member removed.");
            heading.current?.focus();
        } catch (reason) {
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Could not remove the member. Please try again.",
            );
        } finally {
            setRemoving(null);
        }
    };
    return (
        <section
            className="panel gp-members"
            aria-labelledby="gp-members-title"
        >
            <div className="gp-bar">
                <div>
                    <h2 id="gp-members-title" ref={heading} tabIndex={-1}>
                        Group members
                    </h2>
                    <p>
                        {hasLeader
                            ? `${count} of ${memberLimit} members, including the leader.`
                            : `${count} of ${memberLimit} members. One place is reserved for the leader.`}
                    </p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    disabled={disabled || full || Boolean(removing)}
                    onClick={() => {
                        setMessage("");
                        setError("");
                        setOpen(true);
                    }}
                >
                    <span aria-hidden="true" className="gp-plus">
                        +
                    </span>{" "}
                    Add member
                </button>
            </div>
            {full && (
                <p>
                    {hasLeader
                        ? "Your group has reached the five-member limit."
                        : "All four additional member places are taken."}
                </p>
            )}
            {hasLeader && incomplete(leader) && (
                <p>Complete the missing group leader details above.</p>
            )}
            <Feedback error message={error} />
            <Feedback message={loadError ? "" : message} />
            {count === 0 ? (
                <div className="gp-empty">
                    <strong>No members yet</strong>
                    <p>Save your group leader's details to get started.</p>
                </div>
            ) : (
                <table aria-labelledby="gp-members-title">
                    <thead>
                        <tr>
                            <th scope="col">Student number</th>
                            <th scope="col">Name / Email</th>
                            <th scope="col">Role</th>
                            <th scope="col">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {roster.map(({ student: person, isLeader, id }) => {
                            const name =
                                fullName(person) || person.studentNumber;
                            return (
                                <tr key={person.studentNumber}>
                                    <td data-label="Student number">
                                        {person.studentNumber}
                                    </td>
                                    <td>
                                        <strong>
                                            {fullName(person) ||
                                                "Name incomplete"}
                                        </strong>
                                        <span>
                                            {person.email || "Email missing"}
                                        </span>
                                    </td>
                                    <td data-label="Role">
                                        {isLeader ? (
                                            <strong className="gp-leader">
                                                Leader
                                            </strong>
                                        ) : (
                                            "Member"
                                        )}
                                    </td>
                                    <td>
                                        {!isLeader && id && (
                                            <button
                                                type="button"
                                                className="gp-remove"
                                                disabled={
                                                    disabled ||
                                                    Boolean(removing)
                                                }
                                                aria-label={
                                                    "Remove " +
                                                    name +
                                                    " from group"
                                                }
                                                onClick={() =>
                                                    void remove(id, name)
                                                }
                                            >
                                                {removing === id
                                                    ? "Removing…"
                                                    : "Remove"}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
            {open && (
                <AddMember
                    profileDirty={profileDirty}
                    onClose={() => setOpen(false)}
                    onAdded={() => {
                        setOpen(false);
                        setMessage("Member added.");
                        heading.current?.focus();
                    }}
                />
            )}
        </section>
    );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
    const navigate = useNavigate();
    const { logout } = useAuth();
    const { resetPassword } = useStudentData();
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [changed, setChanged] = useState(false);
    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const current = String(data.get("current"));
        const password = String(data.get("password"));
        if (!current.trim() || !password.trim())
            return setError("Enter your current and new passwords.");
        if (password !== data.get("confirm"))
            return setError("The new passwords do not match.");
        if (current === password)
            return setError("Choose a different new password.");
        setBusy(true);
        setError("");
        try {
            await resetPassword(current, password);
        } catch (reason) {
            setError(
                reason instanceof Error
                    ? reason.message
                    : "The password could not be changed.",
            );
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
            <form onSubmit={submit}>
                <fieldset disabled={busy}>
                    <label>
                        Current password
                        <input
                            type={type}
                            name="current"
                            autoComplete="current-password"
                            required
                        />
                    </label>
                    <label>
                        New password
                        <input
                            type={type}
                            name="password"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={64}
                            required
                            aria-describedby="gp-password-length"
                        />
                        <small id="gp-password-length">
                            Use 8 to 64 characters.
                        </small>
                    </label>
                    <label>
                        Confirm new password
                        <input
                            type={type}
                            name="confirm"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={64}
                            required
                        />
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
                        <button className="primary-button" type="submit">
                            {busy ? "Changing…" : "Change password"}
                        </button>
                    </div>
                </fieldset>
            </form>
        </ProfileDialog>
    );
}

const programs = ["BSCS", "BSIT", "Not applicable"];
type GroupField = "groupName" | "program" | "section" | "email";
type ProfileEdits = Partial<Pick<StudentProfile, GroupField | "leader">>;

function ProfileLoadError({ stale = false }: { stale?: boolean }) {
    const { refresh, loadError, isLoading } = useStudentData();
    return (
        <div className="panel gp-bar">
            <p role="alert">
                {stale
                    ? "The displayed profile may be out of date. "
                    : "We couldn’t load your group profile. "}
                {loadError}
            </p>
            <button
                className="secondary-button"
                type="button"
                disabled={isLoading}
                onClick={() => void refresh().catch(() => undefined)}
            >
                Retry
            </button>
        </div>
    );
}

function ProfileEditor() {
    const { profile, updateProfile, isLoading, loadError } = useStudentData();
    const [edits, setEdits] = useState<ProfileEdits>({});
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useFeedback();
    const validation = useValidation();
    const [error, setError] = useState("");
    const [membershipConflict, setMembershipConflict] = useState(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const [passwordOpen, setPasswordOpen] = useState(false);
    const draft = { ...profile, ...edits };
    const leader = cleanStudent(draft.leader);
    const dirty =
        (["groupName", "program", "section", "email"] as const).some(
            (field) => draft[field].trim() !== profile[field].trim(),
        ) ||
        (Object.keys(leader) as (keyof StudentDetails)[]).some(
            (field) => leader[field] !== profile.leader[field].trim(),
        );
    useUnsavedChanges(dirty);
    const disabled = isLoading || Boolean(loadError) || saving;
    function edit(change: ProfileEdits) {
        if (change.leader) {
            setMembershipConflict(false);
            if (change.leader.studentNumber !== draft.leader.studentNumber)
                validation.clear("email");
        }
        setEdits((current) => ({ ...current, ...change }));
        setSaved("");
        setError("");
    }
    function field(key: GroupField, label: string, maxLength: number) {
        return (
            <ProfileField
                label={label}
                validation={validation}
                name={key === "email" ? "contact" : key}
                type={key === "email" ? "email" : "text"}
                required={key !== "email"}
                maxLength={maxLength}
                value={draft[key]}
                onChange={(event) => edit({ [key]: event.target.value })}
            />
        );
    }
    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!dirty || disabled) return;
        const form = event.currentTarget;
        if (
            validation.validate(
                form,
                fullName(leader).length > 100
                    ? {
                          lastName:
                              "Use at most 100 characters for the full name, including the space.",
                      }
                    : {},
            )
        )
            return;
        setMembershipConflict(false);
        setSaving(true);
        setError("");
        try {
            await updateProfile({
                ...edits,
                leader,
                representative: fullName(leader),
            });
            setEdits({});
            setSaved("Changes saved.");
        } catch (reason) {
            if (
                reason instanceof ApiError &&
                reason.status === 409 &&
                reason.code === "LEADER_ALREADY_IN_ANOTHER_GROUP"
            ) {
                setMembershipConflict(true);
                requestAnimationFrame(() => heading.current?.focus());
                return;
            }
            if (validation.reportConflict(form, reason)) return;
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Profile changes could not be saved.",
            );
        } finally {
            setSaving(false);
        }
    }
    return (
        <main className="student-page group-profile">
            <header className="page-header">
                <div>
                    <h1>Group profile</h1>
                    <p>
                        Manage your group information, members, and account
                        settings.
                    </p>
                </div>
            </header>
            {loadError && <ProfileLoadError stale />}
            <form
                className="panel gp-details"
                aria-busy={saving}
                noValidate
                onSubmit={submit}
            >
                <fieldset disabled={disabled}>
                    <section aria-labelledby="gp-group">
                        <h2 id="gp-group">Group information</h2>
                        <div className="gp-row gp-name">
                            {field("groupName", "Group name", 80)}
                            <label>
                                Group code
                                <span className="gp-input">
                                    <input value={profile.groupCode} readOnly />
                                    <Icon name="lock" size={15} />
                                </span>
                            </label>
                        </div>
                        <div className="gp-row gp-name">
                            <div className="gp-field">
                                <label htmlFor="gp-program">Program</label>
                                <div className="gp-input gp-program">
                                    <select
                                        required
                                        id="gp-program"
                                        name="program"
                                        value={draft.program}
                                        aria-invalid={Boolean(
                                            validation.issues.program,
                                        )}
                                        aria-describedby={
                                            validation.issues.program
                                                ? "gp-program-error"
                                                : undefined
                                        }
                                        onChange={(event) => {
                                            validation.clear("program");
                                            edit({
                                                program: event.target.value,
                                            });
                                        }}
                                    >
                                        <option value="" disabled>
                                            Select your program
                                        </option>
                                        {profile.program &&
                                            !programs.includes(
                                                profile.program,
                                            ) && (
                                                <option
                                                    disabled
                                                    value={profile.program}
                                                >
                                                    {profile.program}
                                                </option>
                                            )}
                                        {programs.map((program) => (
                                            <option
                                                key={program}
                                                value={program}
                                            >
                                                {program}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {validation.issues.program && (
                                    <small
                                        id="gp-program-error"
                                        className="gp-error"
                                        role="alert"
                                    >
                                        <Icon name="info" size={16} />
                                        {validation.issues.program}
                                    </small>
                                )}
                            </div>
                            {field("section", "Section", 30)}
                        </div>
                        {field("email", "Group contact email (optional)", 160)}
                    </section>
                    <section aria-labelledby="gp-leader">
                        <div className="gp-leader-heading">
                            <h2
                                ref={heading}
                                id="gp-leader"
                                tabIndex={-1}
                                aria-describedby={
                                    membershipConflict
                                        ? "gp-membership-error"
                                        : undefined
                                }
                            >
                                Group leader
                            </h2>
                            {membershipConflict && (
                                <span
                                    className="gp-error"
                                    role="alert"
                                    id="gp-membership-error"
                                >
                                    <Icon name="info" size={16} />
                                    Student already belongs to another group.
                                </span>
                            )}
                        </div>
                        <StudentFields
                            student={draft.leader}
                            validation={validation}
                            locked={Boolean(profile.leader.studentNumber)}
                            onChange={(value) => edit({ leader: value })}
                        />
                    </section>
                </fieldset>
                <div className="gp-bar gp-save">
                    <div>
                        <p>{disclaimer}</p>
                        <Feedback error message={error} />
                    </div>
                    <Feedback message={saved} />
                    <button
                        type="submit"
                        className="primary-button"
                        disabled={!dirty || disabled}
                    >
                        {saving ? (
                            <>
                                <span
                                    className="gp-spinner"
                                    aria-hidden="true"
                                />
                                Saving…
                            </>
                        ) : (
                            "Save changes"
                        )}
                    </button>
                </div>
            </form>
            <GroupMembers
                profile={profile}
                disabled={disabled}
                profileDirty={dirty}
            />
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
                    onClick={() => {
                        if (
                            !dirty ||
                            window.confirm(
                                "Changing your password signs you out and discards unsaved profile changes. Continue?",
                            )
                        )
                            setPasswordOpen(true);
                    }}
                >
                    Change password
                </button>
            </section>
            {passwordOpen && (
                <PasswordDialog onClose={() => setPasswordOpen(false)} />
            )}
        </main>
    );
}

export default function Profile() {
    const { currentUser, isInitializing } = useAuth();
    const { workspaceUserId, isInitialLoading, isLoading, profile } =
        useStudentData();
    if (isInitializing || isInitialLoading)
        return <PageSkeleton kind="student-profile" />;
    if (currentUser?.role !== "STUDENT_GROUP") {
        const profilePath =
            currentUser?.role === "NAS"
                ? "/nas/profile"
                : currentUser?.role === "INSTRUCTOR"
                  ? "/instructor/profile"
                  : "/login";
        return <Navigate to={profilePath} replace />;
    }
    if (workspaceUserId !== currentUser.id || !profile.groupCode) {
        if (isLoading) return <PageSkeleton kind="student-profile" />;
        return (
            <main className="student-page group-profile">
                <h1>Group profile</h1>
                <ProfileLoadError />
            </main>
        );
    }
    return <ProfileEditor key={currentUser.id} />;
}
