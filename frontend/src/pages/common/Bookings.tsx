import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    type BookingStatus,
    formatDate,
    formatTime,
    useStudentData,
} from "../../context/StudentDataContext.tsx";

type FilterStatus =
    "All" | "Pending" | "Approved" | "Completed" | "Cancelled" | "No Show";
const PAGE_SIZE = 6;

function StatusBadge({ status }: { status: BookingStatus }) {
    return (
        <span
            className={
                "status status-" + status.toLowerCase().replaceAll(" ", "-")
            }
        >
            <i />
            {status}
        </span>
    );
}

function shortenReference(reference: string) {
    return reference.length > 18
        ? `${reference.slice(0, 10)}…${reference.slice(-5)}`
        : reference;
}

export default function Bookings() {
    const {
        myBookings,
        getSlot,
        getBookingSchedule,
        isInitialLoading,
        isLoading,
        loadError,
        refresh,
    } = useStudentData();
    const [filter, setFilter] = useState<FilterStatus>("All");
    const [query, setQuery] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

    const filtered = useMemo(() => {
        const normalized = query.trim().toLowerCase();
        return [...myBookings]
            .filter((booking) => {
                const statusMatches =
                    filter === "All" ||
                    (filter === "Cancelled"
                        ? booking.status === "Cancelled" ||
                          booking.status === "Rejected"
                        : booking.status === filter);
                const slot = getSlot(booking.slotId);
                const textMatches =
                    !normalized ||
                    booking.reference.toLowerCase().includes(normalized) ||
                    booking.purpose.toLowerCase().includes(normalized) ||
                    (slot?.instructor ?? "").toLowerCase().includes(normalized);
                return statusMatches && textMatches;
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, [myBookings, filter, query, getSlot]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    useEffect(() => {
        setCurrentPage((page) => Math.min(page, totalPages));
    }, [totalPages]);

    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const paginatedBookings = filtered.slice(
        startIndex,
        startIndex + PAGE_SIZE,
    );
    const displayedStart = filtered.length === 0 ? 0 : startIndex + 1;
    const displayedEnd = Math.min(startIndex + PAGE_SIZE, filtered.length);

    const countFor = (value: FilterStatus) =>
        value === "All"
            ? myBookings.length
            : value === "Cancelled"
              ? myBookings.filter(
                    (booking) =>
                        booking.status === "Cancelled" ||
                        booking.status === "Rejected",
                ).length
              : myBookings.filter((booking) => booking.status === value).length;

    const filters: FilterStatus[] = [
        "All",
        "Pending",
        "Approved",
        "Completed",
        "Cancelled",
        "No Show",
    ];

    if (isInitialLoading) return <PageSkeleton kind="bookings" />;

    return (
        <main className="student-page my-bookings">
            <div className="page-header">
                <div>
                    <h1>My bookings</h1>
                    <p>View and manage your consultation bookings.</p>
                </div>
                <Link
                    className="primary-button book-consultation"
                    to="/student/slots"
                >
                    <Icon name="calendar" size={18} />
                    Book a consultation
                </Link>
            </div>

            <section className="panel booking-list-panel">
                <div className="table-toolbar">
                    <div
                        className="booking-filters-viewport"
                        role="group"
                        aria-label="Filter bookings"
                    >
                        <div className="tabs booking-filters">
                            {filters.map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-label={`${value} bookings (${countFor(value)})`}
                                    aria-pressed={filter === value}
                                    className={filter === value ? "active" : ""}
                                    onClick={() => {
                                        setFilter(value);
                                        setCurrentPage(1);
                                    }}
                                >
                                    {value}
                                    <span>{countFor(value)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <label className="search-box booking-search">
                        <Icon name="search" size={16} />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setCurrentPage(1);
                            }}
                            placeholder="Search bookings"
                            aria-label="Search bookings"
                            autoComplete="off"
                        />
                    </label>
                </div>

                {loadError && (
                    <div className="bookings-load-error" role="alert">
                        <Icon name="info" size={16} />
                        <p>
                            {myBookings.length === 0
                                ? "We couldn’t load your bookings."
                                : "Couldn’t refresh bookings. Your previously loaded information is shown."}{" "}
                            {loadError}
                        </p>
                        <button
                            type="button"
                            className="secondary-button"
                            disabled={isLoading}
                            onClick={() =>
                                void refresh().catch(() => undefined)
                            }
                        >
                            {isLoading ? "Retrying…" : "Retry"}
                        </button>
                    </div>
                )}
                {isLoading && !loadError && (
                    <p
                        className="bookings-refresh-status"
                        role="status"
                        aria-live="polite"
                    >
                        {myBookings.length === 0
                            ? "Loading bookings…"
                            : "Updating bookings…"}
                    </p>
                )}

                {isLoading && myBookings.length === 0 ? null : filtered.length >
                  0 ? (
                    <>
                        <div className="table-scroll">
                            <table aria-label="My consultation bookings">
                                <thead>
                                    <tr>
                                        <th scope="col">Consultation</th>
                                        <th scope="col">Date &amp; time</th>
                                        <th scope="col">Facilitator</th>
                                        <th className="status-col" scope="col">
                                            Booking status
                                        </th>
                                        <th scope="col">Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedBookings.map((booking) => {
                                        const slot = getSlot(booking.slotId);
                                        const schedule = getBookingSchedule(
                                            booking.reference,
                                        );
                                        return (
                                            <tr key={booking.reference}>
                                                <td className="consultation-cell">
                                                    <strong>
                                                        {booking.purpose}
                                                    </strong>
                                                    <span>
                                                        Ref{" "}
                                                        <span
                                                            className="booking-reference"
                                                            aria-label={`Booking reference ${booking.reference}`}
                                                            title={
                                                                booking.reference
                                                            }
                                                        >
                                                            {shortenReference(
                                                                booking.reference,
                                                            )}
                                                        </span>
                                                    </span>
                                                </td>
                                                <td data-label="Date & time">
                                                    <strong>
                                                        {booking.carryForward
                                                            ? "Awaiting available slot"
                                                            : slot &&
                                                                schedule?.date
                                                              ? formatDate(
                                                                    schedule.date,
                                                                )
                                                              : slot
                                                                ? formatDate(
                                                                      slot.date,
                                                                  )
                                                                : "Schedule unavailable"}
                                                    </strong>
                                                    <span>
                                                        {booking.carryForward
                                                            ? booking.carryForwardDate
                                                                ? `Priority from ${formatDate(booking.carryForwardDate)}`
                                                                : "Priority for the next available slot"
                                                            : slot
                                                              ? `${formatTime(schedule?.startTime ?? slot.startTime)} – ${formatTime(schedule?.endTime ?? slot.endTime)}`
                                                              : "Check booking details"}
                                                    </span>
                                                </td>
                                                <td data-label="Facilitator">
                                                    <strong>
                                                        {slot?.instructor ||
                                                            "Not assigned"}
                                                    </strong>
                                                </td>
                                                <td className="status-cell">
                                                    <StatusBadge
                                                        status={booking.status}
                                                    />
                                                </td>
                                                <td className="details-cell">
                                                    <Link
                                                        className="view-button"
                                                        to={
                                                            "/student/bookings/" +
                                                            encodeURIComponent(
                                                                booking.reference,
                                                            )
                                                        }
                                                        aria-label={`View details for ${booking.purpose}, reference ${booking.reference}`}
                                                    >
                                                        View details{" "}
                                                        <Icon
                                                            name="arrow"
                                                            size={14}
                                                        />
                                                    </Link>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="table-footer">
                            <span>
                                Showing {displayedStart}–{displayedEnd} of{" "}
                                {filtered.length} booking
                                {filtered.length === 1 ? "" : "s"}
                            </span>
                            {totalPages > 1 && (
                                <nav
                                    className="pagination-controls"
                                    aria-label="Booking pages"
                                >
                                    <button
                                        type="button"
                                        aria-label="Previous page"
                                        disabled={currentPage === 1}
                                        onClick={() =>
                                            setCurrentPage((page) =>
                                                Math.max(1, page - 1),
                                            )
                                        }
                                    >
                                        ‹
                                    </button>
                                    {Array.from(
                                        { length: totalPages },
                                        (_, i) => i + 1,
                                    ).map((page) => (
                                        <button
                                            key={page}
                                            type="button"
                                            className={
                                                currentPage === page
                                                    ? "active"
                                                    : ""
                                            }
                                            onClick={() => setCurrentPage(page)}
                                            aria-current={
                                                currentPage === page
                                                    ? "page"
                                                    : undefined
                                            }
                                        >
                                            {page}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        aria-label="Next page"
                                        disabled={currentPage === totalPages}
                                        onClick={() =>
                                            setCurrentPage((page) =>
                                                Math.min(totalPages, page + 1),
                                            )
                                        }
                                    >
                                        ›
                                    </button>
                                </nav>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="empty-state booking-empty">
                        <h2>
                            {myBookings.length === 0
                                ? "No bookings yet"
                                : query.trim()
                                  ? "No matching bookings"
                                  : `No ${
                                        filter === "Cancelled"
                                            ? "cancelled or rejected"
                                            : filter.toLowerCase()
                                    } bookings`}
                        </h2>
                        <p>
                            {myBookings.length === 0
                                ? "Your consultation bookings will appear here."
                                : query.trim()
                                  ? "No bookings match your current search and status filter."
                                  : "There are no bookings in this status. Choose another filter to see more."}
                        </p>
                        {myBookings.length > 0 && (
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => {
                                    setQuery("");
                                    setFilter("All");
                                }}
                            >
                                Clear filters
                            </button>
                        )}
                    </div>
                )}
            </section>
        </main>
    );
}
