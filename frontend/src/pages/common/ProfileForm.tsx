import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { Icon } from "../../components/Icon";
import { Feedback } from "./ProfileDialogs";

type PendingNavigation =
    | { type: "click"; target: HTMLElement }
    | { type: "traverse"; key: string; url: string };

export function useUnsavedChanges(dirty: boolean) {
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

export function useFeedback(durationMs = 4500) {
    const [message, setMessage] = useState("");
    useEffect(() => {
        if (!message) return;
        const timer = window.setTimeout(() => setMessage(""), durationMs);
        return () => window.clearTimeout(timer);
    }, [message, durationMs]);
    return [message, setMessage] as const;
}

const prompts = {
    username: "Enter username",
    office: "",
    role: "",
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
export type Issues = Partial<Record<FieldKey, string>>;

export function useValidation() {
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
    return { issues, report, validate, clear, reset, reportConflict };
}
export type Validation = ReturnType<typeof useValidation>;

export function ProfileField({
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

export function ProfileSave({
    error,
    saved,
    disabled,
    saving,
}: {
    error: string;
    saved: string;
    disabled: boolean;
    saving: boolean;
}) {
    return (
        <div className="gp-bar gp-save">
            <div>
                <Feedback error message={error} />
            </div>
            <Feedback message={saved} />
            <button
                type="submit"
                className="primary-button"
                disabled={disabled || saving}
            >
                {saving ? (
                    <>
                        <span className="gp-spinner" aria-hidden="true" />
                        Saving…
                    </>
                ) : (
                    "Save changes"
                )}
            </button>
        </div>
    );
}
