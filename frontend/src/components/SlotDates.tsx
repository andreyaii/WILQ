import { formatDate } from "../context/StudentDataContext";
export const RANGE_SIZE = 8;
export const PERIODS = [
    { label: "Morning", from: "00:00", to: "12:00" },
    { label: "Afternoon", from: "12:00", to: "18:00" },
    { label: "Evening", from: "18:00", to: "24:00" },
] as const;

function dateLabel(date: string) {
    const value = new Date(`${date}T00:00:00`);
    return {
        weekday: value.toLocaleDateString("en-PH", { weekday: "short" }),
        day: value.getDate(),
    };
}

export function rangeLabel(first: string, last: string) {
    const month = (date: string, year: boolean) =>
        new Date(date + "T00:00:00").toLocaleDateString("en-PH", {
            month: "long",
            year: year ? "numeric" : undefined,
        });
    if (first.slice(0, 7) === last.slice(0, 7)) return month(first, true);
    return (
        month(first, first.slice(0, 4) !== last.slice(0, 4)) +
        " – " +
        month(last, true)
    );
}

export function SlotDates({
    dates,
    todayKey,
    selectedDate,
    dateIsAvailable,
    checking,
    onSelect,
}: {
    dates: string[];
    todayKey: string;
    selectedDate: string;
    dateIsAvailable?: (date: string) => boolean;
    checking?: boolean;
    onSelect: (date: string) => void;
}) {
    return (
        <div
            className="schedule-dates"
            role="group"
            aria-label="Consultation dates"
        >
            {dates.map((date) => {
                const { weekday, day } = dateLabel(date);
                const enabled = dateIsAvailable?.(date) ?? true;
                const reason =
                    date < todayKey
                        ? "Past date"
                        : "No available consultation times";
                return (
                    <button
                        key={date}
                        type="button"
                        disabled={!enabled || checking}
                        aria-current={date === todayKey ? "date" : undefined}
                        aria-pressed={date === selectedDate}
                        aria-label={
                            formatDate(date, {
                                weekday: "long",
                            }) + (enabled ? "" : ", " + reason)
                        }
                        title={enabled ? undefined : reason}
                        data-past={date < todayKey}
                        onClick={() => onSelect(date)}
                    >
                        <span>{weekday}</span>
                        <strong>{day}</strong>
                    </button>
                );
            })}
        </div>
    );
}
