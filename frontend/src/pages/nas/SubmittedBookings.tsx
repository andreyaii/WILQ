import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Icon } from "../../components/Icon.tsx";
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
    const { bookings, deleteBookings } = useNasData();
    const [searchParams] = useSearchParams();
    const [filter, setFilter] = useState<FilterStatus>("All");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [selectedReferences, setSelectedReferences] = useState<Set<string>>(
        new Set(),
    );
    const [selectingInvalid, setSelectingInvalid] = useState(false);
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
    const deletableInvalidReferences = bookings
        .filter(
            (booking) =>
                booking.status === "Invalid" &&
                booking.sessionStatus === "Not Started",
        )
        .map((booking) => booking.reference);
    const deletableInvalidSet = new Set(deletableInvalidReferences);
    const selectedInvalidReferences = [...selectedReferences].filter(
        (reference) => deletableInvalidSet.has(reference),
    );
    const allInvalidSelected =
        deletableInvalidReferences.length > 0 &&
        deletableInvalidReferences.every((reference) =>
            selectedReferences.has(reference),
        );

    const toggleSelectAllInvalid = (checked: boolean) => {
        setSelectedReferences(
            checked ? new Set(deletableInvalidReferences) : new Set(),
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

    const deleteSelectedInvalid = async () => {
        setBulkError("");
        if (!selectingInvalid) {
            setSelectingInvalid(true);
            return;
        }
        if (selectedInvalidReferences.length === 0) return;
        if (
            !window.confirm(
                `Delete ${selectedInvalidReferences.length} selected invalid booking${selectedInvalidReferences.length === 1 ? "" : "s"}? This cannot be undone.`,
            )
        ) {
            return;
        }
        try {
            await deleteBookings(selectedInvalidReferences);
            setSelectedReferences(new Set());
            setSelectingInvalid(false);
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
    ];
    const countFor = (value: FilterStatus) =>
        value === "All"
            ? bookings.length
            : bookings.filter((booking) => booking.status === value).length;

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
                    selectingInvalid
                        ? "panel nas-bulk-panel is-selecting-invalid"
                        : "panel nas-bulk-panel"
                }
                aria-label="Invalid booking bulk actions"
            >
                <div
                    className={
                        selectingInvalid
                            ? "nas-bulk-toolbar is-selecting-invalid"
                            : "nas-bulk-toolbar"
                    }
                >
                    <label
                        className="nas-select-all"
                        aria-hidden={!selectingInvalid}
                    >
                        <input
                            type="checkbox"
                            checked={allInvalidSelected}
                            disabled={
                                !selectingInvalid ||
                                deletableInvalidReferences.length === 0
                            }
                            onChange={(event) =>
                                toggleSelectAllInvalid(event.target.checked)
                            }
                        />
                        Select all invalid bookings (
                        {deletableInvalidReferences.length})
                    </label>
                    <div>
                        {selectingInvalid && (
                            <>
                                <span>
                                    {selectedInvalidReferences.length} selected
                                </span>
                                <button
                                    type="button"
                                    className="nas-bulk-cancel"
                                    onClick={() => {
                                        setSelectingInvalid(false);
                                        setSelectedReferences(new Set());
                                    }}
                                >
                                    Cancel
                                </button>
                            </>
                        )}
                        {(!selectingInvalid ||
                            selectedInvalidReferences.length > 0) && (
                            <button
                                type="button"
                                className="nas-bulk-delete"
                                disabled={
                                    !selectingInvalid &&
                                    deletableInvalidReferences.length === 0
                                }
                                onClick={deleteSelectedInvalid}
                            >
                                Delete selected invalid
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
                    selectingInvalid
                        ? "panel booking-list-panel nas-bookings-panel is-selecting-invalid"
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
                                                {booking.status ===
                                                    "Invalid" && (
                                                    <input
                                                        className="nas-booking-select-checkbox"
                                                        type="checkbox"
                                                        aria-label={`Select invalid booking ${booking.reference}`}
                                                        aria-hidden={
                                                            !selectingInvalid
                                                        }
                                                        tabIndex={
                                                            selectingInvalid
                                                                ? 0
                                                                : -1
                                                        }
                                                        checked={selectedReferences.has(
                                                            booking.reference,
                                                        )}
                                                        disabled={
                                                            !selectingInvalid ||
                                                            !deletableInvalidSet.has(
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
                                                    {formatNasDate(
                                                        booking.date,
                                                    )}
                                                </strong>
                                                <span>{booking.location}</span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {formatNasTime(
                                                        booking.startTime,
                                                    )}
                                                </strong>
                                                <span>
                                                    to{" "}
                                                    {formatNasTime(
                                                        booking.endTime,
                                                    )}
                                                </span>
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
