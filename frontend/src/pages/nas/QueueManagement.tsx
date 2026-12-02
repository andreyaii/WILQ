import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import { type NasBooking, useNasData } from "../../context/NasDataContext.tsx";
import {
    BookingReviewModal,
    formatNasDate,
    formatNasTime,
} from "./NasComponents.tsx";

export default function QueueManagement() {
    const { bookings, reorderBookings } = useNasData();
    const [reviewReference, setReviewReference] = useState<string | null>(null);
    const [dragReference, setDragReference] = useState<string | null>(null);
    const [movingReference, setMovingReference] = useState<string | null>(null);
    const [queueError, setQueueError] = useState("");
    const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
    const previousPositions = useRef<Map<string, number> | null>(null);
    const queue = useMemo(
        () =>
            bookings
                .filter(
                    (booking) =>
                        booking.status === "Valid",
                )
                .sort((left, right) => left.queueOrder - right.queueOrder),
        [bookings],
    );
    const reviewBooking =
        bookings.find((booking) => booking.reference === reviewReference) ??
        null;

    useLayoutEffect(() => {
        const previous = previousPositions.current;
        if (!previous) return;
        previousPositions.current = null;

        const movedRows: HTMLTableRowElement[] = [];
        for (const [reference, row] of rowRefs.current) {
            const previousTop = previous.get(reference);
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
        const timeout = window.setTimeout(
            () => setMovingReference(null),
            750,
        );

        return () => {
            window.cancelAnimationFrame(animationFrame);
            window.clearTimeout(timeout);
        };
    }, [queue]);

    const reorder = async (
        sourceReference: string,
        targetReference: string,
    ) => {
        setQueueError("");
        if (sourceReference === targetReference) return;
        const sourceIndex = queue.findIndex(
            (booking) => booking.reference === sourceReference,
        );
        const targetIndex = queue.findIndex(
            (booking) => booking.reference === targetReference,
        );
        if (sourceIndex < 0 || targetIndex < 0) return;
        previousPositions.current = new Map(
            [...rowRefs.current].map(([reference, row]) => [
                reference,
                row.getBoundingClientRect().top,
            ]),
        );
        setMovingReference(sourceReference);
        try {
            await reorderBookings(sourceReference, targetReference);
        } catch (error) {
            setMovingReference(null);
            setQueueError(
                error instanceof Error
                    ? error.message
                    : "The queue order could not be saved.",
            );
        }
    };

    const moveQueue = (booking: NasBooking, direction: -1 | 1) => {
        const index = queue.findIndex(
            (item) => item.reference === booking.reference,
        );
        const target = queue[index + direction];
        if (!target) return;
        void reorder(booking.reference, target.reference);
    };
    const dropOn = (sourceReference: string, targetReference: string) => {
        void reorder(sourceReference, targetReference);
        setDragReference(null);
    };

    return (
        <main className="student-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Queue operations</span>
                    <h1>Consultation queue</h1>
                    <p>
                        Monitor queue order and identify invalid or suspicious
                        entries.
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
                        <strong>{queue.length} active entries</strong>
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
                                {queue.map((booking, index) => (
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
                                        draggable
                                        onDragStart={(event) => {
                                            event.dataTransfer.effectAllowed =
                                                "move";
                                            event.dataTransfer.setData(
                                                "text/plain",
                                                booking.reference,
                                            );
                                            setDragReference(booking.reference);
                                        }}
                                        onDragEnd={() => setDragReference(null)}
                                        onDragOver={(event) =>
                                            event.preventDefault()
                                        }
                                        onDrop={(event) => {
                                            event.preventDefault();
                                            const sourceReference =
                                                event.dataTransfer.getData(
                                                    "text/plain",
                                                ) || dragReference;
                                            if (sourceReference)
                                                dropOn(
                                                    sourceReference,
                                                    booking.reference,
                                                );
                                        }}
                                        className={[
                                            dragReference === booking.reference
                                                ? "nas-queue-moving"
                                                : "",
                                            movingReference ===
                                            booking.reference
                                                ? "nas-queue-shifted"
                                                : "",
                                        ]
                                            .filter(Boolean)
                                            .join(" ")}
                                    >
                                        <td>
                                            <span
                                                className={
                                                    "nas-position " +
                                                    (index === 0 ? "first" : "")
                                                }
                                            >
                                                {index + 1}
                                            </span>
                                        </td>
                                        <td>
                                            <strong>{booking.groupName}</strong>
                                            <span>
                                                {booking.program} ·{" "}
                                                {booking.section}
                                            </span>
                                        </td>
                                        <td>
                                            <strong>{booking.reference}</strong>
                                            <span>{booking.purpose}</span>
                                        </td>
                                        <td>
                                            <strong>
                                                {formatNasDate(booking.date)}
                                            </strong>
                                            <span>
                                                {formatNasTime(
                                                    booking.startTime,
                                                )}
                                                –
                                                {formatNasTime(booking.endTime)}
                                            </span>
                                        </td>
                                        <td className="nas-queue-status-cell">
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
                                        </td>
                                        <td>
                                            <div className="nas-table-actions">
                                                <button
                                                    type="button"
                                                    className="icon-action"
                                                    aria-label="Move up"
                                                    disabled={index === 0}
                                                    onClick={() =>
                                                        moveQueue(booking, -1)
                                                    }
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-action"
                                                    aria-label="Move down"
                                                    disabled={
                                                        index ===
                                                        queue.length - 1
                                                    }
                                                    onClick={() =>
                                                        moveQueue(booking, 1)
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
                        <p>Valid submitted bookings will appear here.</p>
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
