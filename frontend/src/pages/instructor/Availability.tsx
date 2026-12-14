import { useMemo, useState } from "react";
import { formatConsultationTime } from "../../components/BookingConsultationInfo";
import { Icon } from "../../components/Icon";
import {
    PERIODS,
    RANGE_SIZE,
    rangeLabel,
    SlotDates,
} from "../../components/SlotDates";
import { instructorSlotState } from "../../components/slotTiming";
import {
    type ConsultationSlot,
    formatDate,
} from "../../context/StudentDataContext";

export default function Availability({
    slots,
    today,
    now,
    dayClosed,
    locked,
    onChange,
}: {
    slots: ConsultationSlot[];
    today: string;
    now: number;
    dayClosed: boolean | null;
    locked: boolean;
    onChange: (slot: ConsultationSlot) => void;
}) {
    const [requested, setRequested] = useState("");
    const schedule = useMemo(
        () =>
            slots
                .filter((slot) => slot.date >= today)
                .sort((a, b) =>
                    (a.date + a.startTime).localeCompare(b.date + b.startTime),
                ),
        [slots, today],
    );
    const dates = [...new Set(schedule.map((slot) => slot.date))];
    if (!dates.length)
        return (
            <section className="panel instructor-panel">
                {locked
                    ? "Schedule unavailable."
                    : "No upcoming consultation slots."}
            </section>
        );
    const date = dates.includes(requested) ? requested : dates[0];
    const start = Math.floor(dates.indexOf(date) / RANGE_SIZE) * RANGE_SIZE;
    const page = dates.slice(start, start + RANGE_SIZE);
    const rows = schedule.filter((slot) => slot.date === date);
    function renderSlot(slot: ConsultationSlot) {
        const state = instructorSlotState(slot, today, dayClosed, now);
        const canChange = state === "Available" || state === "Closed";
        const time = formatConsultationTime(slot.startTime, slot.endTime);
        return (
            <li key={slot.id} className="availability-row" data-state={state}>
                <div>
                    <strong>{time}</strong>
                    <span>{state}</span>
                </div>
                {canChange && (
                    <button
                        type="button"
                        role="switch"
                        aria-label={"Accept bookings for " + time}
                        aria-checked={slot.isOpen}
                        disabled={locked}
                        onClick={() => onChange(slot)}
                    />
                )}
            </li>
        );
    }
    return (
        <section className="panel slot-picker" aria-label="Manage availability">
            <div className="schedule-toolbar">
                <h2 aria-live="polite">
                    {rangeLabel(page[0], page[page.length - 1])}
                </h2>
                <div className="schedule-actions">
                    <button
                        type="button"
                        aria-label="Previous dates"
                        disabled={start === 0}
                        onClick={() => setRequested(dates[start - RANGE_SIZE])}
                    >
                        <span className="rotate-180">
                            <Icon name="chevron" size={17} />
                        </span>
                    </button>
                    <button
                        type="button"
                        aria-label="Next dates"
                        disabled={start + RANGE_SIZE >= dates.length}
                        onClick={() => setRequested(dates[start + RANGE_SIZE])}
                    >
                        <Icon name="chevron" size={17} />
                    </button>
                </div>
            </div>
            <SlotDates
                dates={page}
                todayKey={today}
                selectedDate={date}
                onSelect={setRequested}
            />
            <h2 className="schedule-heading">
                {formatDate(date, { weekday: "long", month: "long" })}
            </h2>
            {date === today && dayClosed && (
                <p className="session-hint">
                    Consultations ended for today. Reopen today to manage
                    remaining slots, or select a future date.
                </p>
            )}
            <div className="schedule-periods">
                {PERIODS.map(({ label, from, to }) => {
                    const period = rows.filter(
                        (slot) => slot.startTime >= from && slot.startTime < to,
                    );
                    return (
                        <section key={label}>
                            <h3 className="slot-column-header">{label}</h3>
                            {period.length ? (
                                <ul>{period.map(renderSlot)}</ul>
                            ) : (
                                <p>No scheduled slots.</p>
                            )}
                        </section>
                    );
                })}
            </div>
        </section>
    );
}
