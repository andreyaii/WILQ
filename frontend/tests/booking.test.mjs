import assert from "node:assert/strict";
import test from "node:test";
import { deleteBatch } from "../src/context/bookingDeletion.ts";
import {
    bookingStatus,
    nasBookingStatus,
} from "../src/context/bookingStatus.ts";

for (const [result, student, nas] of [
    [null, "Pending", "Pending"],
    ["VALID", "Approved", "Valid"],
    ["INVALID", "Rejected", "Invalid"],
    ["DUPLICATE", "Rejected", "Invalid"],
    ["FAKE", "Rejected", "Invalid"],
]) {
    test(`student and NAS status for ${result ?? "unreviewed"}`, () => {
        const status = bookingStatus("Approved", result);
        assert.equal(status, student);
        assert.equal(nasBookingStatus(status), nas);
        for (const terminal of ["Cancelled", "Completed", "No Show"]) {
            assert.equal(bookingStatus(terminal, result), terminal);
            assert.equal(
                nasBookingStatus(bookingStatus(terminal, result)),
                terminal,
            );
        }
    });
}

const cancelled = {
    reference: "A",
    operationalStatus: "Cancelled",
    status: "Cancelled",
};
const invalid = {
    reference: "B",
    operationalStatus: "Approved",
    status: "Rejected",
};

test("a refusal does not stop the batch, and lost responses are reconciled", async () => {
    let rows = [cancelled, invalid, { ...invalid, reference: "C" }];
    const sent = [];
    const result = await deleteBatch(
        ["A", "B", "C", "A"],
        async () => rows,
        async (row) => {
            sent.push(row.reference);
            if (row === invalid) throw new Error("Refused");
            rows = rows.filter((item) => item !== row);
            if (row === cancelled) throw new Error("Lost response");
        },
    );
    assert.deepEqual(sent, ["A", "B", "C"]);
    assert.deepEqual(result, {
        deleted: ["A", "C"],
        remaining: ["B"],
        refreshed: true,
    });
});

test("failed refresh keeps only unresolved selections and retry checks current eligibility", async () => {
    let rows = [cancelled, invalid];
    let offline = false;
    const refresh = async () => {
        if (offline) throw new Error("Offline");
        return rows;
    };
    const sent = [];
    const remove = async (row) => {
        sent.push(row.reference);
        if (row === invalid) {
            offline = true;
            throw new Error("Unknown outcome");
        }
    };
    const result = await deleteBatch(["A", "B"], refresh, remove);
    assert.deepEqual(result, {
        deleted: ["A"],
        remaining: ["B"],
        refreshed: false,
    });
    await assert.rejects(
        deleteBatch(result.remaining, refresh, remove),
        /Offline/,
    );
    offline = false;
    rows = [{ ...invalid, status: "Approved" }];
    await deleteBatch(result.remaining, refresh, remove);
    rows = [];
    const retry = await deleteBatch(result.remaining, refresh, remove);
    assert.deepEqual(retry.deleted, []);
    assert.deepEqual(sent, ["A", "B"]);
});
