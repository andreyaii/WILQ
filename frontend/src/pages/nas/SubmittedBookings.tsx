import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { formatConsultationTime } from "../../components/BookingConsultationInfo";
import {
    BookingFooter,
    BookingToolbar,
    shortenReference,
} from "../../components/BookingListControls";
import { Icon } from "../../components/Icon";
import PageSkeleton from "../../components/PageSkeleton";
import {
    type NasBooking,
    type NasBookingStatus,
    useNasData,
} from "../../context/NasDataContext";
import { Feedback, ProfileDialog } from "../common/ProfileDialogs";
import {
    BookingReviewModal,
    formatNasDate,
    NasStatusBadge,
} from "./NasComponents";

type FilterStatus = "All" | NasBookingStatus;
const filters: FilterStatus[] = [
    "All",
    "Pending",
    "Valid",
    "Invalid",
    "Cancelled",
    "Completed",
    "No Show",
];
const PAGE_SIZE = 8;

export default function SubmittedBookings() {
    const { bookings, deleteBookings, isInitialLoading, message, setMessage } =
        useNasData();
    const [params, setParams] = useSearchParams();
    const [filter, setFilter] = useState<FilterStatus>("All");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const deletePending = useRef(false);
    const [deleteError, setDeleteError] = useState("");
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const reviewBooking = bookings.find(
        (row) => row.reference === reviewReference,
    );
    const highlight = params.get("highlight");
    const focusRow = useRef<HTMLTableRowElement>(null);

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();
        return bookings
            .filter(
                (row) =>
                    (filter === "All" || row.status === filter) &&
                    (!term ||
                        [
                            row.groupName,
                            row.groupCode,
                            row.reference,
                            row.purpose,
                            row.representative,
                            row.instructor,
                        ].some((value) => value.toLowerCase().includes(term))),
            )
            .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    }, [bookings, filter, query]);
    const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
    );
    const start = (currentPage - 1) * PAGE_SIZE;
    const displayed = filtered.slice(start, start + PAGE_SIZE);
    const eligible = filtered
        .filter((row) => row.canDelete)
        .map((row) => row.reference);
    const targets = eligible.filter((reference) => selected.has(reference));
    const countFor = (status: FilterStatus) =>
        status === "All"
            ? bookings.length
            : bookings.filter((row) => row.status === status).length;

    useEffect(() => {
        if (!highlight || isInitialLoading) return;
        const index = filtered.findIndex((row) => row.reference === highlight);
        if (index >= 0) {
            const targetPage = Math.floor(index / PAGE_SIZE) + 1;
            if (targetPage !== currentPage) {
                setPage(targetPage);
                return;
            }
            focusRow.current?.querySelector("button")?.focus();
        }
        const next = new URLSearchParams(params);
        next.delete("reviewed");
        next.delete("highlight");
        setParams(next, { replace: true });
    }, [highlight, isInitialLoading, filtered, currentPage, params, setParams]);

    function resetList() {
        setPage(1);
        setSelected(new Set());
    }
    function toggle(reference: string, checked: boolean) {
        const next = new Set(selected);
        if (checked) next.add(reference);
        else next.delete(reference);
        setSelected(next);
    }
    async function removeSelected() {
        if (deletePending.current || !targets.length) return;
        deletePending.current = true;
        setDeleting(true);
        setDeleteError("");
        try {
            const { deleted, remaining, refreshed } =
                await deleteBookings(targets);
            setSelected(new Set(remaining));
            if (!refreshed || remaining.length) {
                const result =
                    deleted.length +
                    (deleted.length === 1
                        ? " booking deleted. "
                        : " bookings deleted. ");
                setDeleteError(
                    result +
                        (refreshed
                            ? remaining.length + " could not be deleted."
                            : "Could not refresh bookings. Check the list before retrying."),
                );
                return;
            }
            setConfirming(false);
            if (deleted.length) {
                setMessage(
                    deleted.length === 1
                        ? "Booking deleted."
                        : "Bookings deleted.",
                );
            }
        } catch (error) {
            setDeleteError(
                error instanceof Error
                    ? error.message
                    : "Selected bookings could not be deleted.",
            );
        } finally {
            deletePending.current = false;
            setDeleting(false);
        }
    }
    function renderRow(booking: NasBooking) {
        const action = booking.canReview ? "Review" : "View details";
        return (
            <tr
                key={booking.reference}
                ref={booking.reference === highlight ? focusRow : undefined}
            >
                <td className="consultation-cell">
                    <div className="submission-group-cell">
                        {booking.canDelete && (
                            <input
                                type="checkbox"
                                aria-label={
                                    "Select booking " + booking.reference
                                }
                                checked={selected.has(booking.reference)}
                                onChange={(event) =>
                                    toggle(
                                        booking.reference,
                                        event.target.checked,
                                    )
                                }
                            />
                        )}
                        <div>
                            <strong>
                                {booking.groupName.trim() || "Not provided"}
                            </strong>
                            <span>{booking.groupCode || "Not provided"}</span>
                        </div>
                    </div>
                </td>
                <td data-label="Booking type">
                    <strong>{booking.purpose}</strong>
                    <span title={booking.reference}>
                        Ref {shortenReference(booking.reference)}
                    </span>
                </td>
                <td data-label="Date & time">
                    <strong>
                        {booking.date
                            ? formatNasDate(booking.date)
                            : "Schedule unavailable"}
                    </strong>
                    <span>
                        {formatConsultationTime(
                            booking.startTime,
                            booking.endTime,
                            booking.carryForward
                                ? "Awaiting available slot"
                                : "Time unavailable",
                        )}
                    </span>
                </td>
                <td data-label="Instructor">
                    <strong>{booking.instructor}</strong>
                </td>
                <td className="status-cell">
                    <NasStatusBadge status={booking.status} />
                </td>
                <td className="details-cell">
                    <button
                        type="button"
                        className="view-button"
                        aria-label={
                            action +
                            " for " +
                            booking.groupName +
                            ", " +
                            booking.reference
                        }
                        onClick={() => {
                            setMessage("");
                            setReviewReference(booking.reference);
                        }}
                    >
                        {action}
                        <Icon name="arrow" size={14} />
                    </button>
                </td>
            </tr>
        );
    }

    if (isInitialLoading) return <PageSkeleton kind="submitted-bookings" />;
    return (
        <main className="student-page my-bookings submitted-bookings">
            <header className="page-header">
                <div>
                    <h1>Submitted bookings</h1>
                    <p>Review and validate student consultation requests.</p>
                </div>
            </header>
            {message && (
                <div className="booking-cancellation-toast" role="status">
                    <span className="booking-cancellation-toast-icon">
                        <Icon name="check" size={16} />
                    </span>
                    {message}
                    <button
                        type="button"
                        className="booking-cancellation-toast-dismiss"
                        aria-label="Dismiss notification"
                        onClick={() => setMessage("")}
                    >
                        <Icon name="close" size={16} />
                    </button>
                </div>
            )}
            <section className="panel booking-list-panel">
                <BookingToolbar
                    filters={filters}
                    filter={filter}
                    countFor={countFor}
                    query={query}
                    onFilter={(status) => {
                        setFilter(status);
                        resetList();
                    }}
                    onSearch={(value) => {
                        setQuery(value);
                        resetList();
                    }}
                />
                {targets.length > 0 && (
                    <div className="submission-selection">
                        <span role="status">{targets.length} selected</span>
                        {targets.length < eligible.length && (
                            <button
                                type="button"
                                className="view-button"
                                onClick={() => setSelected(new Set(eligible))}
                            >
                                Select all eligible ({eligible.length})
                            </button>
                        )}
                        <button
                            type="button"
                            className="view-button"
                            onClick={() => setSelected(new Set())}
                        >
                            Clear selection
                        </button>
                        <button
                            type="button"
                            className="secondary-button submission-destructive"
                            onClick={() => {
                                setDeleteError("");
                                setConfirming(true);
                            }}
                        >
                            Delete selected bookings
                        </button>
                    </div>
                )}
                {filtered.length ? (
                    <>
                        <div className="table-scroll">
                            <table aria-label="Submitted bookings">
                                <thead>
                                    <tr>
                                        <th scope="col">Student group</th>
                                        <th scope="col">Booking type</th>
                                        <th scope="col">Date &amp; time</th>
                                        <th scope="col">Instructor</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Action</th>
                                    </tr>
                                </thead>
                                <tbody>{displayed.map(renderRow)}</tbody>
                            </table>
                        </div>
                        <BookingFooter
                            total={filtered.length}
                            currentPage={currentPage}
                            pageSize={PAGE_SIZE}
                            onPage={setPage}
                        />
                    </>
                ) : (
                    <div className="empty-state booking-empty">
                        <h2>
                            {bookings.length
                                ? "No matching bookings"
                                : "No student bookings yet"}
                        </h2>
                        {bookings.length > 0 && (
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => {
                                    setFilter("All");
                                    setQuery("");
                                    resetList();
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
                        setFilter(status);
                        setQuery("");
                        resetList();
                        setParams(
                            { highlight: reviewBooking.reference },
                            { replace: true },
                        );
                    }}
                />
            )}
            {confirming && (
                <div className="group-profile nas-dialog-host">
                    <ProfileDialog
                        title="Delete selected bookings?"
                        className="gp-unsaved-dialog"
                        busy={deleting}
                        onCancel={() => setConfirming(false)}
                        showCloseButton
                        closeLabel="Close confirmation"
                        initialFocus="cancel"
                        descriptionId="submission-delete-description"
                        closeOnBackdrop
                    >
                        <p
                            className="gp-unsaved-description"
                            id="submission-delete-description"
                        >
                            {targets.length}{" "}
                            {targets.length === 1 ? "booking" : "bookings"}{" "}
                            selected. This action cannot be undone.
                        </p>
                        {deleteError && (
                            <Feedback error message={deleteError} />
                        )}
                        <div className="gp-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                data-dialog-initial-focus
                                disabled={deleting}
                                onClick={() => setConfirming(false)}
                            >
                                Keep bookings
                            </button>
                            <button
                                type="button"
                                className="primary-button gp-remove-confirm-button"
                                disabled={deleting || !targets.length}
                                onClick={() => void removeSelected()}
                            >
                                {deleting ? "Deleting…" : "Delete bookings"}
                            </button>
                        </div>
                    </ProfileDialog>
                </div>
            )}
        </main>
    );
}
