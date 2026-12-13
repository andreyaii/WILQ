import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../../components/Icon";
import { manilaDateKey } from "../../components/slotAvailability";
import { useAuth } from "../../context/AuthContext";
import {
    type Booking,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext";
import {
    type DashboardStatus,
    dashboardState,
    isProfileIncomplete,
    queuePosition,
    summarizeBookings,
} from "./dashboardSummary";

type Summary = ReturnType<typeof summarizeBookings>;
type Item = Summary["history"][number];

function Status({ status }: { status: DashboardStatus }) {
    return (
        <span
            className={
                "status status-" + status.toLowerCase().replaceAll(" ", "-")
            }
        >
            {status === "Pending" ? "Pending review" : status}
        </span>
    );
}

function Details({ booking }: { booking: Booking }) {
    return (
        <Link
            className="sd-link sd-tertiary"
            to={"/student/bookings/" + encodeURIComponent(booking.reference)}
            aria-label={
                "View details for " +
                booking.purpose +
                ", submitted " +
                formatDate(booking.createdAt.slice(0, 10)) +
                ", reference " +
                booking.reference
            }
        >
            View details <Icon name="arrow" size={14} />
        </Link>
    );
}

function ProfileReminder() {
    return (
        <aside className="sd-reminder">
            <Icon name="users" size={18} />
            <div>
                <h2>Complete your group profile</h2>
                <p>Add your group and leader details.</p>
            </div>
            <Link className="sd-link sd-tertiary" to="/student/profile">
                Complete profile <Icon name="arrow" size={14} />
            </Link>
        </aside>
    );
}

function CarryReminder({ item }: { item: Item }) {
    return (
        <aside className="sd-reminder">
            <Icon name="info" size={18} />
            <p>
                Your group is waiting for a new slot. Booking another
                consultation will cancel the carried-forward request.
            </p>
            <Details booking={item.booking} />
        </aside>
    );
}

function NextConsultation({ summary }: { summary: Summary }) {
    const { getSlot } = useStudentData();
    const item = summary.featured;
    if (!item)
        return (
            <section className="panel sd-next">
                <h2>Your consultation</h2>
                <div className="sd-empty">
                    <span className="sd-symbol">
                        <Icon name="calendar" size={20} />
                    </span>
                    <h3>No upcoming consultation</h3>
                    <p>Choose a time that works for your group.</p>
                    <Link className="sd-link" to="/student/slots">
                        View available slots <Icon name="arrow" size={16} />
                    </Link>
                </div>
            </section>
        );

    const { booking, displayStatus, session } = item;
    const slot = getSlot(booking.slotId);
    const active = item.state === "current";
    const pending = displayStatus === "Pending";
    const carried = item.state === "carried";
    const past = item.state === "past";
    const position =
        !carried && !pending && !past && !active
            ? queuePosition(booking.queueOrder)
            : undefined;
    const estimate = booking.expectedStartAt;
    const showEstimate =
        item.state === "upcoming" &&
        !pending &&
        (position !== undefined ||
            !slot ||
            estimate?.slice(0, 16) !== slot.date + "T" + slot.startTime);

    return (
        <section className="panel sd-next">
            <div className="sd-line">
                <h2>{carried ? "Awaiting a new slot" : "Your consultation"}</h2>
                <Status status={displayStatus} />
            </div>
            <h3 className="sd-purpose">{booking.purpose}</h3>
            {carried ? (
                <p>
                    {booking.carryForwardDate &&
                        "Your group has priority from " +
                            formatDate(booking.carryForwardDate) +
                            ". "}
                    Booking another consultation will cancel this request.
                </p>
            ) : (
                <>
                    {booking.movedForward && (
                        <p className="sd-note">
                            <Icon name="info" size={16} />
                            Your consultation was rescheduled.
                        </p>
                    )}
                    {slot && (
                        <div className="sd-schedule">
                            <div className="sd-when">
                                <time
                                    className="sd-date"
                                    dateTime={slot.date}
                                    aria-label={formatDate(slot.date)}
                                >
                                    {formatDate(slot.date, {
                                        weekday: undefined,
                                        day: undefined,
                                        year: undefined,
                                    })}
                                    <strong>
                                        {Number(slot.date.slice(8, 10))}
                                    </strong>
                                    {formatDate(slot.date, {
                                        month: undefined,
                                        day: undefined,
                                        year: undefined,
                                    })}
                                </time>
                                <p>
                                    <span className="sd-label">
                                        {pending
                                            ? "Requested schedule"
                                            : active || past
                                              ? "Scheduled time"
                                              : "Confirmed schedule"}
                                        {" · "}
                                        {slot.date.slice(0, 4)}
                                    </span>
                                    <strong>
                                        {formatTime(slot.startTime)} &ndash;{" "}
                                        {formatTime(slot.endTime)}
                                    </strong>
                                </p>
                            </div>
                            {slot.instructor && (
                                <p className="sd-fact">
                                    <Icon name="user" size={17} />
                                    <span className="sd-label">Instructor</span>
                                    <span>{slot.instructor}</span>
                                </p>
                            )}
                        </div>
                    )}
                    {!slot && !showEstimate && !active && (
                        <p>Schedule unavailable. Check your booking details.</p>
                    )}
                    {past && (
                        <p className="sd-note">
                            The scheduled time has passed. Check the booking
                            details before choosing another slot.
                        </p>
                    )}
                    {item.state === "waiting" && (
                        <p className="sd-note">
                            Awaiting a start update. Refresh to check your
                            status.
                        </p>
                    )}
                    {(position !== undefined ||
                        showEstimate ||
                        (active && session?.actualStartAt)) && (
                        <div className="sd-queue">
                            {position !== undefined && (
                                <span>
                                    Queue position <strong>#{position}</strong>
                                </span>
                            )}
                            {showEstimate && estimate && (
                                <span>
                                    Estimated start{" "}
                                    <strong>
                                        {estimate.slice(0, 10) !== slot?.date &&
                                            formatDate(estimate.slice(0, 10)) +
                                                " "}
                                        {formatTime(estimate.slice(11, 16))}
                                    </strong>
                                </span>
                            )}
                            {active && session?.actualStartAt && (
                                <span>
                                    Actual start{" "}
                                    <strong>
                                        {formatTime(
                                            session.actualStartAt.slice(11, 16),
                                        )}
                                    </strong>
                                </span>
                            )}
                        </div>
                    )}
                </>
            )}
            <div className="sd-footer">
                {pending && !past && !carried && (
                    <p className="sd-note">
                        Your requested time is not yet confirmed.
                    </p>
                )}
                {item.state === "upcoming" && !pending && slot && (
                    <p className="sd-note">
                        Check your booking details before your consultation.
                    </p>
                )}
                {summary.hasAdditional && (
                    <Link className="sd-link" to="/student/bookings">
                        More active bookings in My Bookings{" "}
                        <Icon name="arrow" size={16} />
                    </Link>
                )}
                <Details booking={booking} />
            </div>
        </section>
    );
}

function BookingHistory({ history }: { history: Item[] }) {
    return (
        <section className="panel sd-history">
            <div className="sd-line">
                <h2>Booking history</h2>
                <Link
                    className="sd-link sd-tertiary"
                    to="/student/bookings"
                    aria-label="View all bookings"
                >
                    View all <Icon name="arrow" size={14} />
                </Link>
            </div>
            {history.length === 0 ? (
                <div className="sd-empty">
                    <Icon name="file" size={20} />
                    <p>No past bookings yet.</p>
                </div>
            ) : (
                <ul>
                    {history.map(({ booking, displayStatus }) => (
                        <li key={booking.reference}>
                            <div className="sd-record">
                                <Icon name="file" size={17} />
                                <div>
                                    <strong>{booking.purpose}</strong>
                                    <span className="sd-submitted">
                                        Submitted{" "}
                                        <time dateTime={booking.createdAt}>
                                            {formatDate(
                                                booking.createdAt.slice(0, 10),
                                                { weekday: undefined },
                                            )}
                                        </time>
                                    </span>
                                </div>
                            </div>
                            <Status status={displayStatus} />
                            <Details booking={booking} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function DashboardContent({ now, today }: { now: number; today: string }) {
    const { myBookings, sessions, profile } = useStudentData();
    const summary = useMemo(
        () => summarizeBookings(myBookings, sessions, today, now),
        [myBookings, sessions, today, now],
    );
    return (
        <>
            {isProfileIncomplete(profile) && <ProfileReminder />}
            {summary.carried && summary.featured !== summary.carried && (
                <CarryReminder item={summary.carried} />
            )}
            <NextConsultation summary={summary} />
            <BookingHistory history={summary.history} />
        </>
    );
}

export default function Dashboard() {
    const { currentUser, isInitializing } = useAuth();
    const {
        isInitialLoading,
        isLoading,
        workspaceUserId,
        loadError,
        refresh,
        profile,
        myBookings,
    } = useStudentData();
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30_000);
        return () => window.clearInterval(timer);
    }, []);
    const today = manilaDateKey(now);
    const student = currentUser?.role === "STUDENT_GROUP";
    const state = dashboardState(
        isInitializing || isInitialLoading,
        isLoading,
        student,
        workspaceUserId === currentUser?.id,
        loadError,
        profile.groupCode,
        myBookings,
    );
    const hasData = state === "ready" || state === "stale";

    return (
        <main className="student-page student-dashboard">
            {(hasData || state === "unverified") && (
                <header className="sd-header">
                    {hasData && (
                        <div>
                            <time dateTime={today}>
                                {formatDate(today, {
                                    weekday: "long",
                                    month: "long",
                                })}
                            </time>
                            <h1>
                                Good day,{" "}
                                {profile.groupName.trim() || "Your group"}
                            </h1>
                        </div>
                    )}
                    <div className="sd-actions">
                        <button
                            type="button"
                            className="sd-refresh"
                            aria-disabled={isLoading}
                            aria-busy={isLoading}
                            aria-label={
                                isLoading
                                    ? "Refreshing dashboard"
                                    : "Refresh dashboard"
                            }
                            title={
                                isLoading ? "Refreshing…" : "Refresh dashboard"
                            }
                            onClick={() => {
                                if (!isLoading)
                                    void refresh().catch(() => undefined);
                            }}
                        >
                            <svg
                                width="17"
                                height="17"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M20 11a8 8 0 1 0-2 6.4M20 5v6h-6" />
                            </svg>
                            <span>{isLoading ? "Refreshing…" : "Refresh"}</span>
                        </button>
                        {hasData && (
                            <Link
                                to="/student/slots"
                                className="primary-button book-consultation"
                            >
                                <Icon name="calendar" size={18} />
                                Book a consultation
                            </Link>
                        )}
                    </div>
                </header>
            )}
            {state === "loading" ? (
                <div role="status" className="sd-loading">
                    <span className="sr-only">
                        Loading consultation information...
                    </span>
                    <div className="skeleton-block" />
                    <div className="skeleton-block" />
                    <div className="skeleton-block" />
                </div>
            ) : state === "signed-out" ? (
                <section className="panel">
                    <h1>Student dashboard</h1>
                    <p>
                        Sign in with a student group account to view bookings.
                    </p>
                    <Link className="sd-link" to="/login">
                        Go to login
                    </Link>
                </section>
            ) : !hasData ? (
                <section className="panel sd-error" role="alert">
                    <h1>Consultation information unavailable</h1>
                    <p>
                        We couldn't retrieve your group's bookings.{" "}
                        {loadError
                            ? "Use Retry to load your dashboard."
                            : "Refresh to verify your group's records."}
                    </p>
                    {loadError && (
                        <button
                            type="button"
                            className="sd-link"
                            onClick={() =>
                                void refresh().catch(() => undefined)
                            }
                        >
                            Retry
                        </button>
                    )}
                </section>
            ) : (
                <>
                    {state === "stale" && (
                        <p className="form-error" role="alert">
                            Couldn’t retrieve the latest information. Showing
                            previously loaded data. Select Refresh to try again.
                        </p>
                    )}
                    <DashboardContent now={now} today={today} />
                </>
            )}
        </main>
    );
}
