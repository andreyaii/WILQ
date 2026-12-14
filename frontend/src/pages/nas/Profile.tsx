import { type SubmitEvent, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import PageSkeleton from "../../components/PageSkeleton";
import { useAuth } from "../../context/AuthContext";
import { AccountSecurity, DiscardDialog } from "../common/ProfileDialogs";
import {
    ProfileField,
    ProfileSave,
    useFeedback,
    useUnsavedChanges,
    useValidation,
} from "../common/ProfileForm";

const staffOffice = "Wildcats Innovation Lab";
const roleLabels = { NAS: "NAS Moderator", INSTRUCTOR: "Instructor" };

export default function StaffProfile() {
    const { currentUser, saveStaffProfile } = useAuth();
    const [username, setUsername] = useState<string>();
    const [email, setEmail] = useState<string>();
    const [saving, setSaving] = useState(false);
    const pending = useRef(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useFeedback();
    const validation = useValidation();
    const nameValue = username ?? currentUser?.username ?? "";
    const emailValue = email ?? currentUser?.email ?? "";
    const profile = {
        username: nameValue.trim(),
        email: emailValue.trim() || null,
    };
    const dirty = Boolean(
        currentUser &&
            (profile.username !== currentUser.username ||
                profile.email !== (currentUser.email ?? null)),
    );
    const guard = useUnsavedChanges(dirty);
    if (!currentUser || currentUser.role === "STUDENT_GROUP")
        return <PageSkeleton kind="staff-profile" />;

    function clearFeedback() {
        setSaved("");
        setError("");
    }

    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        if (pending.current || !dirty || validation.validate(form)) return;
        pending.current = true;
        setSaving(true);
        clearFeedback();
        try {
            await saveStaffProfile(profile);
            setUsername(undefined);
            setEmail(undefined);
            setSaved("Changes saved.");
        } catch (reason) {
            if (reason instanceof ApiError) {
                if (
                    reason.status === 409 &&
                    reason.message === "Username is already taken"
                ) {
                    validation.report(form, {
                        username: "This username is already taken.",
                    });
                    return;
                }
                const { username, email } = reason.fieldErrors ?? {};
                if (
                    validation.report(form, {
                        ...(typeof username === "string" && { username }),
                        ...(typeof email === "string" && { email }),
                    })
                )
                    return;
            }
            setError("Profile changes could not be saved. Please try again.");
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    return (
        <main className="student-page group-profile">
            <header className="page-header">
                <div>
                    <h1>Profile</h1>
                    <p>Manage your account information and security.</p>
                </div>
            </header>
            <form
                className="panel gp-details"
                aria-busy={saving}
                noValidate
                onSubmit={submit}
                onChange={clearFeedback}
            >
                <section aria-labelledby="staff-account">
                    <h2 id="staff-account">Account information</h2>
                    <div className="gp-row staff-account-fields">
                        <ProfileField
                            name="username"
                            label="Username"
                            validation={validation}
                            autoComplete="username"
                            required
                            maxLength={100}
                            disabled={saving}
                            value={nameValue}
                            onChange={(event) =>
                                setUsername(event.target.value)
                            }
                        />
                        <ProfileField
                            name="email"
                            type="email"
                            label="Institutional email"
                            validation={validation}
                            autoComplete="email"
                            maxLength={255}
                            disabled={saving}
                            value={emailValue}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                        <ProfileField
                            name="office"
                            label="Office"
                            validation={validation}
                            readOnly
                            value={staffOffice}
                        />
                        <ProfileField
                            name="role"
                            label="Role"
                            validation={validation}
                            readOnly
                            value={roleLabels[currentUser.role]}
                        />
                    </div>
                </section>
                <ProfileSave
                    error={error}
                    saved={saved}
                    disabled={!dirty}
                    saving={saving}
                />
            </form>
            <AccountSecurity dirty={dirty} saving={saving} />
            {guard.pendingNavigation && (
                <DiscardDialog
                    busy={saving}
                    onCancel={guard.reset}
                    onDiscard={guard.proceed}
                >
                    You have unsaved changes to your profile. Leaving this page
                    will discard them.
                </DiscardDialog>
            )}
        </main>
    );
}
