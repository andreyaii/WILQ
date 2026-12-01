import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

const STORAGE_KEY = "wilq.studentgroup-workspace.v2";
const LEGACY_STORAGE_KEY = "wilq.studentgroup-workspace.v1";
const ACCOUNTS_STORAGE_KEY = "wilq.auth.accounts.v2";
const SESSION_STORAGE_KEY = "wilq.auth.session.v2";

export type BookingStatus =
    | "Pending"
    | "Approved"
    | "Completed"
    | "Cancelled"
    | "Rejected";

export type ConsultationSlot = {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    topic: string;
    instructor: string;
    location: string;
    capacity: number;
    isOpen?: boolean;
};

export type ConsultationSessionStatus =
    | "In Progress"
    | "Paused"
    | "Completed";

export type ConsultationSession = {
    status: ConsultationSessionStatus;
    actualStartAt: string;
    pausedAt?: string;
    totalPausedMs: number;
    actualEndAt?: string;
};

export type BookingSchedule = {
    date: string;
    startTime: string;
    endTime: string;
};

export type StudentMember = {
    studentNumber: string;
    fullName: string;
};

export type Booking = {
    id: string;
    reference: string;
    slotId: string;
    purpose: string;
    notes: string;
    status: BookingStatus;
    createdAt: string;
    updatedAt: string;
    groupName?: string;
    groupCode?: string;
    program?: string;
    section?: string;
    representative?: string;
    email?: string;
    queueOrder?: number;
};

export type StudentProfile = {
    groupName: string;
    groupCode: string;
    program: string;
    section: string;
    representative: string;
    email: string;
    contactNumber?: string;
    members: StudentMember[];
};

export type UserAccount = {
    id: string;
    username: string;
    email: string;
    password: string;
    groupName: string;
    groupCode: string;
    program: string;
    section: string;
    representative?: string;
    contactNumber?: string;
    members?: StudentMember[];
};

export type RegisterData = {
    username: string;
    password: string;
    groupName: string;
    email?: string;
    program?: string;
    section?: string;
};

type WorkspaceState = {
    slots: ConsultationSlot[];
    bookings: Booking[];
    profile: StudentProfile;
    sessions: Record<string, ConsultationSession>;
    mockBookingsSeeded: boolean;
};

type StudentDataValue = WorkspaceState & {
    myBookings: Booking[];
    selectedSlotId: string | null;
    setSelectedSlotId: (slotId: string | null) => void;
    getSlot: (slotId: string) => ConsultationSlot | undefined;
    getBooking: (reference: string) => Booking | undefined;
    getBookingSchedule: (reference: string) => BookingSchedule | undefined;
    getRemainingSeats: (slot: ConsultationSlot) => number;
    setSlotOpen: (slotId: string, isOpen: boolean) => void;
    startConsultation: (reference: string) => ActionResult;
    pauseConsultation: (reference: string) => ActionResult;
    resumeConsultation: (reference: string) => ActionResult;
    endConsultation: (reference: string) => ActionResult;
    createBooking: (slotId: string, purpose: string, notes: string) => Booking;
    cancelBooking: (reference: string) => void;
    updateBookingStatus: (reference: string, status: BookingStatus) => void;
    deleteBooking: (reference: string) => void;
    deleteBookings: (references: string[]) => void;
    reorderBookings: (sourceReference: string, targetReference: string) => void;
    updateProfile: (updates: Partial<StudentProfile>) => void;
    currentUser: UserAccount | null;
    isAuthenticated: boolean;
    login: (
        usernameOrEmail: string,
        password: string,
    ) => { success: boolean; error?: string };
    register: (data: RegisterData) => { success: boolean; error?: string };
    logout: () => void;
    resetPassword: (
        currentPassword: string,
        newPassword: string,
    ) => { success: boolean; error?: string };
    requestPasswordReset: (usernameOrEmail: string) => {
        success: boolean;
        message: string;
    };
};

type ActionResult = { success: true } | { success: false; error: string };

const DEFAULT_ACCOUNTS: UserAccount[] = [
    {
        id: "user-default-1",
        username: "grouppixel",
        email: "pixel@cit.edu",
        password: "password123",
        groupName: "Group Pixel",
        groupCode: "2526-sem2-cs342-01",
        program: "BSIT",
        section: "F1",
        representative: "Alex Rivera",
        contactNumber: "",
        members: [],
    },
];

function normalizeMembers(value: unknown): StudentMember[] {
    if (!Array.isArray(value)) return [];
    return value.filter(
        (member): member is StudentMember =>
            typeof member === "object" &&
            member !== null &&
            typeof member.studentNumber === "string" &&
            typeof member.fullName === "string",
    );
}

function readStoredAccounts(): UserAccount[] {
    if (typeof window === "undefined") return DEFAULT_ACCOUNTS;
    try {
        const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
        if (!raw) return DEFAULT_ACCOUNTS;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0
            ? parsed.map((account) => ({
                  ...account,
                  members: normalizeMembers(account.members),
              }))
            : DEFAULT_ACCOUNTS;
    } catch {
        return DEFAULT_ACCOUNTS;
    }
}

function readStoredSession(accounts: UserAccount[]): UserAccount | null {
    if (typeof window === "undefined") return accounts[0] ?? null;
    try {
        const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
        if (raw === "logged_out") {
            return null;
        }
        if (raw) {
            const found = accounts.find(
                (a) =>
                    a.id === raw ||
                    a.username.toLowerCase() === raw.toLowerCase(),
            );
            if (found) return found;
        }
        return accounts[0] ?? null;
    } catch {
        return accounts[0] ?? null;
    }
}

const StudentDataContext = createContext<StudentDataValue | null>(null);

function localDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

function buildSampleSlots(): ConsultationSlot[] {
    const businessDays: string[] = [];
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    for (
        let attempts = 0;
        businessDays.length < 8 && attempts < 24;
        attempts += 1
    ) {
        cursor.setDate(cursor.getDate() + 1);
        const weekday = cursor.getDay();
        if (weekday !== 0 && weekday !== 6) {
            businessDays.push(localDateKey(cursor));
        }
    }

    const times = [
        { startTime: "07:30", endTime: "08:05" },
        { startTime: "08:05", endTime: "08:40" },
        { startTime: "08:40", endTime: "09:15" },
        { startTime: "09:15", endTime: "09:50" },
        { startTime: "09:50", endTime: "10:25" },
        { startTime: "10:25", endTime: "11:00" },
        { startTime: "11:00", endTime: "11:35" },
        { startTime: "11:35", endTime: "12:10" },
        { startTime: "13:20", endTime: "13:55" },
        { startTime: "13:55", endTime: "14:30" },
        { startTime: "14:30", endTime: "15:05" },
        { startTime: "15:05", endTime: "15:40" },
        { startTime: "15:40", endTime: "16:15" },
        { startTime: "16:15", endTime: "16:50" },
        { startTime: "16:50", endTime: "17:25" },
        { startTime: "17:25", endTime: "18:00" },
    ];

    return businessDays.flatMap((date) =>
        times.map((time) => ({
            id: "slot-" + date + "-" + time.startTime.replace(":", ""),
            date,
            startTime: time.startTime,
            endTime: time.endTime,
            topic: "Capstone Project Consultation",
            instructor: "Engr. Laviste",
            location: "WIL, CIT-U TBI",
            capacity: 4,
        })),
    );
}

function defaultState(): WorkspaceState {
    const slots = buildSampleSlots();
    return {
        slots,
        bookings: buildMockBookings(slots),
        sessions: {},
        mockBookingsSeeded: true,
        profile: {
            groupName: "Group Pixel",
            groupCode: "2526-sem2-cs342-01",
            program: "BSIT",
            section: "F1",
            representative: "",
            email: "",
            contactNumber: "",
            members: [],
        },
    };
}

function isValidAvailableSlot(slot: ConsultationSlot, now = Date.now()) {
    const toMinutes = (time: string) => {
        const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
        return match ? Number(match[1]) * 60 + Number(match[2]) : null;
    };
    const startsAt = new Date(`${slot.date}T${slot.startTime}:00`).getTime();
    const endsAt = new Date(`${slot.date}T${slot.endTime}:00`).getTime();
    const startMinutes = toMinutes(slot.startTime);
    const endMinutes = toMinutes(slot.endTime);
    return (
        slot.isOpen !== false &&
        Number.isFinite(startsAt) &&
        Number.isFinite(endsAt) &&
        startsAt > now &&
        endsAt > startsAt &&
        startMinutes !== null &&
        endMinutes !== null &&
        startMinutes >= 7 * 60 &&
        endMinutes <= 18 * 60 &&
        endMinutes > startMinutes
    );
}

function buildMockBookings(
    slots: ConsultationSlot[],
    existingBookings: Booking[] = [],
): Booking[] {
    const lastQueueOrder = existingBookings.reduce(
        (highest, booking, index) =>
            Math.max(highest, booking.queueOrder ?? index),
        -1,
    );
    const samples = [
        {
            groupName: "Team Aster",
            groupCode: "DEMO-ASTER",
            representative: "Mika Santos",
            purpose: "Capstone proposal review",
            status: "Pending",
        },
        {
            groupName: "Group Meridian",
            groupCode: "DEMO-MERIDIAN",
            representative: "Noah Reyes",
            purpose: "Prototype progress consultation",
            status: "Approved",
        },
        {
            groupName: "Team Northstar",
            groupCode: "DEMO-NORTHSTAR",
            representative: "Ava Cruz",
            purpose: "Research methodology",
            status: "Approved",
        },
        {
            groupName: "Group Solstice",
            groupCode: "DEMO-SOLSTICE",
            representative: "Liam Garcia",
            purpose: "Review of technical requirements",
            status: "Pending",
        },
        {
            groupName: "Team Bluebird",
            groupCode: "DEMO-BLUEBIRD",
            representative: "Isla Flores",
            purpose: "System architecture feedback",
            status: "Rejected",
        },
        {
            groupName: "Group Redwood",
            groupCode: "DEMO-REDWOOD",
            representative: "Ethan Lim",
            purpose: "Progress evaluation",
            status: "Approved",
        },
        {
            groupName: "Team Horizon",
            groupCode: "DEMO-HORIZON",
            representative: "Mia Tan",
            purpose: "Testing plan consultation",
            status: "Pending",
        },
        {
            groupName: "Group Evergreen",
            groupCode: "DEMO-EVERGREEN",
            representative: "Lucas Dela Cruz",
            purpose: "Final presentation preparation",
            status: "Cancelled",
        },
    ] satisfies Array<{
        groupName: string;
        groupCode: string;
        representative: string;
        purpose: string;
        status: BookingStatus;
    }>;

    const availableSlots = slots
        .filter((slot) => isValidAvailableSlot(slot))
        .sort((left, right) =>
            (left.date + left.startTime).localeCompare(
                right.date + right.startTime,
            ),
        );
    const bookings = [...existingBookings];

    return samples.flatMap((sample, index) => {
        if (availableSlots.length === 0) return [];
        const targetIndex = Math.round(
            (index * (availableSlots.length - 1)) /
                Math.max(samples.length - 1, 1),
        );
        const slot = availableSlots
            .map((candidate, candidateIndex) => ({
                candidate,
                distance: Math.abs(candidateIndex - targetIndex),
            }))
            .sort((left, right) => left.distance - right.distance)
            .map(({ candidate }) => candidate)
            .find((candidate) => {
                const reserved = bookings.filter(
                    (booking) =>
                        booking.slotId === candidate.id &&
                        booking.status !== "Cancelled" &&
                        booking.status !== "Rejected",
                ).length;
                return reserved < candidate.capacity;
            });
        if (!slot) return [];
        const submittedAt = new Date(
            Date.now() - (index + 1) * 3 * 60 * 60 * 1000,
        ).toISOString();
        const reference = `WILQ-${new Date().getFullYear()}-DEMO-${String(index + 1).padStart(3, "0")}`;
        const booking: Booking = {
            id: reference,
            reference,
            slotId: slot.id,
            purpose: sample.purpose,
            notes: `Mock submission for ${sample.groupName}.`,
            status: sample.status,
            createdAt: submittedAt,
            updatedAt: submittedAt,
            groupName: sample.groupName,
            groupCode: sample.groupCode,
            program: "BSIT",
            section: `F${(index % 3) + 1}`,
            representative: sample.representative,
            email: `${sample.groupCode.toLowerCase()}@cit.edu`,
            queueOrder: lastQueueOrder + index + 1,
        };
        bookings.push(booking);
        return [booking];
    });
}

function rescheduleInvalidMockBookings(
    slots: ConsultationSlot[],
    bookings: Booking[],
) {
    const invalidMockBookings = bookings.filter((booking) => {
        if (!booking.groupCode?.startsWith("DEMO-")) return false;
        const slot = slots.find((item) => item.id === booking.slotId);
        return !slot || !isValidAvailableSlot(slot);
    });
    if (invalidMockBookings.length === 0) return bookings;

    const availableSlots = slots
        .filter((slot) => isValidAvailableSlot(slot))
        .sort((left, right) =>
            (left.date + left.startTime).localeCompare(
                right.date + right.startTime,
            ),
        );
    const updatedBookings = [...bookings];

    invalidMockBookings.forEach((booking, index) => {
        if (availableSlots.length === 0) return;
        const targetIndex = Math.round(
            (index * (availableSlots.length - 1)) /
                Math.max(invalidMockBookings.length - 1, 1),
        );
        const candidates = availableSlots
            .map((candidate, candidateIndex) => ({
                candidate,
                distance: Math.abs(candidateIndex - targetIndex),
            }))
            .sort((left, right) => left.distance - right.distance)
            .map(({ candidate }) => candidate);
        const slot = candidates.find((candidate) => {
            const reserved = updatedBookings.filter(
                (item) =>
                    item.slotId === candidate.id &&
                    item.status !== "Cancelled" &&
                    item.status !== "Rejected",
            ).length;
            return reserved < candidate.capacity;
        });
        if (!slot) return;

        const bookingIndex = updatedBookings.findIndex(
            (item) => item.reference === booking.reference,
        );
        if (bookingIndex >= 0) {
            updatedBookings[bookingIndex] = {
                ...booking,
                slotId: slot.id,
            };
        }
    });

    return updatedBookings;
}

function addUpcomingSlots(state: WorkspaceState): WorkspaceState {
    const today = localDateKey(new Date());
    const futureCount = state.slots.filter((slot) => slot.date >= today).length;
    if (futureCount >= 8) {
        return state;
    }

    const existingIds = new Set(state.slots.map((slot) => slot.id));
    const additions = buildSampleSlots().filter(
        (slot) => slot.date >= today && !existingIds.has(slot.id),
    );
    if (additions.length === 0) {
        return state;
    }

    return {
        ...state,
        slots: [...state.slots, ...additions].sort((a, b) =>
            (a.date + a.startTime).localeCompare(b.date + b.startTime),
        ),
    };
}

function readStoredState(): WorkspaceState {
    const fallback = defaultState();
    if (typeof window === "undefined") {
        return fallback;
    }

    try {
        let raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        }
        if (!raw) {
            return fallback;
        }

        const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
        const rawSlots = Array.isArray(parsed.slots)
            ? parsed.slots
            : fallback.slots;
        const hasNewSlots = rawSlots.some((s) => s.startTime === "07:30");
        const slots = hasNewSlots ? rawSlots : fallback.slots;

        const profile: StudentProfile = {
            ...fallback.profile,
            ...(parsed.profile ?? {}),
            members: normalizeMembers(parsed.profile?.members),
            groupCode: parsed.profile?.groupCode || "2526-sem2-cs342-01",
            section:
                parsed.profile?.section === "3A"
                    ? "F1"
                    : parsed.profile?.section || "F1",
        };

        const storedBookings = Array.isArray(parsed.bookings)
            ? parsed.bookings
            : [];
        const baseState: WorkspaceState = {
            slots,
            bookings: storedBookings,
            sessions:
                parsed.sessions && typeof parsed.sessions === "object"
                    ? parsed.sessions
                    : {},
            mockBookingsSeeded: true,
            profile,
        };
        const withUpcomingSlots = addUpcomingSlots(baseState);
        const normalizedBookings = rescheduleInvalidMockBookings(
            withUpcomingSlots.slots,
            storedBookings,
        );
        const existingReferences = new Set(
            normalizedBookings.map((booking) => booking.reference),
        );
        const seededBookings =
            parsed.mockBookingsSeeded === true
                ? []
                : buildMockBookings(
                      withUpcomingSlots.slots,
                      normalizedBookings,
                  ).filter(
                      (booking) => !existingReferences.has(booking.reference),
                  );
        const loaded: WorkspaceState = {
            ...withUpcomingSlots,
            bookings: [...normalizedBookings, ...seededBookings],
            mockBookingsSeeded: true,
        };
        return loaded;
    } catch {
        return fallback;
    }
}

function isActiveBooking(booking: Booking) {
    return booking.status !== "Cancelled" && booking.status !== "Rejected";
}

function belongsToProfile(booking: Booking, profile: StudentProfile) {
    return booking.groupCode
        ? booking.groupCode === profile.groupCode
        : !booking.groupName || booking.groupName === profile.groupName;
}

function compareQueueOrder(left: Booking, right: Booking) {
    return (
        (left.queueOrder ?? Number.MAX_SAFE_INTEGER) -
            (right.queueOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.createdAt.localeCompare(right.createdAt)
    );
}

function localDateTimeParts(timestamp: number) {
    const date = new Date(timestamp);
    const pad = (part: number) => String(part).padStart(2, "0");
    return {
        date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    };
}

export function formatDate(date: string, options?: Intl.DateTimeFormatOptions) {
    const value = new Date(date + "T00:00:00");
    return value.toLocaleDateString("en-PH", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        ...options,
    });
}

export function formatTime(time: string) {
    const parts = time.split(":");
    const value = new Date();
    value.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
    return value.toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
    });
}

export function getInitials(value: string) {
    const initials = value
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");
    return initials || "WG";
}

export function StudentDataProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<WorkspaceState>(readStoredState);
    const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
    const [accounts, setAccounts] = useState<UserAccount[]>(readStoredAccounts);
    const [sessionClock, setSessionClock] = useState(0);
    const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
        readStoredSession(readStoredAccounts()),
    );

    useEffect(() => {
        if (
            !Object.values(state.sessions).some(
                (session) => session.status === "Paused",
            )
        ) {
            return;
        }
        const interval = window.setInterval(
            () => setSessionClock(Date.now()),
            15_000,
        );
        return () => window.clearInterval(interval);
    }, [state.sessions]);

    useEffect(() => {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Storage fallback
        }
    }, [state]);

    useEffect(() => {
        try {
            window.localStorage.setItem(
                ACCOUNTS_STORAGE_KEY,
                JSON.stringify(accounts),
            );
        } catch {
            // Storage fallback
        }
    }, [accounts]);

    useEffect(() => {
        try {
            if (currentUser) {
                window.localStorage.setItem(
                    SESSION_STORAGE_KEY,
                    currentUser.id,
                );
            } else {
                window.localStorage.setItem(SESSION_STORAGE_KEY, "logged_out");
            }
        } catch {
            // Storage fallback
        }
    }, [currentUser]);

    useEffect(() => {
        const handleStorage = (event: StorageEvent) => {
            if (event.key === STORAGE_KEY && event.newValue) {
                try {
                    const parsed = JSON.parse(event.newValue) as WorkspaceState;
                    if (
                        Array.isArray(parsed.slots) &&
                        Array.isArray(parsed.bookings) &&
                        parsed.profile
                    ) {
                        setState(
                            addUpcomingSlots({
                                ...parsed,
                                sessions: parsed.sessions ?? {},
                                profile: {
                                    ...parsed.profile,
                                    members: normalizeMembers(
                                        parsed.profile.members,
                                    ),
                                },
                                mockBookingsSeeded:
                                    parsed.mockBookingsSeeded ?? true,
                            }),
                        );
                    }
                } catch {
                    // Ignore malformed updates
                }
            }
            if (event.key === ACCOUNTS_STORAGE_KEY && event.newValue) {
                try {
                    const parsed = JSON.parse(event.newValue) as UserAccount[];
                    if (Array.isArray(parsed)) {
                        setAccounts(parsed);
                    }
                } catch {
                    // Ignore
                }
            }
            if (event.key === SESSION_STORAGE_KEY) {
                if (event.newValue === "logged_out") {
                    setCurrentUser(null);
                } else if (event.newValue) {
                    const found = accounts.find((a) => a.id === event.newValue);
                    if (found) setCurrentUser(found);
                }
            }
        };

        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, [accounts]);

    const value = useMemo<StudentDataValue>(() => {
        const myBookings = state.bookings.filter((booking) =>
            belongsToProfile(booking, state.profile),
        );
        const getSlot = (slotId: string) =>
            state.slots.find((slot) => slot.id === slotId);

        const getBooking = (reference: string) =>
            myBookings.find(
                (booking) =>
                    booking.reference === reference || booking.id === reference,
            );

        const getBookingSchedule = (
            reference: string,
        ): BookingSchedule | undefined => {
            const target = state.bookings.find(
                (booking) => booking.reference === reference,
            );
            if (!target) return undefined;

            const queue = state.bookings
                .filter(
                    (booking) =>
                        booking.status === "Approved" ||
                        booking.status === "Completed",
                )
                .sort(compareQueueOrder);
            let cumulativeAdjustment = 0;
            let previousEnd: number | undefined;

            for (const booking of queue) {
                const slot = state.slots.find(
                    (item) => item.id === booking.slotId,
                );
                if (!slot) continue;

                const originalStart = new Date(
                    `${slot.date}T${slot.startTime}:00`,
                ).getTime();
                const originalEnd = new Date(
                    `${slot.date}T${slot.endTime}:00`,
                ).getTime();
                if (
                    !Number.isFinite(originalStart) ||
                    !Number.isFinite(originalEnd) ||
                    originalEnd <= originalStart
                ) {
                    continue;
                }

                const duration = originalEnd - originalStart;
                const plannedStart = Math.max(
                    originalStart + cumulativeAdjustment,
                    previousEnd ?? Number.NEGATIVE_INFINITY,
                );
                const session = state.sessions[booking.reference];
                let effectiveStart = plannedStart;
                let effectiveEnd = plannedStart + duration;

                if (session?.status === "Completed" && session.actualEndAt) {
                    effectiveStart = new Date(session.actualStartAt).getTime();
                    effectiveEnd = new Date(session.actualEndAt).getTime();
                } else if (session) {
                    effectiveStart = new Date(
                        session.actualStartAt,
                    ).getTime();
                    const pausedFor =
                        session.totalPausedMs +
                        (session.status === "Paused" && session.pausedAt
                            ? Date.now() - new Date(session.pausedAt).getTime()
                            : 0);
                    effectiveEnd = Math.max(
                        Date.now(),
                        effectiveStart + duration + pausedFor,
                    );
                }

                cumulativeAdjustment = effectiveEnd - originalEnd;
                previousEnd = effectiveEnd;

                if (booking.reference === reference) {
                    const start = localDateTimeParts(effectiveStart);
                    const end = localDateTimeParts(effectiveEnd);
                    return {
                        date: start.date,
                        startTime: start.time,
                        endTime: end.time,
                    };
                }
            }

            const slot = state.slots.find(
                (item) => item.id === target.slotId,
            );
            return slot
                ? {
                      date: slot.date,
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                  }
                : undefined;
        };

        const getRemainingSeats = (slot: ConsultationSlot) => {
            if (slot.isOpen === false) return 0;
            const reserved = state.bookings.filter(
                (booking) =>
                    booking.slotId === slot.id && isActiveBooking(booking),
            ).length;
            return Math.max(0, slot.capacity - reserved);
        };

        const setSlotOpen = (slotId: string, isOpen: boolean) => {
            setState((current) => ({
                ...current,
                slots: current.slots.map((slot) =>
                    slot.id === slotId ? { ...slot, isOpen } : slot,
                ),
            }));
        };

        const startConsultation = (reference: string): ActionResult => {
            const booking = state.bookings.find(
                (item) => item.reference === reference,
            );
            if (!booking || booking.status !== "Approved") {
                return {
                    success: false,
                    error: "Only an approved booking can start a consultation.",
                };
            }
            if (
                Object.values(state.sessions).some(
                    (session) =>
                        session.status === "In Progress" ||
                        session.status === "Paused",
                )
            ) {
                return {
                    success: false,
                    error: "Another consultation session is already active.",
                };
            }
            const nextBooking = state.bookings
                .filter((item) => item.status === "Approved")
                .sort(compareQueueOrder)[0];
            if (nextBooking?.reference !== reference) {
                return {
                    success: false,
                    error: "Start the next approved group in queue order.",
                };
            }

            const startedAt = new Date().toISOString();
            setState((current) => ({
                ...current,
                sessions: {
                    ...current.sessions,
                    [reference]: {
                        status: "In Progress",
                        actualStartAt: startedAt,
                        totalPausedMs: 0,
                    },
                },
            }));
            return { success: true };
        };

        const pauseConsultation = (reference: string): ActionResult => {
            const session = state.sessions[reference];
            if (!session || session.status !== "In Progress") {
                return {
                    success: false,
                    error: "Only an in-progress consultation can be paused.",
                };
            }
            setState((current) => ({
                ...current,
                sessions: {
                    ...current.sessions,
                    [reference]: {
                        ...session,
                        status: "Paused",
                        pausedAt: new Date().toISOString(),
                    },
                },
            }));
            return { success: true };
        };

        const resumeConsultation = (reference: string): ActionResult => {
            const session = state.sessions[reference];
            if (
                !session ||
                session.status !== "Paused" ||
                !session.pausedAt
            ) {
                return {
                    success: false,
                    error: "Only a paused consultation can be resumed.",
                };
            }
            const resumedAt = Date.now();
            const pausedAt = new Date(session.pausedAt).getTime();
            setState((current) => ({
                ...current,
                sessions: {
                    ...current.sessions,
                    [reference]: {
                        ...session,
                        status: "In Progress",
                        pausedAt: undefined,
                        totalPausedMs:
                            session.totalPausedMs +
                            Math.max(0, resumedAt - pausedAt),
                    },
                },
            }));
            return { success: true };
        };

        const endConsultation = (reference: string): ActionResult => {
            const session = state.sessions[reference];
            if (
                !session ||
                (session.status !== "In Progress" &&
                    session.status !== "Paused")
            ) {
                return {
                    success: false,
                    error: "Only an active consultation can be ended.",
                };
            }
            const endedAt = new Date();
            const totalPausedMs =
                session.totalPausedMs +
                (session.status === "Paused" && session.pausedAt
                    ? Math.max(
                          0,
                          endedAt.getTime() -
                              new Date(session.pausedAt).getTime(),
                      )
                    : 0);
            const timestamp = endedAt.toISOString();
            setState((current) => ({
                ...current,
                sessions: {
                    ...current.sessions,
                    [reference]: {
                        ...session,
                        status: "Completed",
                        pausedAt: undefined,
                        totalPausedMs,
                        actualEndAt: timestamp,
                    },
                },
                bookings: current.bookings.map((item) =>
                    item.reference === reference
                        ? {
                              ...item,
                              status: "Completed",
                              updatedAt: timestamp,
                          }
                        : item,
                ),
            }));
            return { success: true };
        };

        const createBooking = (
            slotId: string,
            purpose: string,
            notes: string,
        ) => {
            const slot = getSlot(slotId);
            if (!slot) {
                throw new Error(
                    "That consultation slot could not be found. Please choose another slot.",
                );
            }

            if (slot.isOpen === false) {
                throw new Error(
                    "That consultation slot is closed. Please choose another available time.",
                );
            }

            const startsAt = new Date(slot.date + "T" + slot.startTime + ":00");
            if (startsAt.getTime() <= Date.now()) {
                throw new Error(
                    "That consultation time has already passed. Please choose a future slot.",
                );
            }

            if (getRemainingSeats(slot) < 1) {
                throw new Error(
                    "That slot is full. Please choose another available time.",
                );
            }

            const activeBooking = state.bookings.find(
                (booking) =>
                    (booking.status === "Pending" ||
                        booking.status === "Approved") &&
                    belongsToProfile(booking, state.profile),
            );
            if (activeBooking) {
                if (activeBooking.slotId === slotId) {
                    throw new Error(
                        "Your group already has an active booking for this slot.",
                    );
                }
                throw new Error(
                    "Your group already has an active booking. Review or cancel it before choosing another time.",
                );
            }

            const year = new Date().getFullYear();
            const sequence = String(state.bookings.length + 1).padStart(4, "0");
            const reference = "WILQ-" + year + "-" + sequence;
            const timestamp = new Date().toISOString();
            const booking: Booking = {
                id: reference,
                reference,
                slotId,
                purpose: purpose.trim(),
                notes: notes.trim(),
                status: "Pending",
                createdAt: timestamp,
                updatedAt: timestamp,
                groupName: state.profile.groupName,
                groupCode: state.profile.groupCode,
                program: state.profile.program,
                section: state.profile.section,
                representative: state.profile.representative,
                email: state.profile.email,
                queueOrder:
                    state.bookings.reduce(
                        (highest, current) =>
                            Math.max(highest, current.queueOrder ?? -1),
                        -1,
                    ) + 1,
            };

            setState((current) => ({
                ...current,
                bookings: [booking, ...current.bookings],
            }));
            setSelectedSlotId(null);
            return booking;
        };

        const cancelBooking = (reference: string) => {
            const booking = getBooking(reference);
            if (!booking || !["Pending", "Approved"].includes(booking.status)) {
                throw new Error(
                    "Only pending or approved bookings can be cancelled.",
                );
            }

            const timestamp = new Date().toISOString();
            setState((current) => ({
                ...current,
                bookings: current.bookings.map((item) =>
                    item.reference === booking.reference
                        ? { ...item, status: "Cancelled", updatedAt: timestamp }
                        : item,
                ),
            }));
        };

        const updateBookingStatus = (
            reference: string,
            status: BookingStatus,
        ) => {
            const timestamp = new Date().toISOString();
            setState((current) => ({
                ...current,
                bookings: current.bookings.map((booking) =>
                    booking.reference === reference
                        ? { ...booking, status, updatedAt: timestamp }
                        : booking,
                ),
            }));
        };

        const deleteBookings = (references: string[]) => {
            const deletedReferences = new Set(references);
            if (deletedReferences.size === 0) return;
            setState((current) => ({
                ...current,
                bookings: current.bookings.filter(
                    (booking) => !deletedReferences.has(booking.reference),
                ),
            }));
        };

        const deleteBooking = (reference: string) => {
            deleteBookings([reference]);
        };

        const reorderBookings = (
            sourceReference: string,
            targetReference: string,
        ) => {
            setState((current) => {
                const queue = current.bookings
                    .filter(
                        (booking) =>
                            booking.status === "Pending" ||
                            booking.status === "Approved",
                    )
                    .sort(
                        (left, right) =>
                            (left.queueOrder ?? Number.MAX_SAFE_INTEGER) -
                                (right.queueOrder ?? Number.MAX_SAFE_INTEGER) ||
                            left.createdAt.localeCompare(right.createdAt),
                    );
                const sourceIndex = queue.findIndex(
                    (booking) => booking.reference === sourceReference,
                );
                const targetIndex = queue.findIndex(
                    (booking) => booking.reference === targetReference,
                );
                if (
                    sourceIndex < 0 ||
                    targetIndex < 0 ||
                    sourceIndex === targetIndex
                ) {
                    return current;
                }

                const [moved] = queue.splice(sourceIndex, 1);
                queue.splice(targetIndex, 0, moved);
                const orderByReference = new Map(
                    queue.map((booking, index) => [booking.reference, index]),
                );
                return {
                    ...current,
                    bookings: current.bookings.map((booking) => {
                        const queueOrder = orderByReference.get(
                            booking.reference,
                        );
                        return queueOrder === undefined
                            ? booking
                            : { ...booking, queueOrder };
                    }),
                };
            });
        };

        const updateProfile = (updates: Partial<StudentProfile>) => {
            setState((current) => ({
                ...current,
                profile: { ...current.profile, ...updates },
            }));

            if (currentUser) {
                const updatedUser: UserAccount = {
                    ...currentUser,
                    groupName: updates.groupName ?? currentUser.groupName,
                    program: updates.program ?? currentUser.program,
                    section: updates.section ?? currentUser.section,
                    representative:
                        updates.representative ?? currentUser.representative,
                    email: updates.email ?? currentUser.email,
                    members: updates.members ?? currentUser.members ?? [],
                };
                setCurrentUser(updatedUser);
                setAccounts((curr) =>
                    curr.map((acc) =>
                        acc.id === currentUser.id ? updatedUser : acc,
                    ),
                );
            }
        };

        const login = (usernameOrEmail: string, password: string) => {
            const cleanId = usernameOrEmail.trim().toLowerCase();
            const cleanPass = password.trim();

            const found = accounts.find(
                (acc) =>
                    (acc.username.toLowerCase() === cleanId ||
                        acc.email.toLowerCase() === cleanId) &&
                    acc.password === cleanPass,
            );

            if (!found) {
                return {
                    success: false,
                    error: "Invalid username or password. Check your credentials or sign up.",
                };
            }

            setCurrentUser(found);
            setState((current) => ({
                ...current,
                profile: {
                    ...current.profile,
                    groupName: found.groupName,
                    groupCode: found.groupCode,
                    program: found.program,
                    section: found.section,
                    representative:
                        found.representative || current.profile.representative,
                    email: found.email,
                    members: found.members ?? [],
                },
            }));

            return { success: true };
        };

        const register = (data: RegisterData) => {
            const cleanUser = data.username.trim();
            const cleanPass = data.password.trim();
            const cleanGroup = data.groupName.trim();

            if (!cleanUser || !cleanPass || !cleanGroup) {
                return {
                    success: false,
                    error: "Please provide a group name, username, and password.",
                };
            }

            if (cleanUser.length < 3) {
                return {
                    success: false,
                    error: "Username must be at least 3 characters.",
                };
            }

            if (cleanPass.length < 6) {
                return {
                    success: false,
                    error: "Password must be at least 6 characters long.",
                };
            }

            const exists = accounts.some(
                (acc) => acc.username.toLowerCase() === cleanUser.toLowerCase(),
            );
            if (exists) {
                return {
                    success: false,
                    error: "That username is already taken. Please choose another.",
                };
            }

            const email =
                data.email?.trim() || `${cleanUser.toLowerCase()}@cit.edu`;
            const program = data.program?.trim() || "BSIT";
            const section = data.section?.trim() || "F1";
            const groupCode = `2526-sem2-${
                cleanUser
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, "")
                    .slice(0, 5) || "grp"
            }-01`;

            const newAccount: UserAccount = {
                id: "user-" + Date.now(),
                username: cleanUser,
                email,
                password: cleanPass,
                groupName: cleanGroup,
                groupCode,
                program,
                section,
                representative: "",
                contactNumber: "",
                members: [],
            };

            // Save new account & log the user in immediately
            setAccounts((current) => [...current, newAccount]);
            setCurrentUser(newAccount);

            setState((current) => ({
                ...current,
                profile: {
                    ...current.profile,
                    groupName: newAccount.groupName,
                    groupCode: newAccount.groupCode,
                    program: newAccount.program,
                    section: newAccount.section,
                    representative:
                        newAccount.representative ||
                        current.profile.representative,
                    email: newAccount.email,
                    members: newAccount.members ?? [],
                },
            }));

            return { success: true };
        };

        const logout = () => {
            setCurrentUser(null);
            try {
                window.localStorage.setItem(SESSION_STORAGE_KEY, "logged_out");
            } catch {
                // Ignore
            }
        };

        const resetPassword = (
            currentPassword: string,
            newPassword: string,
        ) => {
            if (!currentUser) {
                return {
                    success: false,
                    error: "You must be signed in to change your password.",
                };
            }

            if (currentUser.password !== currentPassword.trim()) {
                return {
                    success: false,
                    error: "Current password does not match our records.",
                };
            }

            if (newPassword.trim().length < 6) {
                return {
                    success: false,
                    error: "New password must be at least 6 characters long.",
                };
            }

            if (currentPassword.trim() === newPassword.trim()) {
                return {
                    success: false,
                    error: "New password must be different from current password.",
                };
            }

            const updatedUser: UserAccount = {
                ...currentUser,
                password: newPassword.trim(),
            };

            setAccounts((curr) =>
                curr.map((acc) =>
                    acc.id === currentUser.id ? updatedUser : acc,
                ),
            );
            setCurrentUser(updatedUser);

            return { success: true };
        };

        const requestPasswordReset = (usernameOrEmail: string) => {
            const cleanId = usernameOrEmail.trim().toLowerCase();
            const found = accounts.find(
                (acc) =>
                    acc.username.toLowerCase() === cleanId ||
                    acc.email.toLowerCase() === cleanId,
            );

            if (found) {
                return {
                    success: true,
                    message: `Password reset instructions have been generated for ${found.email}. (Demo note: Your current active password is '${found.password}'. You can also reset it in the Profile page.)`,
                };
            }

            return {
                success: true,
                message: `Password reset instructions have been simulated for ${usernameOrEmail}. If this account is registered with the WIL office, you will receive reset instructions shortly.`,
            };
        };

        return {
            ...state,
            myBookings,
            selectedSlotId,
            setSelectedSlotId,
            getSlot,
            getBooking,
            getBookingSchedule,
            getRemainingSeats,
            setSlotOpen,
            startConsultation,
            pauseConsultation,
            resumeConsultation,
            endConsultation,
            createBooking,
            cancelBooking,
            updateBookingStatus,
            deleteBooking,
            deleteBookings,
            reorderBookings,
            updateProfile,
            currentUser,
            isAuthenticated: Boolean(currentUser),
            login,
            register,
            logout,
            resetPassword,
            requestPasswordReset,
        };
    }, [state, selectedSlotId, accounts, currentUser, sessionClock]);

    return (
        <StudentDataContext.Provider value={value}>
            {children}
        </StudentDataContext.Provider>
    );
}

export function useStudentData() {
    const context = useContext(StudentDataContext);
    if (!context) {
        throw new Error(
            "useStudentData must be used inside StudentDataProvider.",
        );
    }
    return context;
}
