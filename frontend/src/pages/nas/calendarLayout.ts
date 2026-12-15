type TimedBooking = {
    date: string;
    startTime: string;
    endTime: string;
};

type PositionedBooking<T> = {
    booking: T;
    lane: number;
    laneCount: number;
    startMinutes: number;
    endMinutes: number;
};

function timeInMinutes(value: string) {
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
}

export function layoutCalendarEvents<T extends TimedBooking>(
    bookings: readonly T[],
    date: string,
): PositionedBooking<T>[] {
    const dayBookings = bookings
        .filter((booking) => booking.date === date)
        .map((booking) => ({
            booking,
            startMinutes: timeInMinutes(booking.startTime),
            endMinutes: timeInMinutes(booking.endTime),
            lane: 0,
        }))
        .sort(
            (left, right) =>
                left.startMinutes - right.startMinutes ||
                right.endMinutes - left.endMinutes,
        );

    const positioned: PositionedBooking<T>[] = [];
    let overlapGroup: typeof dayBookings = [];
    let groupEnd = Number.NEGATIVE_INFINITY;

    const flushGroup = () => {
        const laneEnds: number[] = [];
        for (const event of overlapGroup) {
            let lane = laneEnds.findIndex(
                (endMinutes) => endMinutes <= event.startMinutes,
            );
            if (lane === -1) lane = laneEnds.length;
            laneEnds[lane] = event.endMinutes;
            event.lane = lane;
        }

        const laneCount = laneEnds.length;
        for (const event of overlapGroup) {
            positioned.push({
                booking: event.booking,
                lane: event.lane,
                laneCount,
                startMinutes: event.startMinutes,
                endMinutes: event.endMinutes,
            });
        }
        overlapGroup = [];
        groupEnd = Number.NEGATIVE_INFINITY;
    };

    for (const event of dayBookings) {
        if (overlapGroup.length && event.startMinutes >= groupEnd)
            flushGroup();
        overlapGroup.push(event);
        groupEnd = Math.max(groupEnd, event.endMinutes);
    }
    flushGroup();

    return positioned;
}
