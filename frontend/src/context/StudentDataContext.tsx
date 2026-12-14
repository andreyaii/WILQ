import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { changePassword } from "../api/account";
import {
    type ApiBooking,
    type ApiSlot,
    type BookingAction,
    cancelBooking as cancelBookingRequest,
    createBooking as createBookingRequest,
    endForToday as endForTodayRequest,
    getInstructorBookings,
    getInstructorSlots,
    getNasBookings,
    getStudentBookings,
    getStudentSlots,
    removeBooking as removeBookingRequest,
    reviewBooking,
    setSlotOpen as setSlotOpenRequest,
    swapBookingSlots as swapBookingSlotsRequest,
    transitionBooking,
} from "../api/booking";
import {
    addStudentGroupMember,
    getStudentGroup,
    removeStudentGroupMember,
    type StudentDetails,
    updateStudentGroup,
} from "../api/studentGroup";
import { useAuth } from "./AuthContext";

export type BookingStatus =
    | "Pending"
    | "Approved"
    | "Completed"
    | "Cancelled"
    | "Rejected"
    | "No Show";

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

export type ConsultationSessionStatus = "In Progress" | "Paused" | "Completed";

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

export type BookingSubmissionResult = {
    booking: Booking;
    schedule: BookingSchedule;
    instructor: string;
};

export type StudentMember = StudentDetails & {
    id?: string;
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
    expectedStartAt?: string;
    actualStartAt?: string;
    actualEndAt?: string;
    reviewResult?: string;
    reviewHistory?: {
        reviewResult: string | null;
        reviewedAt: string | null;
    }[];
    cancelledAt?: string;
    noShowAt?: string;
    deleted?: boolean;
    movedForward?: boolean;
    carryForward?: boolean;
    carryForwardDate?: string;
};

export type StudentProfile = {
    groupName: string;
    groupCode: string;
    projectType: string;
    program: string;
    section: string;
    representative: string;
    email: string;
    contactNumber?: string;
    leader: StudentDetails;
    members: StudentMember[];
};

type WorkspaceState = {
    // Unlike loadedUserId, this identifies the last successful response.
    workspaceUserId: string | null;
    slots: ConsultationSlot[];
    bookings: Booking[];
    profile: StudentProfile;
    sessions: Record<string, ConsultationSession>;
};

type ActionResult = { success: true } | { success: false; error: string };
export type EndForTodaySummary = {
    date: string;
    assigned: number;
    pending: number;
    failed: number;
};

type StudentDataValue = WorkspaceState & {
    myBookings: Booking[];
    selectedSlotId: string | null;
    setSelectedSlotId: (slotId: string | null) => void;
    isLoading: boolean;
    isInitialLoading: boolean;
    loadError: string;
    getSlot: (slotId: string) => ConsultationSlot | undefined;
    getBooking: (reference: string) => Booking | undefined;
    getBookingSchedule: (reference: string) => BookingSchedule | undefined;
    getRemainingSeats: (slot: ConsultationSlot) => number;
    refresh: () => Promise<void>;
    setSlotOpen: (slotId: string, isOpen: boolean) => Promise<void>;
    startConsultation: (reference: string) => Promise<ActionResult>;
    pauseConsultation: (reference: string) => Promise<ActionResult>;
    resumeConsultation: (reference: string) => Promise<ActionResult>;
    endConsultation: (reference: string) => Promise<ActionResult>;
    noShowConsultation: (reference: string) => Promise<ActionResult>;
    endForToday: (references: string[]) => Promise<EndForTodaySummary>;
    createBooking: (
        slotId: string,
        purpose: string,
    ) => Promise<BookingSubmissionResult>;
    reconcileBookingAttempt: (
        slotId: string,
        purpose: string,
        previousReferences: string[],
    ) => Promise<BookingSubmissionResult | null>;
    cancelBooking: (reference: string) => Promise<void>;
    updateBookingStatus: (
        reference: string,
        status: BookingStatus,
    ) => Promise<void>;
    deleteBooking: (reference: string) => Promise<void>;
    deleteBookings: (references: string[]) => Promise<void>;
    swapBookingSlots: (
        sourceReference: string,
        targetReference: string,
    ) => Promise<void>;
    updateProfile: (updates: Partial<StudentProfile>) => Promise<void>;
    addGroupMember: (member: StudentDetails) => Promise<void>;
    removeGroupMember: (memberId: string) => Promise<void>;
    resetPassword: (
        currentPassword: string,
        newPassword: string,
    ) => Promise<void>;
};

const EMPTY_PROFILE: StudentProfile = {
    groupName: "",
    groupCode: "",
    projectType: "",
    program: "",
    section: "",
    representative: "",
    email: "",
    contactNumber: "",
    leader: {
        studentNumber: "",
        firstName: "",
        lastName: "",
        email: "",
    },
    members: [],
};

const EMPTY_STATE: WorkspaceState = {
    workspaceUserId: null,
    slots: [],
    bookings: [],
    profile: EMPTY_PROFILE,
    sessions: {},
};

const LEGACY_STORAGE_KEYS = [
    "wilq.studentgroup-workspace.v2",
    "wilq.studentgroup-workspace.v1",
    "wilq.auth.accounts.v2",
    "wilq.auth.session.v2",
];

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
    const [hours, minutes] = time.split(":").map(Number);
    const value = new Date();
    value.setHours(hours, minutes, 0, 0);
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

function messageFrom(error: unknown) {
    return error instanceof Error
        ? error.message
        : "The request could not be completed.";
}

function timeValue(value: string) {
    return value.slice(0, 5);
}

function mapApiSlot(slot: ApiSlot): ConsultationSlot {
    return {
        id: String(slot.id),
        date: slot.date,
        startTime: timeValue(slot.startTime),
        endTime: timeValue(slot.endTime),
        topic: "Consultation",
        instructor: slot.instructor,
        location: "Location not specified",
        capacity: slot.capacity,
        isOpen: slot.open,
    };
}

function mapApiBooking(booking: ApiBooking): Booking {
    const status: BookingStatus = (() => {
        if (
            booking.status === "Completed" ||
            booking.status === "Cancelled" ||
            booking.status === "No Show"
        ) {
            return booking.status;
        }
        if (
            booking.status === "Rejected" ||
            booking.status === "Removed" ||
            booking.reviewResult === "INVALID"
        ) {
            return "Rejected";
        }
        return booking.reviewResult === "VALID" ? "Approved" : "Pending";
    })();

    return {
        id: String(booking.id),
        reference: booking.reference,
        slotId: String(booking.slotId),
        purpose: booking.purpose,
        notes: booking.notes ?? "",
        status,
        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt,
        groupName: booking.groupName,
        groupCode: booking.groupCode,
        program: booking.program ?? "",
        section: booking.section ?? "",
        representative: booking.representative ?? "",
        email: booking.email ?? "",
        queueOrder:
            booking.queuePosition === null
                ? undefined
                : booking.queuePosition - 1,
        expectedStartAt: booking.expectedStartTime,
        actualStartAt: booking.actualStart ?? undefined,
        actualEndAt: booking.actualEnd ?? undefined,
        reviewResult: booking.reviewResult ?? undefined,
        reviewHistory: booking.reviewHistory,
        cancelledAt: booking.cancelledAt ?? undefined,
        noShowAt: booking.noShowAt ?? undefined,
        deleted: booking.deleted,
        movedForward: booking.movedForward,
        carryForward: booking.carryForward,
        carryForwardDate: booking.carryForwardDate ?? undefined,
    };
}

function mapApiSession(booking: ApiBooking): ConsultationSession | undefined {
    if (!booking.actualStart) return undefined;
    if (booking.status === "Completed" && booking.actualEnd) {
        return {
            status: "Completed",
            actualStartAt: booking.actualStart,
            actualEndAt: booking.actualEnd,
            totalPausedMs: 0,
        };
    }
    if (booking.status !== "Ongoing" && booking.status !== "Paused") {
        return undefined;
    }
    return {
        status: booking.status === "Paused" ? "Paused" : "In Progress",
        actualStartAt: booking.actualStart,
        pausedAt: booking.pausedAt ?? undefined,
        totalPausedMs: (booking.pausedSeconds ?? 0) * 1000,
    };
}

function mapApiProfile(
    profile: Awaited<ReturnType<typeof getStudentGroup>>,
): StudentProfile {
    const leader = profile.members.find((member) => member.leader)?.student;
    return {
        groupName: profile.groupName,
        groupCode: profile.groupCode,
        projectType: profile.projectType,
        program: profile.program ?? "",
        section: profile.section ?? "",
        representative: profile.representative ?? "",
        email: profile.email ?? "",
        contactNumber: profile.contactNumber ?? "",
        leader: leader
            ? {
                  studentNumber: leader.studentNumber,
                  firstName: leader.firstName,
                  lastName: leader.lastName,
                  email: leader.email,
              }
            : EMPTY_PROFILE.leader,
        members: profile.members
            .filter((member) => !member.leader)
            .map((member) => ({
                id: String(member.id),
                studentNumber: member.student.studentNumber,
                firstName: member.student.firstName,
                lastName: member.student.lastName,
                email: member.student.email,
                fullName: [member.student.firstName, member.student.lastName]
                    .filter(Boolean)
                    .join(" "),
            })),
    };
}

function apiSlotFromBooking(booking: ApiBooking): ConsultationSlot {
    return {
        id: String(booking.slotId),
        date: booking.slotDate,
        startTime: timeValue(booking.slotStartTime),
        endTime: timeValue(booking.slotEndTime),
        topic: "Consultation",
        instructor: booking.instructor,
        location: "Location not specified",
        capacity: booking.slotCapacity,
        isOpen: booking.slotOpen,
    };
}

function asLocalParts(value: string) {
    const [date, time = "00:00"] = value.split("T");
    return { date, time: timeValue(time) };
}

function formatLocalDateTime(value: Date) {
    const pad = (part: number) => String(part).padStart(2, "0");
    return {
        date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
        time: `${pad(value.getHours())}:${pad(value.getMinutes())}`,
    };
}

function getDurationMs(slot: ConsultationSlot | undefined) {
    if (!slot) return 0;
    const start = new Date(`2000-01-01T${slot.startTime}:00`).getTime();
    const end = new Date(`2000-01-01T${slot.endTime}:00`).getTime();
    return Math.max(0, end - start);
}

const StudentDataContext = createContext<StudentDataValue | null>(null);

export function StudentDataProvider({ children }: { children: ReactNode }) {
    const { currentUser, isInitializing } = useAuth();
    const [state, setState] = useState<WorkspaceState>(EMPTY_STATE);
    const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
    const [loadError, setLoadError] = useState("");
    const [sessionClock, setSessionClock] = useState(0);
    const requestVersion = useRef(0);

    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            LEGACY_STORAGE_KEYS.forEach((key) =>
                window.localStorage.removeItem(key),
            );
        } catch (error) {
            console.error("Could not remove legacy WILQ browser data.", error);
        }
    }, []);

    const refresh = useCallback(async () => {
        const requestId = ++requestVersion.current;
        if (!currentUser) {
            setState(EMPTY_STATE);
            setLoadedUserId(null);
            setLoadError("");
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setLoadError("");
        try {
            let apiSlots: ApiSlot[] = [];
            let apiBookings: ApiBooking[] = [];
            let apiProfile: StudentProfile = EMPTY_PROFILE;

            if (currentUser.role === "STUDENT_GROUP") {
                const [slots, bookings, profile] = await Promise.all([
                    getStudentSlots(),
                    getStudentBookings(),
                    getStudentGroup(),
                ]);
                apiSlots = slots;
                apiBookings = bookings;
                apiProfile = mapApiProfile(profile);
            } else if (currentUser.role === "INSTRUCTOR") {
                const [slots, bookings] = await Promise.all([
                    getInstructorSlots(),
                    getInstructorBookings(),
                ]);
                apiSlots = slots;
                apiBookings = bookings;
            } else {
                apiBookings = await getNasBookings();
            }

            const bookings = apiBookings
                .filter((booking) => !booking.deleted)
                .map(mapApiBooking);
            const slotsById = new Map(
                apiSlots.map((slot) => {
                    const mapped = mapApiSlot(slot);
                    return [mapped.id, mapped];
                }),
            );
            for (const booking of apiBookings) {
                if (!slotsById.has(String(booking.slotId))) {
                    slotsById.set(
                        String(booking.slotId),
                        apiSlotFromBooking(booking),
                    );
                }
            }
            const sessions = Object.fromEntries(
                apiBookings.flatMap((booking) => {
                    const session = mapApiSession(booking);
                    return session ? [[booking.reference, session]] : [];
                }),
            );
            if (requestId === requestVersion.current) {
                setState({
                    workspaceUserId: currentUser.id,
                    slots: [...slotsById.values()],
                    bookings,
                    profile: apiProfile,
                    sessions,
                });
            }
        } catch (error) {
            if (requestId === requestVersion.current) {
                setLoadError(messageFrom(error));
            }
            if (requestId !== requestVersion.current) return;
            throw error;
        } finally {
            if (requestId === requestVersion.current) {
                setIsLoading(false);
                setLoadedUserId(currentUser.id);
            }
        }
    }, [currentUser]);

    const applyBooking = useCallback((response: ApiBooking) => {
        const booking = mapApiBooking(response);
        const session = mapApiSession(response);
        setState((current) => {
            const bookings = response.deleted
                ? current.bookings.filter((item) => item.id !== booking.id)
                : [
                      booking,
                      ...current.bookings.filter(
                          (item) => item.id !== booking.id,
                      ),
                  ];
            const sessions = { ...current.sessions };
            if (session) sessions[booking.reference] = session;
            else delete sessions[booking.reference];
            const slots = current.slots.some(
                (item) => item.id === booking.slotId,
            )
                ? current.slots
                : [...current.slots, apiSlotFromBooking(response)];
            return { ...current, bookings, sessions, slots };
        });
    }, []);

    const applySlot = useCallback((response: ApiSlot) => {
        const slot = mapApiSlot(response);
        setState((current) => ({
            ...current,
            slots: [
                ...current.slots.filter((item) => item.id !== slot.id),
                slot,
            ].sort((left, right) =>
                (left.date + left.startTime).localeCompare(
                    right.date + right.startTime,
                ),
            ),
        }));
    }, []);

    const refreshAfterMutation = useCallback(async () => {
        try {
            await refresh();
        } catch {
            // refresh stores and displays the synchronization error.
        }
    }, [refresh]);

    useEffect(() => {
        if (isInitializing) return;
        void refresh().catch(() => undefined);
    }, [isInitializing, refresh]);

    useEffect(() => {
        if (
            !Object.values(state.sessions).some(
                (item) => item.status === "Paused",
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

    const value = useMemo<StudentDataValue>(() => {
        const myBookings = state.bookings;
        const getSlot = (slotId: string) =>
            state.slots.find((slot) => slot.id === slotId);
        const getBooking = (reference: string) =>
            state.bookings.find(
                (booking) =>
                    booking.reference === reference || booking.id === reference,
            );
        const getBookingSchedule = (
            reference: string,
        ): BookingSchedule | undefined => {
            const booking = getBooking(reference);
            if (!booking) return undefined;
            if (booking.carryForward) return undefined;
            const slot = getSlot(booking.slotId);
            const session = state.sessions[booking.reference];
            const duration = getDurationMs(slot);
            const currentTime = sessionClock || Date.now();
            let startAt = booking.expectedStartAt;
            let endAt: string | undefined;
            let computedEnd: ReturnType<typeof formatLocalDateTime> | undefined;

            if (session?.status === "Completed" && session.actualEndAt) {
                startAt = session.actualStartAt;
                endAt = session.actualEndAt;
            } else if (session) {
                startAt = session.actualStartAt;
                const pausedFor =
                    session.totalPausedMs +
                    (session.status === "Paused" && session.pausedAt
                        ? Math.max(
                              0,
                              currentTime -
                                  new Date(session.pausedAt).getTime(),
                          )
                        : 0);
                computedEnd = formatLocalDateTime(
                    new Date(
                        Math.max(
                            currentTime,
                            new Date(session.actualStartAt).getTime() +
                                duration +
                                pausedFor,
                        ),
                    ),
                );
            } else if (startAt && duration) {
                computedEnd = formatLocalDateTime(
                    new Date(new Date(startAt).getTime() + duration),
                );
            }

            if (!startAt) {
                if (!slot) return undefined;
                return {
                    date: slot.date,
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                };
            }
            const start = asLocalParts(startAt);
            const end = computedEnd ?? (endAt ? asLocalParts(endAt) : null);
            return {
                date: start.date,
                startTime: start.time,
                endTime: end?.time ?? slot?.endTime ?? start.time,
            };
        };

        const getRemainingSeats = (slot: ConsultationSlot) => {
            if (slot.isOpen === false) return 0;
            const reserved = state.bookings.filter(
                (booking) =>
                    booking.slotId === slot.id &&
                    !booking.carryForward &&
                    ["Pending", "Approved"].includes(booking.status),
            ).length;
            return Math.max(0, slot.capacity - reserved);
        };

        const setSlotOpen = async (slotId: string, isOpen: boolean) => {
            const slotIdNumber = Number(slotId);
            if (!Number.isSafeInteger(slotIdNumber)) {
                throw new Error("The selected slot has an invalid identifier.");
            }
            const response = await setSlotOpenRequest(slotIdNumber, isOpen);
            applySlot(response);
            await refreshAfterMutation();
        };

        const runTransition = async (
            reference: string,
            action: BookingAction,
        ): Promise<ActionResult> => {
            const booking = getBooking(reference);
            if (!booking) {
                return {
                    success: false,
                    error: "The booking could not be found.",
                };
            }
            try {
                const response = await transitionBooking(
                    Number(booking.id),
                    action,
                );
                applyBooking(response);
                await refreshAfterMutation();
                return { success: true };
            } catch (error) {
                return { success: false, error: messageFrom(error) };
            }
        };

        const endForToday = async (references: string[]) => {
            const ids = references.map((reference) => {
                const booking = getBooking(reference);
                return Number(booking?.id ?? reference);
            });
            if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
                throw new Error(
                    "One or more selected bookings have invalid identifiers.",
                );
            }
            const result = await endForTodayRequest(ids);
            result.bookings.forEach(applyBooking);
            await refreshAfterMutation();
            return {
                date: result.date,
                assigned: result.assigned,
                pending: result.pending,
                failed: result.failed,
            };
        };

        const createBooking = async (
            slotId: string,
            purpose: string,
        ) => {
            const slotIdNumber = Number(slotId);
            if (!Number.isSafeInteger(slotIdNumber)) {
                throw new Error("The selected slot has an invalid identifier.");
            }
            const response = await createBookingRequest(
                slotIdNumber,
                purpose.trim(),
            );
            setSelectedSlotId(null);
            applyBooking(response);
            await refreshAfterMutation();
            return {
                booking: mapApiBooking(response),
                schedule: {
                    date: response.slotDate,
                    startTime: timeValue(response.slotStartTime),
                    endTime: timeValue(response.slotEndTime),
                },
                instructor: response.instructor,
            };
        };

        const reconcileBookingAttempt = async (
            slotId: string,
            purpose: string,
            previousReferences: string[],
        ) => {
            const slotIdNumber = Number(slotId);
            if (!Number.isSafeInteger(slotIdNumber)) {
                throw new Error("The selected slot has an invalid identifier.");
            }
            const knownReferences = new Set(previousReferences);
            const latestBookings = await getStudentBookings();
            const matchingBooking = latestBookings.find(
                (booking) =>
                    !knownReferences.has(booking.reference) &&
                    booking.slotId === slotIdNumber &&
                    booking.purpose === purpose &&
                    !booking.deleted,
            );
            if (!matchingBooking) return null;

            applyBooking(matchingBooking);
            await refreshAfterMutation();
            return {
                booking: mapApiBooking(matchingBooking),
                schedule: {
                    date: matchingBooking.slotDate,
                    startTime: timeValue(matchingBooking.slotStartTime),
                    endTime: timeValue(matchingBooking.slotEndTime),
                },
                instructor: matchingBooking.instructor,
            };
        };

        const cancelBooking = async (reference: string) => {
            const booking = getBooking(reference);
            if (!booking) throw new Error("The booking could not be found.");
            applyBooking(await cancelBookingRequest(Number(booking.id)));
            await refreshAfterMutation();
        };

        const updateBookingStatus = async (
            reference: string,
            status: BookingStatus,
        ) => {
            const booking = getBooking(reference);
            if (!booking) throw new Error("The booking could not be found.");
            if (status !== "Approved" && status !== "Rejected") {
                throw new Error("Only valid or invalid reviews are supported.");
            }
            applyBooking(
                await reviewBooking(
                    Number(booking.id),
                    status === "Approved" ? "VALID" : "INVALID",
                ),
            );
            await refreshAfterMutation();
        };

        const deleteBookings = async (references: string[]) => {
            const targets = references.map((reference) => {
                const booking = getBooking(reference);
                if (!booking) {
                    throw new Error(`Booking ${reference} could not be found.`);
                }
                return booking;
            });
            for (const booking of targets) {
                applyBooking(
                    await removeBookingRequest(
                        Number(booking.id),
                        booking.status === "Cancelled"
                            ? "Cancelled booking deleted by NAS moderator"
                            : "Invalid booking removed by NAS moderator",
                    ),
                );
            }
            await refreshAfterMutation();
        };

        const deleteBooking = async (reference: string) =>
            deleteBookings([reference]);

        const swapBookingSlots = async (
            sourceReference: string,
            targetReference: string,
        ) => {
            const source = getBooking(sourceReference);
            const target = getBooking(targetReference);
            if (!source || !target) {
                throw new Error(
                    "The selected queue booking could not be found.",
                );
            }
            const updated = await swapBookingSlotsRequest(
                Number(source.id),
                Number(target.id),
            );
            updated.forEach(applyBooking);
            await refreshAfterMutation();
        };

        const updateProfile = async (updates: Partial<StudentProfile>) => {
            const profile = { ...state.profile, ...updates };
            const response = await updateStudentGroup({
                groupName: profile.groupName.trim(),
                projectType: profile.projectType.trim(),
                program: profile.program.trim(),
                section:
                    profile.program === "Not applicable"
                        ? null
                        : profile.section.trim() || null,
                email: profile.email.trim(),
                contactNumber: profile.contactNumber?.trim() ?? "",
                representative: profile.representative.trim(),
                leader: {
                    studentNumber: profile.leader.studentNumber.trim(),
                    firstName: profile.leader.firstName.trim(),
                    lastName: profile.leader.lastName.trim(),
                    email: profile.leader.email.trim(),
                },
            });
            setState((current) => ({
                ...current,
                profile: mapApiProfile(response),
            }));
        };

        const addGroupMember = async (member: StudentDetails) => {
            const response = await addStudentGroupMember({
                studentNumber: member.studentNumber.trim(),
                firstName: member.firstName.trim(),
                lastName: member.lastName.trim(),
                email: member.email.trim(),
            });
            const addedMember: StudentMember = {
                id: String(response.id),
                studentNumber: response.student.studentNumber,
                firstName: response.student.firstName,
                lastName: response.student.lastName,
                email: response.student.email,
                fullName: [
                    response.student.firstName,
                    response.student.lastName,
                ]
                    .filter(Boolean)
                    .join(" "),
            };
            setState((current) => ({
                ...current,
                profile: {
                    ...current.profile,
                    members: [...current.profile.members, addedMember],
                },
            }));
        };

        const removeGroupMember = async (memberId: string) => {
            await removeStudentGroupMember(Number(memberId));
            setState((current) => ({
                ...current,
                profile: {
                    ...current.profile,
                    members: current.profile.members.filter(
                        (member) => member.id !== memberId,
                    ),
                },
            }));
            await refreshAfterMutation();
        };

        const resetPassword = async (
            currentPassword: string,
            newPassword: string,
        ) => {
            await changePassword(currentPassword, newPassword);
        };

        const isInitialLoading =
            isInitializing ||
            Boolean(currentUser && loadedUserId !== currentUser.id);

        return {
            ...state,
            myBookings,
            selectedSlotId,
            setSelectedSlotId,
            isLoading: isLoading || isInitializing,
            isInitialLoading,
            loadError,
            getSlot,
            getBooking,
            getBookingSchedule,
            getRemainingSeats,
            refresh,
            applyBooking,
            applySlot,
            refreshAfterMutation,
            setSlotOpen,
            startConsultation: (reference) => runTransition(reference, "start"),
            pauseConsultation: (reference) => runTransition(reference, "pause"),
            resumeConsultation: (reference) =>
                runTransition(reference, "resume"),
            endConsultation: (reference) => runTransition(reference, "end"),
            noShowConsultation: (reference) =>
                runTransition(reference, "no-show"),
            endForToday,
            createBooking,
            reconcileBookingAttempt,
            cancelBooking,
            updateBookingStatus,
            deleteBooking,
            deleteBookings,
            swapBookingSlots,
            updateProfile,
            addGroupMember,
            removeGroupMember,
            resetPassword,
        };
    }, [
        state,
        selectedSlotId,
        isLoading,
        isInitializing,
        currentUser,
        loadedUserId,
        loadError,
        refresh,
        applyBooking,
        applySlot,
        refreshAfterMutation,
        sessionClock,
    ]);

    return (
        <StudentDataContext.Provider value={value}>
            {loadError && (
                <div className="form-error" role="alert">
                    Could not load the latest data from the server: {loadError}
                    <button
                        type="button"
                        onClick={() => void refresh().catch(() => undefined)}
                    >
                        Retry
                    </button>
                </div>
            )}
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
