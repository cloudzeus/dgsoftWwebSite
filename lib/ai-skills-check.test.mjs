// Run: node --test lib/ai-skills-check.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { activityRule, categoryIndex, evaluate, hasClosedYear, minTrainees } from "./ai-skills-check.ts";
import { parseGemi, validAfm } from "./afm/core.ts";

const company = { aade: "ok", gemi: "ok", name: "X", legalForm: "ΙΚΕ", city: null, since: "2015-03-01", aadeActive: true, gemiNumber: "1", gemiActive: true, gemiStatus: null, gemiSince: null, activities: [{ code: "62102000", text: "", main: true }] };
const fine = { kad: "62102000", eme: "3-10", paid: "yes", train: "3", size: "no", minimis: "none", applied: "no", linked: "no", funded: "no", bankrupt: "no" };

test("a clean company passes", () => assert.deepEqual(evaluate(fine, company, 2), { state: "good", blocks: [], checks: [] }));
test("each exclusion blocks", () => {
  for (const [change, reason] of [[{ eme: "<1" }, "noStaff"], [{ eme: "250+" }, "large"], [{ size: "yes" }, "large"], [{ minimis: "300+" }, "minimisFull"], [{ applied: "yes" }, "applied"], [{ bankrupt: "yes" }, "bankrupt"], [{ kad: "01110000" }, "activity"]])
    assert.deepEqual(evaluate({ ...fine, ...change }, company, 2).blocks, [reason]);
  assert.deepEqual(evaluate(fine, { ...company, aadeActive: false }, 2).blocks, ["inactive"]);
  assert.deepEqual(evaluate(fine, { ...company, since: "2026-02-01" }, 2).blocks, ["noYear"]);
});
test("unknown is never a pass", () => {
  for (const key of ["kad", "eme", "size", "minimis", "applied", "linked", "funded", "bankrupt"])
    assert.equal(evaluate({ ...fine, [key]: "unknown" }, company, 2).state, "maybe", key);
  assert.equal(evaluate({}, null, null).state, "maybe");
});
test("too few trainees is flagged", () => assert.deepEqual(evaluate({ ...fine, train: "1" }, company, 2).checks, ["trainees"]));
test("without registers the manual answers decide", () => assert.equal(evaluate({ ...fine, year: "yes", activity: "no" }, null, 2).state, "good"));
test("helpers", () => {
  assert.equal(activityRule("1110000"), "excluded");
  assert.equal(activityRule("10711000"), "check");
  assert.equal(hasClosedYear("2026-01-01"), true);
  assert.equal(categoryIndex("10-250"), 2);
  assert.equal(minTrainees(9, 25), 3);
  assert.equal(minTrainees(1, 30), 1);
  assert.equal(validAfm("094019245"), true);
  assert.equal(validAfm("094019246"), false);
});
test("GEMI record as the live API sends it", () => {
  const g = parseGemi({ arGemi: "1", coNameEl: "X", status: { id: 3, descr: "Ενεργή" }, isBranch: false, activities: [
    { activity: { id: "61901000", descr: "old" }, dtTo: "2026-03-01", type: "Κύρια" },
    { activity: { id: "61900000", descr: "new" }, dtTo: null, type: "Κύρια" },
  ] });
  assert.equal(g.active, true);
  assert.deepEqual(g.activities, [{ code: "61900000", text: "new", main: true }]);
  assert.equal(parseGemi({ arGemi: "1", coNameEl: "X", status: { descr: "Διαγραφή" } }).active, false);
});
