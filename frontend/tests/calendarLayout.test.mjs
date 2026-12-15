import assert from "node:assert/strict";
import test from "node:test";
import { layoutCalendarEvents } from "../src/pages/nas/calendarLayout.ts";

const date = "2030-05-06";
const booking = (reference, startTime, endTime, changes = {}) => ({
    reference,
    date,
    startTime,
    endTime,
    groupName: "Consultation group " + reference,
    ...changes,
});

function assertNoVisualCollisions(events) {
    for (let first = 0; first < events.length; first += 1) {
        for (let second = first + 1; second < events.length; second += 1) {
            const left = events[first];
            const right = events[second];
            const overlaps =
                left.startMinutes < right.endMinutes &&
                right.startMinutes < left.endMinutes;
            if (!overlaps) continue;

            assert.ok(
                left.lane + 1 <= right.lane ||
                    right.lane + 1 <= left.lane,
                `${left.booking.reference} and ${right.booking.reference} overlap in time and lane`,
            );
        }
    }
}

test("a single appointment occupies its day column", () => {
    const event = booking("A", "09:00", "10:00");
    assert.deepEqual(layoutCalendarEvents([event], date), [
        {
            booking: event,
            lane: 0,
            laneCount: 1,
            startMinutes: 540,
            endMinutes: 600,
        },
    ]);
});

test("separate times use the same full-width lane", () => {
    const later = booking("B", "11:00", "11:30");
    const earlier = booking("A", "09:00", "09:30");
    const events = layoutCalendarEvents([later, earlier], date);

    assert.deepEqual(
        events.map(({ booking: item, lane, laneCount }) => [
            item.reference,
            lane,
            laneCount,
        ]),
        [
            ["A", 0, 1],
            ["B", 0, 1],
        ],
    );
    assertNoVisualCollisions(events);
});

test("only appointments with overlapping intervals share the column", () => {
    const first = booking("A", "09:00", "10:00");
    const overlapping = booking("B", "09:30", "10:30");
    const adjacent = booking("C", "10:30", "11:00");
    const events = layoutCalendarEvents(
        [first, overlapping, adjacent],
        date,
    );

    assert.deepEqual(
        events.map(({ booking: item, lane, laneCount }) => [
            item.reference,
            lane,
            laneCount,
        ]),
        [
            ["A", 0, 2],
            ["B", 1, 2],
            ["C", 0, 1],
        ],
    );
    assertNoVisualCollisions(events);
});

test("three genuinely overlapping appointments use equal-width lanes", () => {
    const first = booking("A", "09:00", "10:00");
    const second = booking("B", "09:00", "10:00");
    const third = booking("C", "09:00", "10:00");
    const events = layoutCalendarEvents([first, second, third], date);

    assert.deepEqual(
        events.map(({ booking: item, lane, laneCount }) => [
            item.reference,
            lane,
            laneCount,
        ]),
        [
            ["A", 0, 3],
            ["B", 1, 3],
            ["C", 2, 3],
        ],
    );
    assertNoVisualCollisions(events);
});

test("partial overlaps reuse lanes without extending into occupied lanes", () => {
    const long = booking("A", "09:00", "10:30");
    const short = booking("B", "09:30", "10:00");
    const laterOverlap = booking("C", "10:00", "11:00");
    const afterOverlap = booking("D", "11:00", "11:30");
    const events = layoutCalendarEvents(
        [long, short, laterOverlap, afterOverlap],
        date,
    );

    assert.deepEqual(
        events.map(({ booking: item, lane, laneCount }) => [
            item.reference,
            lane,
            laneCount,
        ]),
        [
            ["A", 0, 2],
            ["B", 1, 2],
            ["C", 1, 2],
            ["D", 0, 1],
        ],
    );
    assertNoVisualCollisions(events);
});

test("appointments on different dates are laid out independently", () => {
    const today = booking("A", "09:00", "10:00");
    const tomorrow = booking("B", "09:00", "10:00", {
        date: "2030-05-07",
    });

    assert.deepEqual(
        layoutCalendarEvents([today, tomorrow], date).map(
            ({ booking: item, laneCount }) => [item.reference, laneCount],
        ),
        [["A", 1]],
    );
    assert.deepEqual(
        layoutCalendarEvents([today, tomorrow], "2030-05-07").map(
            ({ booking: item, laneCount }) => [item.reference, laneCount],
        ),
        [["B", 1]],
    );
});

test("long group names are retained in the event data", () => {
    const name =
        "Information Technology students from section three";
    const event = booking("A", "09:00", "10:00", { groupName: name });

    assert.equal(layoutCalendarEvents([event], date)[0].booking.groupName, name);
});
