import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import {
    type NasBookingStatus,
    useNasData,
} from "../../context/NasDataContext.tsx";
import {
    BookingReviewModal,
    formatNasDate,
    formatNasTime,
    NasStatusBadge,
} from "./NasComponents.tsx";

type FilterStatus = "All" | NasBookingStatus;
const PAGE_SIZE = 8;

export default function SubmittedBookings() {
    const { bookings, deleteBookings, isInitialLoading } = useNasData();
    const [searchParams] = useSearchParams();
    const [filter, setFilter] = useState<FilterStatus>("All");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [selectedReferences, setSelectedReferences] = useState<Set<string>>(
        new Set(),
    );
    const [selectingDeletable, setSelectingDeletable] = useState(false);
    const [bulkError, setBulkError] = useState("");
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const [highlightedReference, setHighlightedReference] = useState<
        string | null
    >(null);
    const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
    const handledHighlight = useRef<string | null>(null);
    const highlightReference = searchParams.get("highlight");

    const filtered = useMemo(() => {
        const normalized = query.trim().toLowerCase();
        return [...bookings]
            .filter((booking) => filter === "All" || booking.status === filter)
            .filter(
                (booking) =>
                    !normalized ||
                    [
                        booking.reference,
                        booking.groupName,
                        booking.representative,
                        booking.purpose,
                    ].some((value) => value.toLowerCase().includes(normalized)),
            )
            .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    }, [bookings, filter, query]);

    useEffect(() => setPage(1), []);

    useEffect(() => {
        if (
            !highlightReference ||
            handledHighlight.current === highlightReference
        )
            return;
        const index = filtered.findIndex(
            (booking) => booking.reference === highlightReference,
        );
        if (index < 0) return;

        const targetPage = Math.floor(index / PAGE_SIZE) + 1;
        if (page !== targetPage) {
            setPage(targetPage);
            return;
        }

        handledHighlight.current = highlightReference;
        setHighlightedReference(highlightReference);
        const scrollTimer = window.setTimeout(() => {
            rowRefs.current
                .get(highlightReference)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 80);
        const highlightTimer = window.setTimeout(
            () => setHighlightedReference(null),
            2600,
        );
        return () => {
            window.clearTimeout(scrollTimer);
            window.clearTimeout(highlightTimer);
        };
    }, [highlightReference, filtered, page]);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const start = (page - 1) * PAGE_SIZE;
    const displayed = filtered.slice(start, start + PAGE_SIZE);
    const reviewBooking =
        bookings.find((booking) => booking.reference === reviewReference) ??
        null;
    const deletableReferences = bookings
        .filter(
            (booking) =>
                booking.status === "Cancelled" ||
                (booking.status === "Invalid" &&
                    booking.sessionStatus === "Not Started"),
        )
        .map((booking) => booking.reference);
    const deletableSet = new Set(deletableReferences);
    const selectedDeletableReferences = [...selectedReferences].filter(
        (reference) => deletableSet.has(reference),
    );
    const allDeletableSelected =
        deletableReferences.length > 0 &&
        deletableReferences.every((reference) =>
            selectedReferences.has(reference),
        );

    const toggleSelectAllDeletable = (checked: boolean) => {
        setSelectedReferences(
            checked ? new Set(deletableReferences) : new Set(),
        );
    };

    const toggleBookingSelection = (reference: string, checked: boolean) => {
        setSelectedReferences((current) => {
            const next = new Set(current);
            if (checked) next.add(reference);
            else next.delete(reference);
            return next;
        });
    };

    const deleteSelectedBookings = async () => {
        setBulkError("");
        if (!selectingDeletable) {
            setSelectingDeletable(true);
            return;
        }
        if (selectedDeletableReferences.length === 0) return;
        if (
            !window.confirm(
                `Delete ${selectedDeletableReferences.length} selected booking${selectedDeletableReferences.length === 1 ? "" : "s"}? This cannot be undone.`,
            )
        ) {
            return;
        }
        try {
            await deleteBookings(selectedDeletableReferences);
            setSelectedReferences(new Set());
            setSelectingDeletable(false);
        } catch (error) {
            setBulkError(
                error instanceof Error
                    ? error.message
                    : "Selected bookings could not be deleted.",
            );
        }
    };

    const filters: FilterStatus[] = [
        "All",
        "Pending",
        "Valid",
        "Invalid",
        "Cancelled",
        "Completed",
        "No Show",
    ];
    const countFor = (value: FilterStatus) =>
        value === "All"
            ? bookings.length
            : bookings.filter((booking) => booking.status === value).length;

    if (isInitialLoading) return <PageSkeleton kind="submitted-bookings" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Booking management</span>
                    <h1>Submitted bookings</h1>
                    <p>
                        Review student group requests and validate submissions
                        before they enter the queue.
                    </p>
                </div>
            </div>
            <section
                className={
                    selectingDeletable
                        ? "panel nas-bulk-panel is-selecting-deletable"
                        : "panel nas-bulk-panel"
                }
                aria-label="Invalid and cancelled booking bulk actions"
            >
                <div
                    className={
                        selectingDeletable
                            ? "nas-bulk-toolbar is-selecting-deletable"
                            : "nas-bulk-toolbar"
                    }
                >
                    <label
                        className="nas-select-all"
                        aria-hidden={!selectingDeletable}
                    >
                        <input
                            type="checkbox"
                            checked={allDeletableSelected}
                            disabled={
                                !selectingDeletable ||
                                deletableReferences.length === 0
                            }
                            onChange={(event) =>
                                toggleSelectAllDeletable(event.target.checked)
                            }
                        />
                        Select all invalid or cancelled bookings (
                        {deletableReferences.length})
                    </label>
                    <div>
                        {selectingDeletable && (
                            <>
                                <span>
                                    {selectedDeletableReferences.length}{" "}
                                    selected
                                </span>
                                <button
                                    type="button"
                                    className="nas-bulk-cancel"
                                    onClick={() => {
                                        setSelectingDeletable(false);
                                        setSelectedReferences(new Set());
                                    }}
                                >
                                    Cancel
                                </button>
                            </>
                        )}
                        {(!selectingDeletable ||
                            selectedDeletableReferences.length > 0) && (
                            <button
                                type="button"
                                className="nas-bulk-delete"
                                disabled={
                                    !selectingDeletable &&
                                    deletableReferences.length === 0
                                }
                                onClick={deleteSelectedBookings}
                            >
                                Delete selected bookings
                            </button>
                        )}
                    </div>
                </div>
            </section>
            {bulkError && (
                <div className="form-error" role="alert">
                    {bulkError}
                </div>
            )}
            <section
                className={
                    selectingDeletable
                        ? "panel booking-list-panel nas-bookings-panel is-selecting-deletable"
                        : "panel booking-list-panel nas-bookings-panel"
                }
            >
                <div className="table-toolbar">
                    <div
                        className="tabs"
                        role="tablist"
                        aria-label="Filter submissions"
                    >
                        {filters.map((value) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={filter === value}
                                className={filter === value ? "active" : ""}
                                onClick={() => setFilter(value)}
                            >
                                {value}
                                <span>{countFor(value)}</span>
                            </button>
                        ))}
                    </div>
                    <label className="search-box">
                        <Icon name="search" size={15} />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search submissions"
                            aria-label="Search submitted bookings"
                        />
                    </label>
                </div>
                {displayed.length > 0 ? (
                    <>
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th aria-label="Select booking" />
                                        <th>Booking reference</th>
                                        <th>Student group</th>
                                        <th>Purpose</th>
                                        <th>Requested date</th>
                                        <th>Requested time</th>
                                        <th>Status</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayed.map((booking) => (
                                        <tr
                                            key={booking.reference}
                                            ref={(row) => {
                                                if (row)
                                                    rowRefs.current.set(
                                                        booking.reference,
                                                        row,
                                                    );
                                                else
                                                    rowRefs.current.delete(
                                                        booking.reference,
                                                    );
                                            }}
                                            className={
                                                highlightedReference ===
                                                booking.reference
                                                    ? "nas-booking-highlight"
                                                    : ""
                                            }
                                        >
                                            <td className="nas-booking-select-cell">
                                                {(booking.status ===
                                                    "Invalid" ||
                                                    booking.status ===
                                                        "Cancelled") && (
                                                    <input
                                                        className="nas-booking-select-checkbox"
                                                        type="checkbox"
                                                        aria-label={`Select ${booking.status.toLowerCase()} booking ${booking.reference}`}
                                                        aria-hidden={
                                                            !selectingDeletable
                                                        }
                                                        tabIndex={
                                                            selectingDeletable
                                                                ? 0
                                                                : -1
                                                        }
                                                        checked={selectedReferences.has(
                                                            booking.reference,
                                                        )}
                                                        disabled={
                                                            !selectingDeletable ||
                                                            !deletableSet.has(
                                                                booking.reference,
                                                            )
                                                        }
                                                        onChange={(event) =>
                                                            toggleBookingSelection(
                                                                booking.reference,
                                                                event.target
                                                                    .checked,
                                                            )
                                                        }
                                                    />
                                                )}
                                            </td>
                                            <td>
                                                <strong>
                                                    {booking.reference}
                                                </strong>
                                                <span>
                                                    Submitted{" "}
                                                    {new Date(
                                                        booking.submittedAt,
                                                    ).toLocaleDateString(
                                                        "en-PH",
                                                        {
                                                            month: "short",
                                                            day: "numeric",
                                                        },
                                                    )}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {booking.groupName}
                                                </strong>
                                                <span>
                                                    {booking.program} ·{" "}
                                                    {booking.section}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {booking.purpose}
                                                </strong>
                                                <span>
                                                    Group leader:{" "}
                                                    {booking.representative}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {booking.carryForward
                                                        ? `Priority from ${formatNasDate(booking.date)}`
                                                        : formatNasDate(
                                                              booking.date,
                                                          )}
                                                </strong>
                                                <span>
                                                    {booking.carryForward
                                                        ? "Waiting for an available instructor slot"
                                                        : booking.location}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {booking.carryForward
                                                        ? "Awaiting slot"
                                                        : formatNasTime(
                                                              booking.startTime,
                                                          )}
                                                </strong>
                                                {!booking.carryForward && (
                                                    <span>
                                                        to{" "}
                                                        {formatNasTime(
                                                            booking.endTime,
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="status-cell">
                                                <NasStatusBadge
                                                    status={booking.status}
                                                />
                                            </td>
                                            <td>
                                                <button
                                                    className="view-button"
                                                    type="button"
                                                    onClick={() =>
                                                        setReviewReference(
                                                            booking.reference,
                                                        )
                                                    }
                                                >
                                                    Review{" "}
                                                    <Icon
                                                        name="arrow"
                                                        size={14}
                                                    />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="table-footer">
                            <span>
                                Showing {start + 1}–
                                {Math.min(start + PAGE_SIZE, filtered.length)}{" "}
                                of {filtered.length} bookings
                            </span>
                            <div className="pagination-controls">
                                <button
                                    type="button"
                                    aria-label="Previous page"
                                    disabled={page === 1}
                                    onClick={() =>
                                        setPage((value) =>
                                            Math.max(1, value - 1),
                                        )
                                    }
                                >
                                    ‹
                                </button>
                                {Array.from(
                                    { length: totalPages },
                                    (_, index) => index + 1,
                                ).map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        className={
                                            page === value ? "active" : ""
                                        }
                                        onClick={() => setPage(value)}
                                    >
                                        {value}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    aria-label="Next page"
                                    disabled={page === totalPages}
                                    onClick={() =>
                                        setPage((value) =>
                                            Math.min(totalPages, value + 1),
                                        )
                                    }
                                >
                                    ›
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="empty-state panel-empty">
                        <div className="empty-state-icon">
                            <Icon name="search" size={23} />
                        </div>
                        <h2>
                            {bookings.length === 0
                                ? "No student bookings yet"
                                : "No matching bookings"}
                        </h2>
                        <p>
                            {bookings.length === 0
                                ? "When a student submits a consultation booking, it will appear here automatically."
                                : "Try another status filter or search term."}
                        </p>
                        {bookings.length > 0 && (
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

            {reviewBooking && (
                <BookingReviewModal
                    booking={reviewBooking}
                    onClose={() => setReviewReference(null)}
                />
            )}
        </main>
    );
}
