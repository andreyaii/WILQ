import {
    type KeyboardEvent,
    type ReactNode,
    type SubmitEvent,
    useCallback,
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

type PendingNavigation =
    | { type: "click"; target: HTMLElement }
    | { type: "traverse"; key: string; url: string };

function useUnsavedChanges(dirty: boolean) {
    const navigate = useNavigate();
    const [pendingNavigation, setPendingNavigation] =
        useState<PendingNavigation | null>(null);
    const pendingRef = useRef<PendingNavigation | null>(null);
    const replayClickRef = useRef<HTMLElement | null>(null);
    const replayTraverseKeyRef = useRef<string | null>(null);
    const block = useCallback((pending: PendingNavigation) => {
        pendingRef.current = pending;
        setPendingNavigation(pending);
    }, []);
    const reset = useCallback(() => {
        pendingRef.current = null;
        setPendingNavigation(null);
    }, []);
    const proceed = useCallback(() => {
        const pending = pendingRef.current;
        reset();
        if (!pending) return;
        if (pending.type === "click") {
            if (!pending.target.isConnected) return;
            replayClickRef.current = pending.target;
            pending.target.click();
            return;
        }
        const navigation = window.navigation;
        if (navigation && pending.key) {
            replayTraverseKeyRef.current = pending.key;
            void navigation.traverseTo(pending.key);
            return;
        }
        const destination = new URL(pending.url);
        navigate(
            `${destination.pathname}${destination.search}${destination.hash}`,
            { replace: true },
        );
    }, [navigate, reset]);

    useEffect(() => {
        if (!dirty) return;
        const unload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        const onClick = (event: MouseEvent) => {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                !(event.target instanceof Element)
            )
                return;
            const target = event.target.closest(
                '.sidebar .nav-item:not([aria-current]), .sidebar [aria-label="Log out"], a[href]',
            );
            if (!(target instanceof HTMLElement)) return;
            if (replayClickRef.current === target) {
                replayClickRef.current = null;
                return;
            }
            if (pendingRef.current) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            if (target instanceof HTMLAnchorElement) {
                if (
                    target.hasAttribute("download") ||
                    (target.target && target.target !== "_self")
                )
                    return;
                const destination = new URL(target.href, window.location.href);
                const current = new URL(window.location.href);
                if (
                    destination.origin !== current.origin ||
                    (destination.pathname === current.pathname &&
                        destination.search === current.search &&
                        destination.hash === current.hash)
                )
                    return;
            }
            event.preventDefault();
            event.stopPropagation();
            block({ type: "click", target });
        };
        const onNavigate = (event: NavigateEvent) => {
            if (
                event.navigationType !== "traverse" ||
                !event.destination.sameDocument ||
                !event.cancelable
            ) {
                return;
            }
            if (replayTraverseKeyRef.current === event.destination.key) {
                replayTraverseKeyRef.current = null;
                return;
            }
            event.preventDefault();
            if (!pendingRef.current) {
                block({
                    type: "traverse",
                    key: event.destination.key,
                    url: event.destination.url,
                });
            }
        };
        window.addEventListener("beforeunload", unload);
        document.addEventListener("click", onClick, true);
        window.navigation?.addEventListener("navigate", onNavigate);
        return () => {
            window.removeEventListener("beforeunload", unload);
            document.removeEventListener("click", onClick, true);
            window.navigation?.removeEventListener("navigate", onNavigate);
        };
    }, [block, dirty]);

    useEffect(() => {
        if (!dirty && pendingRef.current) proceed();
    }, [dirty, proceed]);

    return { pendingNavigation, reset, proceed };
}

function ProfileDialog({
    title,
    children,
    busy,
    onCancel,
    initialFocus = "input",
    descriptionId,
    className,
    closeOnBackdrop = false,
    showCloseButton = false,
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
                        aria-label="Keep editing"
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
    email: "Enter institutional email",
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
                next[name] =
                    name === "email"
                        ? "Enter a valid institutional email address."
                        : "Enter a valid email address.";
            else if (extra[name]) next[name] = extra[name];
        }
        return report(form, next);
    }
    function clear(name: FieldKey) {
        setIssues((previous) => ({ ...previous, [name]: undefined }));
    }
    function reset() {
        setIssues({});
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
                email: "Another student uses this institutional email.",
            });
        if (reason.message === "Student already belongs to a group")
            return report(form, {
                studentNumber: "This student already belongs to a group.",
            });
        return false;
    }
    return { issues, validate, clear, reset, reportConflict };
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
                    placeholder={
                        props.readOnly
                            ? undefined
                            : (props.placeholder ?? prompts[name])
                    }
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
    const { resetPassword } = useStudentData();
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
            await resetPassword(values.current, values.password);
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
                <div className="gp-bar gp-save">
                    <div>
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
            {navigationGuard.pendingNavigation && (
                <ProfileDialog
                    title="Discard unsaved changes?"
                    busy={saving}
                    onCancel={navigationGuard.reset}
                    initialFocus="cancel"
                    descriptionId="gp-profile-unsaved-description"
                    className="gp-unsaved-dialog"
                    showCloseButton
                >
                    <p
                        id="gp-profile-unsaved-description"
                        className="gp-unsaved-description"
                    >
                        You have unsaved changes to your group profile. Leaving
                        this page will discard them.
                    </p>
                    <div className="gp-actions gp-unsaved-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            data-dialog-initial-focus
                            disabled={saving}
                            onClick={navigationGuard.reset}
                        >
                            Keep editing
                        </button>
                        <button
                            type="button"
                            className="primary-button gp-discard-button"
                            disabled={saving}
                            onClick={discardAndNavigate}
                        >
                            Discard changes
                        </button>
                    </div>
                </ProfileDialog>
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
