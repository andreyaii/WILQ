import {
    type KeyboardEvent,
    type SubmitEvent,
    useEffect,
    useId,
    useRef,
    useState,
} from "react";
import { Navigate } from "react-router";
import { ApiError } from "../../api/client";
import type { StudentDetails } from "../../api/studentGroup";
import { Icon } from "../../components/Icon";
import PageSkeleton from "../../components/PageSkeleton";
import { useAuth } from "../../context/AuthContext";
import {
    type StudentProfile,
    useStudentData,
} from "../../context/StudentDataContext";
import {
    AccountSecurity,
    DiscardDialog,
    Feedback,
    ProfileDialog,
} from "./ProfileDialogs";
import {
    type Issues,
    ProfileField,
    ProfileSave,
    useFeedback,
    useUnsavedChanges,
    useValidation,
    type Validation,
} from "./ProfileForm";
import {
    isGroupProfileComplete,
    PROFILE_COMPLETE_WARNING,
} from "./profileCompletion";

const emptyStudent: StudentDetails = {
    studentNumber: "",
    firstName: "",
    lastName: "",
    email: "",
};
const memberLimit = 5;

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
                    placeholder={
                        key === "email"
                            ? "Enter institutional email"
                            : undefined
                    }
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
            {field("email", "Institutional email", 255)}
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
    const navigationGuard = useUnsavedChanges(dirty && !profileDirty);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [discardConfirming, setDiscardConfirming] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const keepEditingRef = useRef<HTMLButtonElement>(null);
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
            issues.email = "This institutional email is already in your group.";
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
    useEffect(() => {
        if (discardConfirming)
            requestAnimationFrame(() => keepEditingRef.current?.focus());
    }, [discardConfirming]);
    useEffect(() => {
        if (navigationGuard.pendingNavigation) setDiscardConfirming(true);
    }, [navigationGuard.pendingNavigation]);
    const focusForm = () => {
        requestAnimationFrame(() => {
            const form = formRef.current;
            const target =
                form?.querySelector<HTMLInputElement>(
                    'input[aria-invalid="true"]',
                ) ??
                form?.querySelector<HTMLInputElement>(
                    'input:not([type="checkbox"])',
                );
            target?.focus();
        });
    };
    const requestClose = () => {
        if (busy) return;
        if (dirty) setDiscardConfirming(true);
        else onClose();
    };
    const dismiss = () => {
        if (discardConfirming) {
            navigationGuard.reset();
            setDiscardConfirming(false);
            focusForm();
        } else requestClose();
    };
    const discard = () => {
        const continueNavigation = navigationGuard.pendingNavigation !== null;
        setDraft(emptyStudent);
        setError("");
        validation.reset();
        setDiscardConfirming(false);
        if (continueNavigation) navigationGuard.proceed();
        else onClose();
    };
    return (
        <ProfileDialog
            title={discardConfirming ? "Discard changes?" : "Add member"}
            descriptionId={
                discardConfirming ? "gp-discard-member-description" : undefined
            }
            onCancel={dismiss}
            busy={busy}
            closeOnBackdrop
            className={discardConfirming ? "gp-discard-dialog" : undefined}
        >
            {discardConfirming ? (
                <div className="gp-discard-confirmation">
                    <p id="gp-discard-member-description">
                        The member details you've entered will not be saved.
                    </p>
                    <div className="gp-actions">
                        <button
                            ref={keepEditingRef}
                            type="button"
                            className="secondary-button"
                            onClick={dismiss}
                        >
                            Keep editing
                        </button>
                        <button
                            type="button"
                            className="primary-button gp-discard-button"
                            onClick={discard}
                        >
                            Discard
                        </button>
                    </div>
                </div>
            ) : (
                <form
                    ref={formRef}
                    noValidate
                    onSubmit={submit}
                    aria-busy={busy}
                >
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
                        <Feedback error message={error} />
                        <div className="gp-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={requestClose}
                            >
                                Cancel
                            </button>
                            <button type="submit" className="primary-button">
                                {busy ? "Adding…" : "Add member"}
                            </button>
                        </div>
                    </fieldset>
                </form>
            )}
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
    const { removeGroupMember } = useStudentData();
    const [open, setOpen] = useState(false);
    const [selectedMember, setSelectedMember] = useState<{
        id: string;
        name: string;
    } | null>(null);
    const [removing, setRemoving] = useState<string | null>(null);
    const removingRef = useRef(false);
    const [removeError, setRemoveError] = useState("");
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
    const complete = isGroupProfileComplete(profile);
    const remove = async () => {
        const member = selectedMember;
        if (!member || removingRef.current) return;
        removingRef.current = true;
        setRemoving(member.id);
        setRemoveError("");
        setMessage("");
        try {
            await removeGroupMember(member.id);
            setSelectedMember(null);
            setMessage("Member removed.");
            requestAnimationFrame(() => heading.current?.focus());
        } catch (reason) {
            setRemoveError(
                reason instanceof ApiError && reason.status === 403
                    ? "You do not have permission to remove this member."
                    : reason instanceof ApiError && reason.status === 404
                      ? "This membership could not be found. Refresh and try again."
                      : reason instanceof ApiError && reason.status === 409
                        ? "This member cannot be removed."
                        : "Could not remove the member. Please try again.",
            );
        } finally {
            removingRef.current = false;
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
                <div className="gp-add-member">
                    <Feedback message={message} />
                    {!complete && (
                        <p className="gp-profile-warning" role="status">
                            <Icon name="info" size={16} />
                            {PROFILE_COMPLETE_WARNING}
                        </p>
                    )}
                    <button
                        className="secondary-button"
                        type="button"
                        disabled={
                            disabled || full || !complete || Boolean(removing)
                        }
                        onClick={() => {
                            setMessage("");
                            setRemoveError("");
                            setOpen(true);
                        }}
                    >
                        <span aria-hidden="true" className="gp-plus">
                            +
                        </span>{" "}
                        Add member
                    </button>
                </div>
            </div>
            {full && (
                <p>
                    {hasLeader
                        ? "Your group has reached the five-member limit."
                        : "All four additional member places are taken."}
                </p>
            )}
            {count === 0 ? (
                <div className="gp-empty">
                    <strong>No members yet</strong>
                </div>
            ) : (
                <table aria-labelledby="gp-members-title">
                    <thead>
                        <tr>
                            <th scope="col">Student number</th>
                            <th scope="col">Name / Email</th>
                            <th scope="col">Role</th>
                            <th scope="col" className="gp-actions-column">
                                Actions
                            </th>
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
                                    <td className="gp-actions-cell">
                                        {isLeader || !id ? (
                                            <span
                                                className="gp-no-action"
                                                role="img"
                                                aria-label="No removal action available"
                                            >
                                                —
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                className="gp-remove"
                                                disabled={
                                                    disabled ||
                                                    Boolean(removing)
                                                }
                                                title="Remove member"
                                                aria-label="Remove member"
                                                onClick={() => {
                                                    setMessage("");
                                                    setRemoveError("");
                                                    setSelectedMember({
                                                        id,
                                                        name,
                                                    });
                                                }}
                                            >
                                                <Icon name="trash" size={17} />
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
            {selectedMember && (
                <ProfileDialog
                    title="Remove member?"
                    busy={Boolean(removing)}
                    onCancel={() => {
                        if (!removing) {
                            setSelectedMember(null);
                            setRemoveError("");
                        }
                    }}
                    initialFocus="cancel"
                    descriptionId="gp-remove-confirmation"
                    className="gp-remove-dialog"
                >
                    <p
                        id="gp-remove-confirmation"
                        className="gp-remove-description"
                    >
                        Are you sure you want to remove{" "}
                        <strong>{selectedMember.name}</strong> from your group?
                    </p>
                    <Feedback error message={removeError} />
                    <div className="gp-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            data-dialog-initial-focus
                            disabled={Boolean(removing)}
                            onClick={() => {
                                setSelectedMember(null);
                                setRemoveError("");
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="primary-button gp-remove-confirm-button"
                            disabled={Boolean(removing)}
                            onClick={() => void remove()}
                        >
                            {removing === selectedMember.id
                                ? "Removing…"
                                : "Remove member"}
                        </button>
                    </div>
                </ProfileDialog>
            )}
        </section>
    );
}

const programs = ["BSCS", "BSIT", "Not applicable"];

function sectionOptions(program: string): string[] {
    if (program === "BSCS") return ["F1", "F2", "F3"];
    if (program === "BSIT")
        return Array.from({ length: 10 }, (_, i) => `G${i + 1}`);
    return [];
}

function SectionSelector({
    program,
    value,
    issue,
    disabled,
    onChange,
}: {
    program: string;
    value: string;
    issue?: string;
    disabled: boolean;
    onChange: (value: string) => void;
}) {
    const id = useId();
    const menuId = `${id}-menu`;
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const options = sectionOptions(program);
    const applicable = Boolean(
        program && program !== "Not applicable" && options.length,
    );
    const label = !program
        ? "Select program first."
        : program === "Not applicable"
          ? "Not applicable"
          : value || "Select section";

    useEffect(() => {
        if (!open) return;
        const menu = document.getElementById(menuId);
        requestAnimationFrame(() =>
            menu?.querySelector<HTMLButtonElement>('[role="option"]')?.focus(),
        );
        const close = (event: PointerEvent) => {
            if (!(event.target instanceof Element)) return;
            if (!event.target.closest(`[data-section-menu="${id}"]`))
                setOpen(false);
        };
        document.addEventListener("pointerdown", close);
        return () => document.removeEventListener("pointerdown", close);
    }, [open, id, menuId]);

    function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (!applicable) return;
        if (
            event.key === "ArrowDown" ||
            event.key === "Enter" ||
            event.key === " "
        ) {
            event.preventDefault();
            setOpen(true);
        }
    }

    return (
        <div className="gp-field" data-section-menu={id}>
            <label id={`${id}-label`} htmlFor={`${id}-button`}>
                Section
            </label>
            <div className="gp-input gp-section">
                <button
                    ref={buttonRef}
                    id={`${id}-button`}
                    type="button"
                    role="combobox"
                    aria-labelledby={`${id}-label`}
                    aria-controls={menuId}
                    aria-expanded={open}
                    aria-haspopup="listbox"
                    aria-invalid={Boolean(issue)}
                    disabled={disabled || !applicable}
                    className="gp-section-button"
                    onClick={() => setOpen((current) => !current)}
                    onKeyDown={handleKeyDown}
                >
                    {label}
                </button>
                {open && (
                    <div
                        id={menuId}
                        role="listbox"
                        aria-label="Section"
                        className="gp-section-menu"
                        tabIndex={-1}
                        onKeyDown={(event) => {
                            if (event.key === "Escape") {
                                setOpen(false);
                                buttonRef.current?.focus();
                            }
                            if (
                                event.key === "ArrowDown" ||
                                event.key === "ArrowUp"
                            ) {
                                event.preventDefault();
                                const items = Array.from(
                                    event.currentTarget.querySelectorAll<HTMLButtonElement>(
                                        '[role="option"]',
                                    ),
                                );
                                const current = items.indexOf(
                                    document.activeElement as HTMLButtonElement,
                                );
                                const step = event.key === "ArrowDown" ? 1 : -1;
                                const next =
                                    (current + step + items.length) %
                                    items.length;
                                items[next]?.focus();
                            }
                        }}
                    >
                        {options.map((option) => (
                            <button
                                type="button"
                                role="option"
                                aria-selected={value === option}
                                key={option}
                                onClick={() => {
                                    onChange(option);
                                    setOpen(false);
                                    buttonRef.current?.focus();
                                }}
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {issue && (
                <small className="gp-error" role="alert">
                    <Icon name="info" size={16} />
                    {issue}
                </small>
            )}
        </div>
    );
}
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
    const draft = { ...profile, ...edits };
    const leader = cleanStudent(draft.leader);
    const dirty =
        (["groupName", "program", "section", "email"] as const).some(
            (field) => draft[field].trim() !== profile[field].trim(),
        ) ||
        (Object.keys(leader) as (keyof StudentDetails)[]).some(
            (field) => leader[field] !== profile.leader[field].trim(),
        );
    const navigationGuard = useUnsavedChanges(dirty);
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
        const extra: Issues = {};
        if (draft.program === "BSCS" || draft.program === "BSIT") {
            if (!draft.section) extra.section = "Enter section.";
            else if (!sectionOptions(draft.program).includes(draft.section))
                extra.section = "Select a valid section.";
        }
        if (
            validation.validate(
                form,
                fullName(leader).length > 100
                    ? {
                          lastName:
                              "Use at most 100 characters for the full name, including the space.",
                          ...extra,
                      }
                    : extra,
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
    const discardAndNavigate = () => {
        setEdits({});
        validation.reset();
        setError("");
        setMembershipConflict(false);
        setSaved("");
        navigationGuard.proceed();
    };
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
                                            const program = event.target.value;
                                            const compatible =
                                                program === "BSCS"
                                                    ? sectionOptions(
                                                          "BSCS",
                                                      ).includes(draft.section)
                                                    : program === "BSIT"
                                                      ? sectionOptions(
                                                            "BSIT",
                                                        ).includes(
                                                            draft.section,
                                                        )
                                                      : program ===
                                                        "Not applicable";
                                            edit({
                                                program,
                                                section:
                                                    program ===
                                                        "Not applicable" ||
                                                    !compatible
                                                        ? ""
                                                        : draft.section,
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
                            <SectionSelector
                                program={draft.program}
                                value={draft.section}
                                issue={validation.issues.section}
                                disabled={disabled}
                                onChange={(section) => {
                                    validation.clear("section");
                                    edit({ section });
                                }}
                            />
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
                <ProfileSave
                    error={error}
                    saved={saved}
                    disabled={!dirty || disabled}
                    saving={saving}
                />
            </form>
            <GroupMembers
                profile={profile}
                disabled={disabled}
                profileDirty={dirty}
            />
            <AccountSecurity saving={saving} dirty={dirty} />
            {navigationGuard.pendingNavigation && (
                <DiscardDialog
                    busy={saving}
                    onCancel={navigationGuard.reset}
                    onDiscard={discardAndNavigate}
                >
                    You have unsaved changes to your group profile. Leaving this
                    page will discard them.
                </DiscardDialog>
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
