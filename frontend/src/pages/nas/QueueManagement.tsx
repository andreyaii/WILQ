import {
    Fragment,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useNavigate } from "react-router";
import { Icon } from "../../components/Icon.tsx";
import PageSkeleton from "../../components/PageSkeleton.tsx";
import { manilaDateKey } from "../../components/slotAvailability.ts";
import { type NasBooking, useNasData } from "../../context/NasDataContext.tsx";
import {
    BookingReviewModal,
    formatNasDate,
    formatNasTime,
} from "./NasComponents.tsx";

export default function QueueManagement() {
    const navigate = useNavigate();
    const { bookings, swapBookingSlots, isInitialLoading } = useNasData();
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const [movingReference, setMovingReference] = useState<string | null>(null);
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
    const reviewBooking =
        bookings.find((booking) => booking.reference === reviewReference) ??
        null;

    useLayoutEffect(() => {
        const previous = previousPositions.current;
        if (!previous) return;
        previousPositions.current = null;

        const movedRows: HTMLTableRowElement[] = [];
        for (const booking of queue) {
            const row = rowRefs.current.get(booking.reference);
            if (!row) continue;
            const previousTop = previous.get(booking.reference);
            if (previousTop === undefined) continue;
            const offset = previousTop - row.getBoundingClientRect().top;
            if (!offset) continue;
            row.style.transition = "none";
            row.style.transform = `translateY(${offset}px)`;
            movedRows.push(row);
        }

        if (!movedRows.length) {
            setMovingReference(null);
            return;
        }

        void movedRows[0].getBoundingClientRect();
        const animationFrame = window.requestAnimationFrame(() => {
            for (const row of movedRows) {
                row.style.transition =
                    "transform 720ms cubic-bezier(0.22, 0.61, 0.36, 1)";
                row.style.transform = "";
            }
        });
        const timeout = window.setTimeout(() => setMovingReference(null), 750);

        return () => {
            window.cancelAnimationFrame(animationFrame);
            window.clearTimeout(timeout);
        };
    }, [queue]);

    const swap = async (source: NasBooking, target: NasBooking) => {
        setQueueError("");
        if (
            source.reference === target.reference ||
            source.instructor !== target.instructor ||
            source.scheduledDate !== target.scheduledDate
        )
            return;
        previousPositions.current = new Map(
            [...rowRefs.current].map(([reference, row]) => [
                reference,
                row.getBoundingClientRect().top,
            ]),
        );
        setMovingReference(source.reference);
        try {
            await swapBookingSlots(source.reference, target.reference);
        } catch (error) {
            previousPositions.current = null;
            setMovingReference(null);
            setQueueError(
                error instanceof Error
                    ? error.message
                    : "The scheduled time slots could not be swapped.",
            );
        }
    };

    const moveQueue = (booking: NasBooking, direction: -1 | 1) => {
        const group = queueGroups.find(
            (item) => item.instructor === booking.instructor,
        );
        const index =
            group?.bookings.findIndex(
                (item) => item.reference === booking.reference,
            ) ?? -1;
        const target = group?.bookings[index + direction];
        if (!target) return;
        void swap(booking, target);
    };

    if (isInitialLoading) return <PageSkeleton kind="queue" />;

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Queue operations</span>
                    <h1>Consultation queue</h1>
                    <p>
                        Bookings are ordered by scheduled time for each
                        instructor. Swapping positions also swaps the groups’
                        assigned time slots.
                    </p>
                </div>
            </div>
            {queueError && (
                <div className="form-error" role="alert">
                    {queueError}
                </div>
            )}
            <section className="panel nas-queue-panel">
                <div className="nas-queue-heading">
                    <div>
                        <span>Centralized consultation queue</span>
                        <strong>{queue.length} bookings today</strong>
                    </div>
                    <div className="nas-queue-legend">
                        <span>
                            <i className="legend-next" />
                            Next
                        </span>
                        <span>
                            <i className="legend-waiting" />
                            Waiting
                        </span>
                        <span>
                            <i className="legend-progress" />
                            In progress
                        </span>
                    </div>
                </div>
                {queue.length > 0 ? (
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Position</th>
                                    <th>Student group</th>
                                    <th>Booking reference</th>
                                    <th>Consultation schedule</th>
                                    <th className="nas-queue-status-heading">
                                        Queue status
                                    </th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {queueGroups.map((group) => (
                                    <Fragment key={group.instructor}>
                                        <tr className="nas-queue-instructor-row">
                                            <th colSpan={6} scope="rowgroup">
                                                {group.instructor} queue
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
                                                                "nas-position " +
                                                                (index === 0
                                                                    ? "first"
                                                                    : "")
                                                            }
                                                        >
                                                            {index + 1}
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
                                                            {booking.reference}
                                                        </strong>
                                                        <span>
                                                            {booking.purpose}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <strong>
                                                            {formatNasDate(
                                                                booking.scheduledDate,
                                                            )}
                                                        </strong>
                                                        <span>
                                                            {formatNasTime(
                                                                booking.scheduledStartTime,
                                                            )}
                                                            –
                                                            {formatNasTime(
                                                                booking.scheduledEndTime,
                                                            )}
                                                        </span>
                                                    </td>
                                                    <td className="nas-queue-status-cell">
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
                                                            <button
                                                                type="button"
                                                                className="icon-action"
                                                                aria-label={`Swap ${booking.groupName} with the previous scheduled group`}
                                                                title="Swap assigned time slots with the previous group"
                                                                disabled={
                                                                    movingReference !==
                                                                        null ||
                                                                    index === 0
                                                                }
                                                                onClick={() =>
                                                                    moveQueue(
                                                                        booking,
                                                                        -1,
                                                                    )
                                                                }
                                                            >
                                                                ↑
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="icon-action"
                                                                aria-label={`Swap ${booking.groupName} with the next scheduled group`}
                                                                title="Swap assigned time slots with the next group"
                                                                disabled={
                                                                    movingReference !==
                                                                        null ||
                                                                    index ===
                                                                        group
                                                                            .bookings
                                                                            .length -
                                                                            1
                                                                }
                                                                onClick={() =>
                                                                    moveQueue(
                                                                        booking,
                                                                        1,
                                                                    )
                                                                }
                                                            >
                                                                ↓
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="view-button"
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
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="empty-state panel-empty">
                        <div className="empty-state-icon">
                            <Icon name="users" size={23} />
                        </div>
                        <h2>The queue is empty</h2>
                        <p>
                            Valid bookings scheduled for today will appear here.
                        </p>
                    </div>
                )}
            </section>
            {reviewBooking && (
                <BookingReviewModal
                    booking={reviewBooking}
                    onClose={() => setReviewReference(null)}
                    onReviewed={(status) =>
                        navigate(
                            `/nas/bookings?highlight=${encodeURIComponent(reviewBooking.reference)}&reviewed=${status}`,
                        )
                    }
                />
            )}
        </main>
    );
}
