// npx tsx --test lib/ai-skills-score.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { AI_SKILLS } from "./ai-skills-content";
import { CRITERIA, CRITERIA_KEYS, GROUPS, num, scoreProposal, scoreStart, type GoalGrades, type Group } from "./ai-skills-score";

const c = { smallest: false, oneYear: false };
const goal = (grade: number): GoalGrades => Object.fromEntries(["s1", "s2", "s3", "s4"].map((k) => [k, { grade, why: "", by: "ai" }]));
const full = { staff: "12", people: "10", hours: "60", eme2024: "10", eme2025: "11", eme2026: "11", fte: "0", ebit: "50.000", interest: "10000", women: "9", womenIn: "6", senior: "1" };
const points = (i: object, k: "a1" | "a2" | "b1" | "b2" | "b3" | "b4" | "g1" | "g2", ctx = c) => scoreProposal({ ...full, ...i }, {}, ctx).rows[k].points;

test("weights add up", () => {
  assert.equal(Object.values(GROUPS).reduce((s, g) => s + g.weight, 0), 100);
  for (const g of Object.keys(GROUPS) as Group[]) assert.equal(CRITERIA_KEYS.filter((k) => CRITERIA[k].group === g).reduce((s, k) => s + CRITERIA[k].weight, 0), 100);
});
test("the total follows the official formula", () => {
  const s = scoreProposal(full, goal(70), c);
  // Α: 83% = 100 and 60 hours = 80. Β: 100->110% = 90, no position 60 and 40, interest x5 = 100. Γ: the call's own example gives 90, 10% gives 80.
  assert.deepEqual(s.groups, { S: [70, 70], A: [90, 90], B: [76, 76], G: [85, 85] });
  assert.deepEqual(s.total, [83.45, 83.45]);
  assert.deepEqual([s.state, s.missing.length], ["pass", 0]);
  assert.equal(scoreProposal(full, goal(35), c).state, "fail", "a weak study fails whatever the total");
});
test("limits of every band", () => {
  for (const [p, v] of [["80", 100], ["79", 90], ["65", 90], ["50", 80], ["35", 70], ["34", 60]] as const) assert.equal(points({ staff: "100", people: p }, "a1"), v, p);
  for (const [h, v] of [["90", 100], ["89", 90], ["75", 90], ["60", 80], ["45", 70], ["44", 60]] as const) assert.equal(points({ hours: h }, "a2"), v, h);
  for (const [e, v] of [["120", 100], ["119", 90], ["105", 80], ["101", 70], ["100", 60], ["99", 40]] as const) assert.equal(points({ eme2024: "", eme2025: "100", eme2026: e }, "b1"), v, e);
  assert.equal(points({ eme2024: "100", eme2025: "120", eme2026: "50" }, "b1"), 100, "the best pair counts");
  assert.equal(points({}, "b1", { ...c, oneYear: true }), 60);
  for (const [f, v] of [["1", 100], ["0,6", 85], ["0,5", 70]] as const) assert.equal(points({ fte: f }, "b2"), v, f);
  for (const [f, v] of [["0,5", 100], ["0,3", 85], ["0,25", 70]] as const) assert.equal(points({ fte: f }, "b2", { ...c, smallest: true }), v, f);
  for (const [edu, exp, v] of [["phd", "24", 100], ["master", "12", 80], ["cert", "0", 60], ["degree", "24", 70]] as const) assert.equal(points({ fte: "1", edu, exp }, "b3"), v);
  for (const [ebit, interest, v] of [["499", "100", 70], ["300", "100", 70], ["100", "100", 50], ["99", "100", 0], ["1", "0", 100], ["0", "0", 0], ["-5", "10", 0]] as const) assert.equal(points({ ebit, interest }, "b4"), v, ebit);
  assert.equal(points({ women: "0" }, "g1"), 50);
  for (const [x, v] of [["3", 100], ["2", 90], ["1", 80], ["0", 50]] as const) assert.equal(points({ senior: x }, "g2"), v);
});
test("what is missing gives a range, never a verdict", () => {
  const s = scoreProposal({ staff: "10", people: "8", hours: "90" }, {}, c);
  assert.equal(s.state, "open");
  assert.ok(s.total[0] < 70 && s.total[1] === 100 && s.missing.includes("s1"));
  assert.equal(points({ senior: "11" }, "g2"), null);
});
test("numbers and the questionnaire", () => {
  assert.deepEqual(["1.234,5", "1.234", "0.5", "0,5", "", "α", "-3"].map(num), [1234.5, 1234, 0.5, 0.5, null, null, -3]);
  const t = AI_SKILLS.el.check;
  const s = scoreStart({ people: 4, hours: 60, founded: "2025-01-01", answers: [[t.q.staff.q, "5"], [t.q.job.q, t.no], [t.q.eme.q, t.eme[1][1]]] });
  assert.deepEqual([s.inputs.staff, s.inputs.people, s.inputs.fte, s.context], ["5", "4", "0", { smallest: true, oneYear: true }]);
});
