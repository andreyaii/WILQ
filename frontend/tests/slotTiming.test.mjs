import assert from "node:assert/strict";
import test from "node:test";
import {
    availableSlotIds,
    instructorSlotState,
    manilaDateKey,
    slotHasPassed,
} from "../src/components/slotTiming.ts";

const now = Date.parse("2030-05-05T16:15:00Z");
const today = "2030-05-06";
const period = { date: today, startTime: "00:30", capacity: 1, isOpen: true };

test("Manila midnight and exact start time determine expiration", () => {
    assert.equal(manilaDateKey(now), today);
    assert.equal(manilaDateKey(now - 16 * 60000), "2030-05-05");
    assert.equal(slotHasPassed(period, now), false);
    assert.equal(slotHasPassed(period, now + 15 * 60000), true);
    assert.equal(
        slotHasPassed({ ...period, startTime: "00:15:01" }, now),
        false,
    );
    assert.equal(
        slotHasPassed(
            { ...period, date: "2030-05-05", startTime: "23:59" },
            now,
        ),
        true,
    );
});

test("a closure affects only today's unelapsed slots and reopening respects reservations", () => {
    const state = (changes, closed) =>
        instructorSlotState({ ...period, ...changes }, today, closed, now);
    assert.equal(state({}, true), "Day closed");
    assert.equal(state({}, null), "Status unavailable");
    assert.equal(state({}, false), "Available");
    assert.equal(state({ capacity: 0 }, false), "Booked");
    assert.equal(state({ isOpen: false, capacity: 0 }, false), "Closed");
    assert.equal(state({ startTime: "00:15" }, true), "Time passed");
    assert.equal(state({ startTime: "00:15" }, false), "Time passed");
    assert.equal(state({ date: "2030-05-07" }, true), "Available");
    assert.equal(state({ date: "2030-05-07" }, null), "Available");
});

test("students can select only open, unreserved future starts including today", () => {
    const slot = {
        date: today,
        startTime: "00:30:00",
        capacity: 1,
        open: true,
    };
    assert.deepEqual(
        [
            ...availableSlotIds(
                [
                    { ...slot, id: 1 },
                    { ...slot, id: 2, capacity: 0 },
                    { ...slot, id: 3, open: false },
                    { ...slot, id: 4, startTime: "00:15:00" },
                    { ...slot, id: 5, date: "2030-05-07" },
                ],
                now,
            ),
        ],
        ["1", "5"],
    );
});
