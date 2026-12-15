import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import DashboardHeader from "../../components/DashboardHeader";
import { Icon } from "../../components/Icon";
import PageSkeleton from "../../components/PageSkeleton";
import { manilaDateKey } from "../../components/slotAvailability";
import { useAuth } from "../../context/AuthContext";
import { type NasBooking, useNasData } from "../../context/NasDataContext";
import { useStudentData } from "../../context/StudentDataContext";
import { formatNasDate, formatNasTime, NasStatusBadge } from "./NasComponents";
import CalendarStatusLegend from "./CalendarStatusLegend";
import { layoutCalendarEvents } from "./calendarLayout";

function timeRange(booking: NasBooking) {
    return [booking.startTime, booking.endTime]
        .filter(Boolean)
        .map(formatNasTime)
        .join(" \u2013 ");
}

function scheduledTimeRange(booking: NasBooking) {
    return [booking.scheduledStartTime, booking.scheduledEndTime]
        .filter(Boolean)
        .map(formatNasTime)
        .join(" \u2013 ");
}

function previewPosition(index: number, queueOrder: number) {
    const label = "Preview position " + (index + 1);
    return queueOrder === Number.MAX_SAFE_INTEGER
        ? label
        : label + "; queue order " + (queueOrder + 1);
}

function WeekCalendar({
    bookings,
    todayKey,
    weekOffset,
    setWeekOffset,
    onSelect,
    isNasView,
}: {
    bookings: NasBooking[];
    todayKey: string;
    weekOffset: number;
    setWeekOffset: (offset: number) => void;
    onSelect: (booking: NasBooking) => void;
    isNasView: boolean;
}) {
    const today = new Date(`${todayKey}T00:00:00`);
    const start = new Date(today);
    start.setDate(
        today.getDate() - ((today.getDay() + 6) % 7) + weekOffset * 7,
    );
    const weekDays = Array.from({ length: 7 }, (_, index) => {
        const day = new Date(start);
        day.setDate(start.getDate() + index);
        return day;
    });
    const end = weekDays[6];
    const dateKey = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const weekLabel = `${start.toLocaleDateString("en-PH", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}`;
    const hours = Array.from({ length: 14 }, (_, index) => index + 7);

    return (
        <div className="nas-week-calendar">
            <div className="nas-calendar-controls">
                <div>
                    <button
                        type="button"
                        aria-label="Previous week"
                        disabled={weekOffset <= 0}
                        onClick={() => setWeekOffset(weekOffset - 1)}
                    >
                        <Icon name="chevron" size={16} />
                    </button>
                    <button
                        type="button"
                        aria-label="Next week"
                        onClick={() => setWeekOffset(weekOffset + 1)}
                    >
                        <Icon name="chevron" size={16} />
                    </button>
                </div>
                <strong aria-live="polite">{weekLabel}</strong>
            </div>
            <div
                className="nas-calendar-scroll"
                role="region"
                aria-label="Weekly consultation schedule"
                tabIndex={0}
            >
                <div className="nas-week-grid">
                    <div className="nas-calendar-header">Time</div>
                    {weekDays.map((day) => (
                        <time
                            dateTime={dateKey(day)}
                            key={dateKey(day)}
                            className="nas-calendar-header"
                            aria-current={
                                dateKey(day) === todayKey ? "date" : undefined
                            }
                        >
                            <strong>
                                {day.toLocaleDateString("en-PH", {
                                    weekday: "short",
                                })}
                            </strong>
                            {day.toLocaleDateString("en-PH", {
                                month: "short",
                                day: "numeric",
                            })}
                        </time>
                    ))}
                    <div className="nas-calendar-times">
                        {hours.map((hour) => (
                            <div key={hour}>{formatNasTime(hour + ":00")}</div>
                        ))}
                    </div>
                    {weekDays.map((day) => {
                        const key = dateKey(day);
                        const events = layoutCalendarEvents(bookings, key);
                        return (
                            <div
                                key={key}
                                className={
                                    "nas-calendar-day-column" +
                                    (key === todayKey ? " today" : "")
                                }
                            >
                                {hours.map((hour) => (
                                    <div
                                        className="nas-calendar-hour"
                                        key={hour}
                                    />
                                ))}
                                {events.map((event) => {
                                    const {
                                        booking,
                                        lane,
                                        laneCount,
                                        startMinutes,
                                        endMinutes,
                                    } = event;
                                    const duration = endMinutes - startMinutes;
                                    const currentlyEntertaining =
                                        isNasView &&
                                        (booking.sessionStatus ===
                                            "In Progress" ||
                                            booking.sessionStatus === "Paused");
                                    const label = [
                                        booking.groupName,
                                        currentlyEntertaining
                                            ? "In progress"
                                            : booking.status,
                                        formatNasDate(key),
                                        timeRange(booking),
                                    ].join(", ");
                                    const durationPercent =
                                        (duration / (hours.length * 60)) * 100;
                                    return (
                                        <button
                                            type="button"
                                            key={booking.reference}
                                            className={
                                                "nas-calendar-booking nas-calendar-booking-" +
                                                booking.status.toLowerCase() +
                                                (currentlyEntertaining
                                                    ? " nas-calendar-booking-current"
                                                    : "")
                                            }
                                            aria-label={label}
                                            title={label}
                                            onClick={() => onSelect(booking)}
                                            style={{
                                                top:
                                                    ((startMinutes -
                                                        hours[0] * 60) /
                                                        (hours.length * 60)) *
                                                        100 +
                                                    "%",
                                                height:
                                                    durationPercent + "%",
                                                minHeight:
                                                    `min(26px, ${durationPercent}%)`,
                                                left:
                                                    `calc(${(lane / laneCount) * 100}% + 4px)`,
                                                width:
                                                    `calc(${100 / laneCount}% - 8px)`,
                                            }}
                                        >
                                            <strong>{booking.groupName}</strong>
                                        <span>{label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

type SubmissionFilter = "today" | "upcoming" | "completed";

function InstructorBookingDetails({
    booking,
    onClose,
}: {
    booking: NasBooking;
    onClose: () => void;
}) {
    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="instructor-booking-details-title"
            onClick={onClose}
        >
            <div
                className="nas-review-modal instructor-booking-details-modal"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="nas-review-topbar instructor-booking-details-topbar">
                    <h2 id="instructor-booking-details-title">
                        Booking details
                    </h2>
                </div>
                <div className="nas-review-body">
                    <div className="nas-review-status">
                        <span>Booking status</span>
                        <NasStatusBadge status={booking.status} />
                    </div>
                    <div className="nas-detail-grid">
                        <div>
                            <span>Booking reference</span>
                            <strong>{booking.reference}</strong>
                        </div>
                        <div>
                            <span>Student group</span>
                            <strong>{booking.groupName}</strong>
                        </div>
                        <div>
                            <span>Group leader</span>
                            <strong>{booking.representative}</strong>
                        </div>
                        <div>
                            <span>Program &amp; section</span>
                            <strong>
                                {booking.program} · {booking.section}
                            </strong>
                        </div>
                        <div>
                            <span>Purpose</span>
                            <strong>{booking.purpose}</strong>
                        </div>
                        <div>
                            <span>Submitted</span>
                            <strong>
                                {new Date(booking.submittedAt).toLocaleString(
                                    "en-PH",
                                    { dateStyle: "medium", timeStyle: "short" },
                                )}
                            </strong>
                        </div>
                        <div>
                            <span>Consultation schedule</span>
                            <strong>
                                {formatNasDate(booking.date)} ·{" "}
                                {formatNasTime(booking.startTime)}–
                                {formatNasTime(booking.endTime)}
                            </strong>
                        </div>
                        <div>
                            <span>Facilitator &amp; location</span>
                            <strong>
                                {booking.instructor} · {booking.location}
                            </strong>
                        </div>
                        <div>
                            <span>Session status</span>
                            <strong>{booking.sessionStatus}</strong>
                        </div>
                    </div>
                    <div className="nas-review-note">
                        <span>Booking notes</span>
                        <p>
                            {booking.notes ||
                                "No notes were included with this booking."}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function NasDashboard({
    mode = "moderator",
}: {
    mode?: "moderator" | "instructor";
}) {
    const { currentUser } = useAuth();
    const { isLoading, loadError, workspaceUserId } = useStudentData();
    const navigate = useNavigate();
    const { bookings, isInitialLoading } = useNasData();
    const [submissionView, setSubmissionView] = useState<"list" | "calendar">(
        "calendar",
    );
    const [submissionFilter, setSubmissionFilter] =
        useState<SubmissionFilter>("today");
    const [weekOffset, setWeekOffset] = useState(0);
    const todayKey = manilaDateKey();
    const [selectedBookingReference, setSelectedBookingReference] = useState<
        string | null
    >(null);
    const instructorView = mode === "instructor";
    const pending = bookings.filter(
        (booking) => booking.status === "Pending",
    ).length;
    const valid = bookings.filter(
        (booking) => booking.status === "Valid",
    ).length;
    const invalid = bookings.filter(
        (booking) => booking.status === "Invalid",
    ).length;
    const orderedBookings = [...bookings].sort((a, b) =>
        b.submittedAt.localeCompare(a.submittedAt),
    );
    const todaySubmissions = orderedBookings.filter(
        (booking) =>
            booking.status !== "Completed" && booking.date === todayKey,
    );
    const upcomingSubmissions = orderedBookings.filter(
        (booking) =>
            booking.status !== "Completed" &&
            (!booking.date || booking.date > todayKey),
    );
    const allCompletedSubmissions = orderedBookings.filter(
        (booking) => booking.status === "Completed",
    );
    const daySubmissions =
        submissionFilter === "today"
            ? todaySubmissions
            : submissionFilter === "upcoming"
              ? upcomingSubmissions
              : allCompletedSubmissions;
    const recent = orderedBookings;
    const queuePreview = bookings
        .filter(
            (booking) =>
                booking.status === "Valid" &&
                booking.scheduledDate === todayKey,
        )
        .sort(
            (left, right) =>
                left.queueOrder - right.queueOrder ||
                left.scheduledStartTime.localeCompare(
                    right.scheduledStartTime,
                ) ||
                left.instructor.localeCompare(right.instructor) ||
                left.reference.localeCompare(right.reference),
        )
        .slice(0, 3);
    const calendarBookings = recent.filter(
        (booking) =>
            booking.date >= todayKey &&
            booking.status !== "Completed" &&
            booking.status !== "Cancelled" &&
            booking.status !== "Invalid" &&
            booking.status !== "No Show" &&
            !booking.carryForward,
    );
    const selectedBooking =
        bookings.find(
            (booking) => booking.reference === selectedBookingReference,
        ) ?? null;

    const filters = [
        ["today", "Today", todaySubmissions],
        ["upcoming", "Upcoming", upcomingSubmissions],
        ["completed", "Completed", allCompletedSubmissions],
    ] as const;
    const metrics = [
        ["Total submitted", bookings.length, "file"],
        ["Pending", pending, "clock"],
        ["Valid", valid, "check"],
        ["Invalid / flagged", invalid, "info"],
    ] as const;

    if (isInitialLoading)
        return (
            <PageSkeleton
                kind={
                    instructorView ? "instructor-dashboard" : "staff-dashboard"
                }
            />
        );

    return (
        <main className="student-page student-dashboard staff-dashboard">
            <DashboardHeader today={todayKey} name={currentUser?.username}>
                {!instructorView && (
                    <Link
                        className="primary-button book-consultation"
                        to="/nas/bookings"
                    >
                        <Icon name="file" size={18} />
                        View submitted bookings
                    </Link>
                )}
            </DashboardHeader>
            {loadError || !currentUser || workspaceUserId !== currentUser.id ? (
                <section role="alert" className="panel sd-error">
                    <h2>Booking information unavailable</h2>
                    <p>{loadError || "Refresh to load your dashboard."}</p>
                </section>
            ) : (
                <>
                    <div className="staff-overview">
                        <section
                            className="staff-metrics"
                            aria-label="Booking summary"
                        >
                            {metrics.map(([label, value, icon]) => (
                                <article key={label} className="panel">
                                    <div className="staff-metric-heading">
                                        <span>{label}</span>
                                        <Icon name={icon} size={16} />
                                    </div>
                                    <strong>{value}</strong>
                                </article>
                            ))}
                        </section>
                        <section className="panel sd-history staff-queue">
                            <div className="sd-line">
                                <h2>Today's queue</h2>
                                {!instructorView && (
                                    <Link className="sd-link" to="/nas/queue">
                                        Manage queue{" "}
                                        <Icon name="arrow" size={14} />
                                    </Link>
                                )}
                            </div>
                            {queuePreview.length ? (
                                queuePreview.map((booking, index) => (
                                    <div
                                        className="nas-queue-preview-row"
                                        key={booking.reference}
                                    >
                                        <span
                                            className={
                                                "nas-position" +
                                                (index === 0 ? " first" : "")
                                            }
                                            aria-label={previewPosition(
                                                index,
                                                booking.queueOrder,
                                            )}
                                            title={previewPosition(
                                                index,
                                                booking.queueOrder,
                                            )}
                                        >
                                            {index + 1}
                                        </span>
                                        <div>
                                            <strong>{booking.groupName}</strong>
                                            <span className="sd-submitted">
                                                {scheduledTimeRange(booking) ||
                                                    "Schedule unavailable"}
                                                {!instructorView &&
                                                    booking.instructor &&
                                                    booking.instructor !==
                                                        "Not assigned" &&
                                                    ` · ${booking.instructor}`}
                                            </span>
                                        </div>
                                        <span
                                            className={
                                                "status nas-queue-state state-" +
                                                booking.queueStatus
                                                    .toLowerCase()
                                                    .replace(" ", "-")
                                            }
                                        >
                                            {booking.queueStatus}
                                        </span>
                                    </div>
                                ))
                            ) : isLoading ? null : (
                                <div className="sd-empty">
                                    <p>
                                        No valid bookings scheduled for today.
                                    </p>
                                </div>
                            )}
                        </section>
                    </div>
                    <section className="panel">
                        <div className="sd-line nas-calendar-section-header">
                            <h2>Consultation bookings</h2>
                            <div className="nas-calendar-heading-actions">
                                <div
                                    role="group"
                                    aria-label="Consultation bookings view"
                                    className="nas-view-toggle"
                                >
                                    {(["calendar", "list"] as const).map(
                                        (view) => (
                                            <button
                                                key={view}
                                                type="button"
                                                aria-pressed={
                                                    submissionView === view
                                                }
                                                onClick={() =>
                                                    setSubmissionView(view)
                                                }
                                            >
                                                {view === "calendar"
                                                    ? "Calendar"
                                                    : "List"}
                                            </button>
                                        ),
                                    )}
                                </div>
                                {submissionView === "calendar" && (
                                    <CalendarStatusLegend
                                        isInstructorView={instructorView}
                                    />
                                )}
                            </div>
                        </div>
                        {submissionView === "calendar" ? (
                            <WeekCalendar
                                bookings={calendarBookings}
                                todayKey={todayKey}
                                weekOffset={weekOffset}
                                setWeekOffset={setWeekOffset}
                                isNasView={!instructorView}
                                onSelect={(booking) =>
                                    instructorView
                                        ? setSelectedBookingReference(
                                              booking.reference,
                                          )
                                        : navigate(
                                              "/nas/bookings?highlight=" +
                                                  encodeURIComponent(
                                                      booking.reference,
                                                  ),
                                          )
                                }
                            />
                        ) : (
                            <>
                                <div
                                    className="tabs booking-filters"
                                    role="group"
                                    aria-label="Filter consultation bookings"
                                >
                                    {filters.map(([value, label, rows]) => (
                                        <button
                                            type="button"
                                            key={value}
                                            className={
                                                value === submissionFilter
                                                    ? "active"
                                                    : ""
                                            }
                                            aria-pressed={
                                                value === submissionFilter
                                            }
                                            onClick={() =>
                                                setSubmissionFilter(value)
                                            }
                                        >
                                            {label}
                                            <span>{rows.length}</span>
                                        </button>
                                    ))}
                                </div>
                                {daySubmissions.length ? (
                                    daySubmissions.map((booking) => (
                                        <button
                                            type="button"
                                            key={booking.reference}
                                            className="nas-recent-row"
                                            onClick={() =>
                                                instructorView
                                                    ? setSelectedBookingReference(
                                                          booking.reference,
                                                      )
                                                    : navigate("/nas/bookings")
                                            }
                                        >
                                            <span>
                                                <strong>
                                                    {booking.groupName}
                                                </strong>
                                                <span className="sd-submitted">
                                                    {booking.purpose}
                                                </span>
                                            </span>
                                            <span>
                                                {booking.date
                                                    ? formatNasDate(
                                                          booking.date,
                                                      )
                                                    : "No schedule assigned"}
                                                {booking.startTime && (
                                                    <span className="sd-submitted">
                                                        {timeRange(booking)}
                                                    </span>
                                                )}
                                            </span>
                                            <NasStatusBadge
                                                status={booking.status}
                                            />
                                        </button>
                                    ))
                                ) : (
                                    <div className="sd-empty">
                                        <p>No bookings in this view.</p>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </>
            )}
            {selectedBooking && (
                <InstructorBookingDetails
                    booking={selectedBooking}
                    onClose={() => setSelectedBookingReference(null)}
                />
            )}
        </main>
    );
}
