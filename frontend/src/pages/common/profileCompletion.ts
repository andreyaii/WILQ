import type { StudentProfile } from "../../context/StudentDataContext";

export const PROFILE_COMPLETE_WARNING =
    "Complete your group and leader details first.";

export function isGroupProfileComplete(profile: StudentProfile): boolean {
    if (!profile.groupName?.trim()) return false;
    if (!profile.program?.trim()) return false;

    if (profile.program === "Not applicable") return hasCompleteLeader(profile);
    if (profile.program === "BSCS" || profile.program === "BSIT") {
        if (!profile.section?.trim()) return false;
    }

    return hasCompleteLeader(profile);
}

export function hasCompleteLeader(profile: StudentProfile): boolean {
    return [
        profile.leader.studentNumber,
        profile.leader.firstName,
        profile.leader.lastName,
        profile.leader.email,
    ].every((value) => Boolean(value?.trim()));
}

