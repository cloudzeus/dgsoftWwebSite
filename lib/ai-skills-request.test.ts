// @ts-nocheck Run: npx tsx --test lib/ai-skills-request.test.ts
import { mailProgress } from "./mailgun-reporting";
import test from "node:test";
import assert from "node:assert/strict";
import { readRequest } from "./ai-skills-request";
import { customerEmail, newsletterHtml, teamEmail } from "./ai-skills-emails";
import { registryFacts, registryRows } from "./ai-skills-registry";
import { countClicks, validClick } from "./newsletter-links";
import { startBudget } from "./ai-skills-check";

const company = { aade: "ok", gemi: "none", name: "ΔΟΚΙΜΗ <b>ΑΕ</b>", legalForm: "ΑΕ", city: "ΑΘΗΝΑ", since: "2010-01-01", aadeActive: true, gemiNumber: null, gemiActive: null, gemiStatus: null, gemiSince: null, activities: [{ code: "62100000", text: "Λογισμικό", main: true }] };
const input = { name: "Μαρία", email: "maria@example.com", phone: "", website: "", afm: "094019245", company, systems: ["0"], problems: ["4", "99"], budget: 75000, people: 8, hours: 60, locale: "el", elapsedMs: 9999,
  answers: { kad: "62100000", eme: "3-10", staff: "8", train: "8", paid: "yes", size: "no", minimis: "none", applied: "no", linked: "no", funded: "no", bankrupt: "no", own: "20+", job: "no" } };

test("keeps a valid request and reads the labels in Greek", () => {
  const { record } = readRequest(input);
  assert.equal(record.verdict, "good");
  assert.equal(record.afm, "094019245");
  assert.deepEqual(record.details.answers.at(-2), ["Τι σας δυσκολεύει περισσότερο;", "Διανομές"]);
});

test("the server sets the limits, not the browser", () => {
  const { record } = readRequest({ ...input, budget: 9e9, hours: 5000, people: -3, afm: "123456789", answers: { ...input.answers, own: "<script>" } });
  assert.deepEqual([record.budget, record.hours, record.people, record.afm], [100000, 100, 1, null]);
  assert.ok(!JSON.stringify(record.details).includes("script"));
});

test("rejects a missing name and an address with more than one recipient", () => {
  assert.equal(readRequest({ ...input, name: " " }), null);
  assert.equal(readRequest({ ...input, email: "a@b.gr,c@d.gr" }), null);
  assert.equal(readRequest(null), null);
});

test("no plan when the business cannot apply", () => {
  const { record, reasons } = readRequest({ ...input, answers: { ...input.answers, applied: "yes" } });
  assert.deepEqual([record.verdict, record.budget, reasons], ["bad", null, ["applied"]]);
});

test("emails escape what the visitor typed", () => {
  const { record, reasons } = readRequest({ ...input, name: "<img src=x>" });
  for (const { html } of [customerEmail(record, reasons, "el"), customerEmail(record, reasons, "en"), teamEmail(record, true)]) {
    assert.ok(!html.includes("<img src=x>") && !html.includes("<b>ΑΕ"));
    assert.ok(!html.includes("undefined"));
  }
  assert.ok(newsletterHtml().includes("{{unsubscribe_url}}"));
});

test("the result opens below the ceiling and within their own money", () => {
  assert.equal(startBudget("20+", 150000, 12000), 150000);
  assert.equal(startBudget("10", 150000, 12000), 33000);
  assert.equal(startBudget("5", 30000, 12000), 16000);
});

test("mailProgress keeps the first open, infers delivery and ignores temporary failures", () => {
  const ev = (event: string, timestamp: number, recipient: string, extra = {}) => ({ event, timestamp, recipient, ...extra });
  const out = mailProgress([
    ev("failed", 1, "a", { severity: "temporary" }), ev("opened", 30, "a"), ev("opened", 20, "a"),
    ev("clicked", 50, "b"), ev("failed", 5, "c", { severity: "permanent", reason: "bounce" }),
  ], (it) => it.recipient);
  assert.equal(out.get("a")!.openedAt!.getTime(), 20_000);
  assert.ok(out.get("a")!.deliveredAt && !out.get("a")!.bounce);
  assert.ok(out.get("b")!.openedAt);
  assert.ok(out.get("c")!.bounce === "bounce" && !out.get("c")!.deliveredAt);
});

test("registry facts name companies, not people, and skip past partners", () => {
  const f = registryFacts({ arGemi: "1", status: { descr: "Ενεργή" }, prefecture: { id: 54, descr: "ΑΘΗΝΩΝ" }, incorporationDate: "2025-01-01", branch: ["2"], capital: [{ capitalStock: 5000 }], persons: [
    { personName: "ΟΝΟΜΑ", businessName: null, percentage: "60%", dtTo: null }, { businessName: "ΜΗΤΡΙΚΗ ΑΕ", percentage: "37,5%", dtTo: null },
    { businessName: "ΠΑΛΙΑ ΑΕ", percentage: "50%", dtTo: "2020-01-01" }, { personName: "ΜΕΛΟΣ ΔΣ", percentage: "-" },
  ] }, { decision: [{ decisionSubject: "Έγκριση οικονομικών καταστάσεων", dateRegistrated: "2026-06-29" }, { decisionSubject: "Άλλο", dateRegistrated: "2026-12-01" }] }, "2026-12-17T08:00:00Z");
  assert.deepEqual(f.partners, [{ company: null, percent: 60 }, { company: "ΜΗΤΡΙΚΗ ΑΕ", percent: 37.5 }]);
  assert.deepEqual([f.region, f.accounts, f.capital], ["transition", "2026-06-29", 5000]);
  assert.ok(!JSON.stringify(f).includes("ΟΝΟΜΑ"));
  assert.ok(registryRows(f, String, String).some(([, v]) => v === "ΜΗΤΡΙΚΗ ΑΕ (37.5%), 1 φυσικό πρόσωπο"));
  assert.deepEqual(registryFacts(null, null, "x"), { at: "x", found: false });
});

test("newsletter links pass through our own domain, signed", () => {
  process.env.AUTH_SECRET = "test";
  const html = countClicks('<a class="x" href="https://dgsoft.gr/a?b=1&amp;c=2#elegxos">1</a><a href="mailto:a@b.gr">2</a><a href="{{unsubscribe_url}}">3</a><link href="https://x.gr/y.css">', "https://dgsoft.gr", "rec1");
  const url = new URL(html.match(/href="([^"]+)"/)![1].replace(/&amp;/g, "&"));
  const [r, u, s] = ["r", "u", "s"].map((k) => url.searchParams.get(k)!);
  assert.deepEqual([url.origin + url.pathname, r, u], ["https://dgsoft.gr/newsletter/click", "rec1", "https://dgsoft.gr/a?b=1&c=2#elegxos"]);
  assert.ok(validClick(r, u, s) && !validClick(r, "https://evil.example", s) && !validClick("rec2", u, s) && !validClick(r, u, ""));
  assert.ok(html.includes('href="mailto:a@b.gr"') && html.includes('href="{{unsubscribe_url}}"') && html.includes('href="https://x.gr/y.css"'));
});
