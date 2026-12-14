import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { formatConsultationTime } from "../../components/BookingConsultationInfo";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import { manilaDateKey } from "../../components/slotAvailability.ts";
import { type NasBooking, useNasData } from "../../context/NasDataContext.tsx";
import { useStudentData } from "../../context/StudentDataContext";
import { Feedback, ProfileDialog } from "../common/ProfileDialogs";
import { useFeedback } from "../common/ProfileForm";
import { BookingReviewModal, BookingSuccessToast } from "./NasComponents.tsx";

function scheduledTime(booking: NasBooking) {
    return formatConsultationTime(
        booking.scheduledStartTime,
        booking.scheduledEndTime,
    );
}

export default function QueueManagement() {
    const navigate = useNavigate();
    const { bookings, swapBookingSlots, isInitialLoading } = useNasData();
    const { bookings: sourceBookings, loadError, isLoading } = useStudentData();
    const [success, setSuccess] = useFeedback(3000);
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const [movingReference, setMovingReference] = useState<string | null>(null);
    const [pendingSwap, setPendingSwap] = useState<
        [NasBooking, NasBooking] | null
    >(null);
    const swapInFlight = useRef(false);
    const [queueError, setQueueError] = useState("");
    const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
    const previousPositions = useRef<Map<string, number> | null>(null);
    const todayKey = manilaDateKey();
    const queueGroups = useMemo(() => {
        const grouped = new Map<string, NasBooking[]>();
        for (const booking of bookings) {
            if (
                booking.status !== "Valid" ||
                booking.carryForward ||
                booking.scheduledDate !== todayKey
            )
                continue;
            const rows = grouped.get(booking.instructor) ?? [];
            rows.push(booking);
            grouped.set(booking.instructor, rows);
        }
        return [...grouped.entries()]
            .map(([instructor, rows]) => ({
                instructor,
                bookings: rows.sort(
                    (left, right) =>
                        left.scheduledStartTime.localeCompare(
                            right.scheduledStartTime,
                        ) || left.reference.localeCompare(right.reference),
                ),
            }))
            .sort((left, right) =>
                left.instructor.localeCompare(right.instructor),
            );
    }, [bookings, todayKey]);
    const queue = useMemo(
        () => queueGroups.flatMap((group) => group.bookings),
        [queueGroups],
    );
    const eligibleSlots = useMemo(() => {
        const slots = new Map<string, string>();
        for (const booking of sourceBookings) {
            if (
                booking.operationalStatus === "Approved" &&
                booking.reviewResult === "VALID"
            )
                slots.set(booking.reference, booking.slotId);
        }
        return slots;
    }, [sourceBookings]);
    const reviewBooking =
        bookings.find((booking) => booking.reference === reviewReference) ??
        null;

    useLayoutEffect(() => {
        const previous = previousPositions.current;
        if (!previous) return;
        previousPositions.current = null;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        for (const booking of queue) {
            const row = rowRefs.current.get(booking.reference);
            const previousTop = previous.get(booking.reference);
            if (!row || previousTop === undefined) continue;
            const offset = previousTop - row.getBoundingClientRect().top;
            if (offset)
                row.animate(
                    [
                        { transform: `translateY(${offset}px)` },
                        { transform: "none" },
                    ],
                    { duration: 250, easing: "ease-out" },
                );
        }
    }, [queue]);

    const busy = movingReference !== null;
    const swapChanged =
        pendingSwap !== null && !busy && !isCurrentSwap(...pendingSwap);

    function isCurrentSwap(source: NasBooking, target: NasBooking) {
        const rows = queueGroups.find(
            (group) => group.instructor === source.instructor,
        )?.bookings;
        if (!rows || !canSwap(source, target)) return false;
        const positions = [source, target].map((original) =>
            rows.findIndex(
                (row) =>
                    row.reference === original.reference &&
                    row.groupName === original.groupName &&
                    row.scheduledDate === original.scheduledDate &&
                    row.scheduledStartTime === original.scheduledStartTime &&
                    row.scheduledEndTime === original.scheduledEndTime,
            ),
        );
        return (
            positions.every((index) => index >= 0) &&
            Math.abs(positions[0] - positions[1]) === 1
        );
    }

    const confirmSwap = async () => {
        if (!pendingSwap || swapInFlight.current || swapChanged) return;
        const [source, target] = pendingSwap;
        swapInFlight.current = true;
        setQueueError("");
        setSuccess("");
        previousPositions.current = new Map(
            [...rowRefs.current].map(([reference, row]) => [
                reference,
                row.getBoundingClientRect().top,
            ]),
        );
        setMovingReference(source.reference);
        try {
            await swapBookingSlots(source.reference, target.reference);
            setPendingSwap(null);
            setSuccess("Consultation schedules swapped.");
            // The original arrow may be disabled at the new queue boundary.
            requestAnimationFrame(() => {
                if (document.activeElement === document.body)
                    rowRefs.current
                        .get(source.reference)
                        ?.querySelector<HTMLButtonElement>(".view-button")
                        ?.focus();
            });
        } catch (error) {
            setQueueError(
                error instanceof Error
                    ? error.message
                    : "The scheduled time slots could not be swapped.",
            );
        } finally {
            swapInFlight.current = false;
            previousPositions.current = null;
            setMovingReference(null);
        }
    };

    function canSwap(source: NasBooking, target: NasBooking) {
        return (
            source.reference !== target.reference &&
            source.instructor === target.instructor &&
            source.scheduledDate === target.scheduledDate &&
            eligibleSlots.has(source.reference) &&
            eligibleSlots.has(target.reference) &&
            eligibleSlots.get(source.reference) !==
                eligibleSlots.get(target.reference)
        );
    }

    function swapControls(rows: NasBooking[], index: number) {
        const booking = rows[index];
        return [-1, 1].map((direction) => {
            const target = rows[index + direction];
            const available = target && canSwap(booking, target);
            const move = direction === -1 ? "up" : "down";
            const label = available
                ? `Move ${booking.groupName} ${move}: exchange ${scheduledTime(booking)} with ${target.groupName} (${scheduledTime(target)})`
                : `Cannot move ${booking.groupName} ${move}`;
            return (
                <button
                    key={direction}
                    type="button"
                    className="icon-action"
                    aria-label={label}
                    title={label}
                    aria-haspopup="dialog"
                    disabled={!available || busy}
                    onClick={() => {
                        setQueueError("");
                        setPendingSwap([booking, target]);
                    }}
                >
                    <Icon name="arrow" size={16} />
                </button>
            );
        });
    }

    if (isInitialLoading || (isLoading && !queue.length && !loadError))
        return <PageSkeleton kind="queue" />;

    return (
        <main className="student-page my-bookings nas-queue">
            <header className="page-header">
                <div>
                    <h1>Consultation queue</h1>
                    <p>Monitor and manage today's consultation order.</p>
                </div>
            </header>
            <BookingSuccessToast message={success} />
            {(!loadError || queue.length > 0) && (
                <section
                    className="panel nas-queue-panel"
                    aria-labelledby="queue-title"
                >
                    <div className="nas-queue-heading">
                        <h2 id="queue-title">Today's queue</h2>
                        <span>
                            {queue.length}{" "}
                            {queue.length === 1 ? "booking" : "bookings"}
                        </span>
                    </div>
                    {queue.length ? (
                        <div className="table-scroll">
                            <table aria-labelledby="queue-title">
                                <thead>
                                    <tr>
                                        <th>Position</th>
                                        <th>Student group</th>
                                        <th>Consultation time</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                {queueGroups.map((group) => (
                                    <tbody key={group.instructor}>
                                        <tr className="nas-queue-instructor-row">
                                            <th colSpan={5} scope="rowgroup">
                                                {group.instructor}
                                            </th>
                                        </tr>
                                        {group.bookings.map(
                                            (booking, index) => (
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
                                                        movingReference ===
                                                        booking.reference
                                                            ? "nas-queue-shifted"
                                                            : ""
                                                    }
                                                >
                                                    <td>
                                                        <span
                                                            className={
                                                                index === 0
                                                                    ? "nas-position first"
                                                                    : "nas-position"
                                                            }
                                                        >
                                                            {index + 1}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <strong>
                                                            {booking.groupName}
                                                        </strong>
                                                        {booking.groupCode && (
                                                            <span>
                                                                {
                                                                    booking.groupCode
                                                                }
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        {scheduledTime(booking)}
                                                    </td>
                                                    <td className="status-cell">
                                                        <span
                                                            className={
                                                                "status nas-queue-state state-" +
                                                                booking.queueStatus
                                                                    .toLowerCase()
                                                                    .replace(
                                                                        " ",
                                                                        "-",
                                                                    )
                                                            }
                                                        >
                                                            {
                                                                booking.queueStatus
                                                            }
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <div className="nas-table-actions">
                                                            {swapControls(
                                                                group.bookings,
                                                                index,
                                                            )}
                                                            <button
                                                                type="button"
                                                                className="view-button"
                                                                aria-label={`Review booking for ${booking.groupName}`}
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
                                                        </div>
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                ))}
                            </table>
                        </div>
                    ) : (
                        <div className="nas-queue-empty">
                            <Icon name="users" size={22} />
                            <p>No valid bookings scheduled for today.</p>
                        </div>
                    )}
                </section>
            )}
            {pendingSwap && (
                <div className="group-profile nas-dialog-host">
                    <ProfileDialog
                        title="Swap consultation schedules?"
                        className="nas-swap-dialog"
                        descriptionId="swap-description"
                        busy={busy}
                        initialFocus="cancel"
                        closeOnBackdrop
                        onCancel={() => setPendingSwap(null)}
                    >
                        <p id="swap-description">
                            Both groups will exchange their assigned
                            consultation times.
                        </p>
                        {pendingSwap.map((booking, index) => (
                            <section
                                key={booking.reference}
                                className="verification-group"
                            >
                                <h3>{booking.groupName}</h3>
                                <dl className="submission-facts">
                                    <div>
                                        <dt>Current time</dt>
                                        <dd>{scheduledTime(booking)}</dd>
                                    </div>
                                    <div>
                                        <dt>New time</dt>
                                        <dd>
                                            {scheduledTime(
                                                pendingSwap[1 - index],
                                            )}
                                        </dd>
                                    </div>
                                </dl>
                            </section>
                        ))}
                        {(swapChanged || queueError) && (
                            <Feedback
                                error
                                message={
                                    swapChanged
                                        ? "The queue has changed. Cancel and select the bookings again."
                                        : queueError
                                }
                            />
                        )}
                        <div className="gp-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                data-dialog-initial-focus
                                disabled={busy}
                                onClick={() => setPendingSwap(null)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="primary-button"
                                disabled={busy || swapChanged}
                                onClick={confirmSwap}
                            >
                                {busy ? "Swapping..." : "Confirm swap"}
                            </button>
                        </div>
                    </ProfileDialog>
                </div>
            )}
            {reviewBooking && (
                <BookingReviewModal
                    booking={reviewBooking}
                    onClose={() => setReviewReference(null)}
                    onReviewed={() =>
                        navigate(
                            `/nas/bookings?highlight=${encodeURIComponent(reviewBooking.reference)}`,
                        )
                    }
                />
            )}
        </main>
    );
}
