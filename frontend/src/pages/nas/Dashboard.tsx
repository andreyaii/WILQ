import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import { manilaDateKey } from "../../components/slotAvailability.ts";
import { type NasBooking, useNasData } from "../../context/NasDataContext.tsx";
import {
    formatNasDate,
    formatNasTime,
    NasStatusBadge,
} from "./NasComponents.tsx";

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
    const completedSubmissions = daySubmissions.filter(
        (booking) => booking.status === "Completed",
    );
    const otherSubmissions = daySubmissions.filter(
        (booking) => booking.status !== "Completed",
    );
    const recent = instructorView
        ? orderedBookings
        : orderedBookings.slice(0, 8);
    const queuePreview = bookings
        .filter(
            (booking) =>
                booking.status === "Valid" &&
                booking.scheduledDate === todayKey,
        )
        .sort((left, right) =>
            `${left.scheduledDate}${left.scheduledStartTime}${left.instructor}`.localeCompare(
                `${right.scheduledDate}${right.scheduledStartTime}${right.instructor}`,
            ),
        )
        .slice(0, 4);
    const calendarBookings = recent.filter(
        (booking) =>
            booking.status !== "Cancelled" &&
            booking.status !== "Invalid" &&
            booking.status !== "No Show" &&
            !booking.carryForward,
    );
    const selectedBooking =
        bookings.find(
            (booking) => booking.reference === selectedBookingReference,
        ) ?? null;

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
    const hourHeight = 58;
    const renderSubmission = (booking: NasBooking) => (
        <button
            type="button"
            className="nas-recent-row"
            key={booking.reference}
            onClick={() =>
                instructorView
                    ? setSelectedBookingReference(booking.reference)
                    : navigate("/nas/bookings")
            }
        >
            <div className="nas-recent-main">
                <strong>{booking.groupName}</strong>
                <span>{booking.purpose}</span>
            </div>
            <div className="nas-recent-meta">
                <span>
                    {booking.date
                        ? formatNasDate(booking.date)
                        : "No schedule assigned"}
                    {booking.startTime &&
                        ` · ${formatNasTime(booking.startTime)}`}
                </span>
                <NasStatusBadge status={booking.status} />
            </div>
        </button>
    );

    if (isInitialLoading)
        return (
            <PageSkeleton
                kind={
                    instructorView ? "instructor-dashboard" : "staff-dashboard"
                }
            />
        );

    return (
        <main
            className={
                instructorView
                    ? "student-page instructor-dashboard"
                    : "student-page"
            }
        >
            <div className="page-header">
                <div>
                    <span className="eyebrow">
                        {instructorView
                            ? "Instructor operations"
                            : "NAS operations"}
                    </span>
                    <h1>
                        {instructorView
                            ? "Instructor dashboard"
                            : "Moderator dashboard"}
                    </h1>
                    <p>
                        {instructorView
                            ? "View submitted consultation bookings, calendar schedules, and the current queue."
                            : "Review submitted consultations and keep the centralized queue organized."}
                    </p>
                </div>
                {!instructorView && (
                    <button
                        className="primary-button"
                        type="button"
                        onClick={() => navigate("/nas/bookings")}
                    >
                        <Icon name="file" size={17} />
                        View submitted bookings
                    </button>
                )}
            </div>
            <section className="stats-grid" aria-label="NAS booking summary">
                {[
                    {
                        label: "Total submitted",
                        value: bookings.length,
                        note: "All submissions",
                        icon: "file" as const,
                        tone: "blue",
                    },
                    {
                        label: "Pending",
                        value: pending,
                        note: "Awaiting moderator review",
                        icon: "clock" as const,
                        tone: "amber",
                    },
                    {
                        label: "Valid",
                        value: valid,
                        note: "Approved for the queue",
                        icon: "check" as const,
                        tone: "green",
                    },
                    {
                        label: "Invalid / flagged",
                        value: invalid,
                        note: "Requires removal",
                        icon: "info" as const,
                        tone: "violet",
                    },
                ].map((stat) => (
                    <article className="stat-card" key={stat.label}>
                        <div className={"stat-icon " + stat.tone}>
                            <Icon name={stat.icon} />
                        </div>
                        <div>
                            <span>{stat.label}</span>
                            <strong
                                className={
                                    stat.value === 0
                                        ? "stat-kpi-empty"
                                        : undefined
                                }
                            >
                                {stat.value === 0
                                    ? "--"
                                    : String(stat.value).padStart(2, "0")}
                            </strong>
                            <small>{stat.note}</small>
                        </div>
                    </article>
                ))}
            </section>
            <section className="nas-dashboard-grid">
                <article className="panel nas-panel">
                    <div className="panel-heading">
                        <h2>Recent bookings</h2>
                        <div
                            className="nas-view-toggle"
                            role="group"
                            aria-label="Recent bookings view"
                        >
                            <button
                                type="button"
                                className={
                                    submissionView === "calendar"
                                        ? "active"
                                        : ""
                                }
                                aria-pressed={submissionView === "calendar"}
                                onClick={() => setSubmissionView("calendar")}
                            >
                                Calendar
                            </button>
                            <button
                                type="button"
                                className={
                                    submissionView === "list" ? "active" : ""
                                }
                                aria-pressed={submissionView === "list"}
                                onClick={() => setSubmissionView("list")}
                            >
                                List
                            </button>
                        </div>
                    </div>
                    {submissionView === "list" ? (
                        <>
                            <div
                                className="nas-view-toggle nas-submission-filter"
                                role="group"
                                aria-label="Filter recent bookings"
                            >
                                {(
                                    [
                                        [
                                            "today",
                                            "Today",
                                            todaySubmissions.length,
                                        ],
                                        [
                                            "upcoming",
                                            "Upcoming",
                                            upcomingSubmissions.length,
                                        ],
                                        [
                                            "completed",
                                            "Completed",
                                            allCompletedSubmissions.length,
                                        ],
                                    ] as const
                                ).map(([value, label, count]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        className={
                                            submissionFilter === value
                                                ? "active"
                                                : ""
                                        }
                                        aria-pressed={
                                            submissionFilter === value
                                        }
                                        onClick={() =>
                                            setSubmissionFilter(value)
                                        }
                                    >
                                        {label} <span>{count}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="nas-recent-list">
                                {daySubmissions.length ? (
                                    <>
                                        {otherSubmissions.length > 0 && (
                                            <section className="nas-submission-group">
                                                <h3>Bookings</h3>
                                                {otherSubmissions.map(
                                                    renderSubmission,
                                                )}
                                            </section>
                                        )}
                                        {completedSubmissions.length > 0 && (
                                            <section className="nas-submission-group nas-completed-group">
                                                <h3>
                                                    Completed (
                                                    {
                                                        completedSubmissions.length
                                                    }
                                                    )
                                                </h3>
                                                {completedSubmissions.map(
                                                    renderSubmission,
                                                )}
                                            </section>
                                        )}
                                    </>
                                ) : (
                                    <div className="empty-state compact-empty">
                                        <h3>No bookings for this day</h3>
                                        <p>
                                            Choose another day to view its
                                            submissions.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="nas-week-calendar">
                            <div className="nas-calendar-controls">
                                <div>
                                    <button
                                        type="button"
                                        aria-label="Previous week"
                                        onClick={() =>
                                            setWeekOffset((value) => value - 1)
                                        }
                                    >
                                        ‹
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Next week"
                                        onClick={() =>
                                            setWeekOffset((value) => value + 1)
                                        }
                                    >
                                        ›
                                    </button>
                                </div>
                                <strong>{weekLabel}</strong>
                                <button
                                    type="button"
                                    className="nas-today-button"
                                    onClick={() => setWeekOffset(0)}
                                >
                                    Today
                                </button>
                            </div>
                            <div className="nas-calendar-scroll">
                                <div className="nas-week-grid">
                                    <div className="nas-calendar-header nas-time-header">
                                        Time
                                    </div>
                                    {weekDays.map((day) => {
                                        const key = dateKey(day);
                                        return (
                                            <div
                                                className={
                                                    "nas-calendar-header " +
                                                    (key === todayKey
                                                        ? "today"
                                                        : "")
                                                }
                                                key={key}
                                            >
                                                <strong>
                                                    {day.toLocaleDateString(
                                                        "en-PH",
                                                        { weekday: "short" },
                                                    )}
                                                </strong>
                                                <span>
                                                    {day.toLocaleDateString(
                                                        "en-PH",
                                                        {
                                                            month: "short",
                                                            day: "numeric",
                                                        },
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    <div className="nas-calendar-times">
                                        {hours.map((hour) => (
                                            <div key={hour}>
                                                {new Date(
                                                    2026,
                                                    0,
                                                    1,
                                                    hour,
                                                ).toLocaleTimeString("en-PH", {
                                                    hour: "numeric",
                                                    minute: "2-digit",
                                                })}
                                            </div>
                                        ))}
                                    </div>
                                    {weekDays.map((day) => {
                                        const key = dateKey(day);
                                        const dayBookings =
                                            calendarBookings.filter(
                                                (booking) =>
                                                    booking.date === key,
                                            );
                                        return (
                                            <div
                                                className={
                                                    "nas-calendar-day-column " +
                                                    (key === todayKey
                                                        ? "today"
                                                        : "")
                                                }
                                                key={key}
                                            >
                                                {hours.map((hour) => (
                                                    <div
                                                        className="nas-calendar-hour"
                                                        key={hour}
                                                    />
                                                ))}
                                                {dayBookings.map((booking) => {
                                                    const [hour, minute] =
                                                        booking.startTime
                                                            .split(":")
                                                            .map(Number);
                                                    const [endHour, endMinute] =
                                                        booking.endTime
                                                            .split(":")
                                                            .map(Number);
                                                    const top =
                                                        (hour -
                                                            7 +
                                                            minute / 60) *
                                                            hourHeight +
                                                        4;
                                                    const duration = Math.max(
                                                        0.5,
                                                        (endHour * 60 +
                                                            endMinute -
                                                            (hour * 60 +
                                                                minute)) /
                                                            60,
                                                    );
                                                    const bookingHeight =
                                                        Math.min(
                                                            Math.max(
                                                                42,
                                                                duration *
                                                                    hourHeight -
                                                                    8,
                                                            ),
                                                            Math.max(
                                                                0,
                                                                hours.length *
                                                                    hourHeight -
                                                                    top,
                                                            ),
                                                        );
                                                    return (
                                                        <button
                                                            type="button"
                                                            className={
                                                                "nas-calendar-booking nas-calendar-booking-" +
                                                                booking.status
                                                                    .toLowerCase()
                                                                    .replaceAll(
                                                                        " ",
                                                                        "-",
                                                                    )
                                                            }
                                                            style={{
                                                                top: `${top}px`,
                                                                height: `${bookingHeight}px`,
                                                            }}
                                                            key={
                                                                booking.reference
                                                            }
                                                            onClick={() =>
                                                                instructorView
                                                                    ? setSelectedBookingReference(
                                                                          booking.reference,
                                                                      )
                                                                    : navigate(
                                                                          `/nas/bookings?highlight=${encodeURIComponent(booking.reference)}`,
                                                                      )
                                                            }
                                                        >
                                                            <span className="nas-calendar-booked-label">
                                                                {booking.status ===
                                                                "Valid"
                                                                    ? "BOOKED"
                                                                    : booking.status.toUpperCase()}
                                                            </span>
                                                            <strong>
                                                                {
                                                                    booking.groupName
                                                                }
                                                            </strong>
                                                            <span>
                                                                {formatNasTime(
                                                                    booking.startTime,
                                                                )}
                                                                –
                                                                {formatNasTime(
                                                                    booking.endTime,
                                                                )}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </article>
                <article className="panel nas-panel nas-queue-preview-panel">
                    <div className="panel-heading">
                        <div>
                            <span className="eyebrow">Queue preview</span>
                            <h2>Current order</h2>
                        </div>
                        {!instructorView && (
                            <button
                                className="text-button"
                                type="button"
                                onClick={() => navigate("/nas/queue")}
                            >
                                Manage queue
                            </button>
                        )}
                    </div>
                    <div className="nas-queue-preview">
                        {queuePreview.length > 0 ? (
                            queuePreview.map((booking, index) => (
                                <div
                                    className="nas-queue-preview-row"
                                    key={booking.reference}
                                >
                                    <span
                                        className={
                                            "nas-position " +
                                            (index === 0 ? "first" : "")
                                        }
                                    >
                                        {index + 1}
                                    </span>
                                    <div>
                                        <strong>{booking.groupName}</strong>
                                        <span>{booking.reference}</span>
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
                        ) : (
                            <div className="empty-state compact-empty nas-queue-preview-empty">
                                <h3>No current queue</h3>
                                <p>
                                    No valid bookings are scheduled for today.
                                </p>
                            </div>
                        )}
                    </div>
                </article>
            </section>
            {selectedBooking && (
                <InstructorBookingDetails
                    booking={selectedBooking}
                    onClose={() => setSelectedBookingReference(null)}
                />
            )}
        </main>
    );
}
