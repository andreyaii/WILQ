import type {
    Booking,
    BookingStatus,
    ConsultationSession,
    StudentProfile,
} from "../../context/StudentDataContext";

export type DashboardStatus = BookingStatus | "In Progress" | "Paused";

export function dashboardState(
    initialLoading: boolean,
    refreshing: boolean,
    student: boolean,
    ownsWorkspace: boolean,
    loadError: string,
    groupCode: string,
    bookings: Booking[],
) {
    if (initialLoading) return "loading";
    if (!student) return "signed-out";
    if (
        !ownsWorkspace ||
        !groupCode ||
        bookings.some((booking) => booking.groupCode !== groupCode)
    ) {
        if (refreshing) return "loading";
        return loadError ? "failed" : "unverified";
    }
    return loadError ? "stale" : "ready";
}

export function isProfileIncomplete({
    groupName,
    program,
    section,
    leader,
}: StudentProfile) {
    return [
        groupName,
        program,
        section,
        leader.studentNumber,
        leader.firstName,
        leader.lastName,
        leader.email,
    ].some((value) => !value?.trim());
}

// Spring returns LocalDateTime in Manila time, without a UTC offset.
export function manilaTimestamp(value?: string) {
    if (!value) return Number.NaN;
    return Date.parse(
        /(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + "+08:00",
    );
}

export function bookingStatus(
    status: BookingStatus,
    reviewResult?: string,
): BookingStatus {
    // These reviews release the slot even when the context still says Pending.
    if (
        (status === "Pending" || status === "Approved") &&
        ["INVALID", "DUPLICATE", "FAKE"].includes(reviewResult ?? "")
    ) {
        return "Rejected";
    }
    return status;
}

export function queuePosition(order?: number) {
    return order !== undefined && Number.isSafeInteger(order) && order >= 0
        ? order + 1
        : undefined;
}

export function consultationState(
    status: DashboardStatus,
    carryForward: boolean | undefined,
    start: number,
    midnight: number,
    now: number,
) {
    if (status === "In Progress" || status === "Paused") return "current";
    if (status !== "Approved" && status !== "Pending") return "closed";
    if (carryForward) return "carried";
    if (!Number.isFinite(start)) return "unscheduled";
    if (start > now) return "upcoming";
    if (start >= midnight && status === "Approved") return "waiting";
    return "past";
}

export function summarizeBookings(
    bookings: Booking[],
    sessions: Record<string, ConsultationSession>,
    today: string,
    now: number,
) {
    const midnight = manilaTimestamp(today + "T00:00");
    const records = bookings
        .filter((booking) => !booking.deleted)
        .map((booking) => {
            const session = sessions[booking.reference];
            const status = bookingStatus(booking.status, booking.reviewResult);
            const active = status === "Approved" || status === "Pending";
            const displayStatus: DashboardStatus =
                active && session ? session.status : status;
            const start = manilaTimestamp(booking.expectedStartAt);
            const state = consultationState(
                displayStatus,
                booking.carryForward,
                start,
                midnight,
                now,
            );
            return { booking, status, displayStatus, session, state, start };
        });
    type RecordItem = (typeof records)[number];
    const byState: Partial<Record<RecordItem["state"], RecordItem>> = {};
    for (const item of records) {
        const { displayStatus, state } = item;
        if (state === "closed") continue;
        const previous = byState[state];
        if (
            !previous ||
            displayStatus === "In Progress" ||
            (state === "upcoming" && item.start < previous.start) ||
            (state === "past" && item.start > previous.start)
        ) {
            byState[state] = item;
        }
    }

    // The current API maps updatedAt to the expected start, not the last edit.
    const history = records
        .filter(({ state }) => state === "closed")
        .sort((a, b) => b.booking.createdAt.localeCompare(a.booking.createdAt))
        .slice(0, 3);
    const { current, waiting, upcoming, carried, unscheduled, past } = byState;
    return {
        history,
        hasAdditional:
            records.filter(({ state }) => state !== "closed").length > 1,
        featured:
            current ?? waiting ?? upcoming ?? carried ?? unscheduled ?? past,
        carried,
    };
}
