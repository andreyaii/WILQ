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
    const [searchParams, setSearchParams] = useSearchParams();
    const [filter, setFilter] = useState<FilterStatus>("All");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [selectedReferences, setSelectedReferences] = useState<Set<string>>(
        new Set(),
    );
    const [selectingDeletable, setSelectingDeletable] = useState(false);
    const [bulkError, setBulkError] = useState("");
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [isDeletingBookings, setIsDeletingBookings] = useState(false);
    const [reviewSuccess, setReviewSuccess] = useState("");
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const [highlightedReference, setHighlightedReference] = useState<
        string | null
    >(null);
    const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
    const handledHighlight = useRef<string | null>(null);
    const highlightReference = searchParams.get("highlight");
    const reviewedStatus = searchParams.get("reviewed");

    useEffect(() => {
        if (
            !highlightReference ||
            (reviewedStatus !== "Valid" && reviewedStatus !== "Invalid")
        )
            return;

        setReviewSuccess(
            `Booking ${highlightReference} marked ${reviewedStatus.toLowerCase()}.`,
        );
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("reviewed");
        setSearchParams(nextParams, { replace: true });
    }, [highlightReference, reviewedStatus, searchParams, setSearchParams]);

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

    const deleteSelectedBookings = () => {
        setBulkError("");
        if (!selectingDeletable) {
            setSelectingDeletable(true);
            return;
        }
        if (selectedDeletableReferences.length === 0) return;
        setDeleteModalOpen(true);
    };

    const confirmDeleteSelectedBookings = async () => {
        if (selectedDeletableReferences.length === 0) return;
        setBulkError("");
        setIsDeletingBookings(true);
        try {
            await deleteBookings(selectedDeletableReferences);
            setSelectedReferences(new Set());
            setSelectingDeletable(false);
            setDeleteModalOpen(false);
        } catch (error) {
            setBulkError(
                error instanceof Error
                    ? error.message
                    : "Selected bookings could not be deleted.",
            );
        } finally {
            setIsDeletingBookings(false);
        }
    };

    const closeDeleteModal = () => {
        if (!isDeletingBookings) setDeleteModalOpen(false);
    };

    useEffect(() => {
        if (!deleteModalOpen) return;
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isDeletingBookings) {
                setDeleteModalOpen(false);
            }
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [deleteModalOpen, isDeletingBookings]);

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
            {reviewSuccess && (
                <div className="form-success" role="status">
                    <Icon name="check" size={16} />
                    <span>{reviewSuccess}</span>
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
                    <div
                        className={
                            selectingDeletable
                                ? "nas-submission-tools is-selecting-deletable"
                                : "nas-submission-tools"
                        }
                        role="group"
                        aria-label="Search and bulk booking actions"
                    >
                        {selectingDeletable && (
                            <label className="nas-select-all">
                                <input
                                    type="checkbox"
                                    checked={allDeletableSelected}
                                    disabled={deletableReferences.length === 0}
                                    onChange={(event) =>
                                        toggleSelectAllDeletable(
                                            event.target.checked,
                                        )
                                    }
                                />
                                Select all invalid or cancelled (
                                {deletableReferences.length})
                            </label>
                        )}
                        <label className="search-box">
                            <Icon name="search" size={15} />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Search submissions"
                                aria-label="Search submitted bookings"
                            />
                        </label>
                        {selectingDeletable && (
                            <>
                                <span className="nas-bulk-selected">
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
                        <button
                            type="button"
                            className="nas-bulk-delete"
                            disabled={
                                selectingDeletable
                                    ? selectedDeletableReferences.length === 0
                                    : deletableReferences.length === 0
                            }
                            onClick={deleteSelectedBookings}
                        >
                            Delete selected bookings
                        </button>
                    </div>
                </div>
                {bulkError && (
                    <div className="form-error" role="alert">
                        {bulkError}
                    </div>
                )}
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
                                                        {
                                                            setReviewSuccess("");
                                                            setReviewReference(
                                                                booking.reference,
                                                            );
                                                        }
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
                    onReviewed={(status) => {
                        setReviewReference(null);
                        setReviewSuccess(
                            `Booking ${reviewBooking.reference} marked ${status.toLowerCase()}.`,
                        );
                        setFilter(status);
                        setQuery("");
                        setPage(1);
                        handledHighlight.current = null;
                        setSearchParams({
                            highlight: reviewBooking.reference,
                        });
                    }}
                />
            )}
            {deleteModalOpen && (
                <div
                    className="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="nas-delete-bookings-title"
                    onClick={closeDeleteModal}
                >
                    <section
                        className="password-reset-modal nas-delete-bookings-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div className="modal-title-wrap">
                                <div className="reset-modal-icon">
                                    <Icon name="info" size={18} />
                                </div>
                                <div>
                                    <h2 id="nas-delete-bookings-title">
                                        Delete selected bookings?
                                    </h2>
                                    <p>
                                        {selectedDeletableReferences.length}{" "}
                                        booking
                                        {selectedDeletableReferences.length ===
                                        1
                                            ? ""
                                            : "s"}{" "}
                                        selected
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="modal-close-button"
                                onClick={closeDeleteModal}
                                disabled={isDeletingBookings}
                                aria-label="Close dialog"
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p className="modal-description">
                                This action permanently deletes the selected
                                bookings and cannot be undone.
                            </p>
                            {bulkError && (
                                <div
                                    className="form-error nas-delete-error"
                                    role="alert"
                                >
                                    {bulkError}
                                </div>
                            )}
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="modal-cancel-btn"
                                    onClick={closeDeleteModal}
                                    disabled={isDeletingBookings}
                                >
                                    Keep bookings
                                </button>
                                <button
                                    type="button"
                                    className="danger-button"
                                    onClick={() =>
                                        void confirmDeleteSelectedBookings()
                                    }
                                    disabled={isDeletingBookings}
                                >
                                    {isDeletingBookings
                                        ? "Deleting..."
                                        : "Delete bookings"}
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}
