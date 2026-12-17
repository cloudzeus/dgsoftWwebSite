// npx tsx --test lib/ai-skills-documents.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { AI_SKILLS } from "./ai-skills-content";
import { DOC_KEYS, docState, fileType, isOurs, judge, progress, suggestDocs } from "./ai-skills-documents";
import { declarationText, JOBS, QUALIFICATIONS } from "./ai-skills-declarations";
import { seal, unseal } from "./private-files";

process.env.AUTH_SECRET = "test-only";
const t = AI_SKILLS.el.check;
const AFM = "800000014";
const ask = (form: string, founded = "2010-01-01", linked = t.no, job = t.no) =>
  suggestDocs({ facts: form ? [[t.afm.fields.form, form]] : [], answers: [[t.q.linked.q, linked], [t.q.job.q, job]], founded }).filter((d) => d.on).map((d) => d.key);

test("the list follows the legal form", () => {
  assert.deepEqual(suggestDocs({ facts: [], answers: [] }).map((d) => d.key).sort(), [...DOC_KEYS].sort());
  for (const ae of ["ΑΕ", "Α.Ε.", "ΑΝΩΝΥΜΗ ΕΤΑΙΡΕΙΑ"]) assert.ok(ask(ae).includes("board") && ask(ae).includes("accounts2024"), ae);
  for (const form of ["ΙΚΕ", "Ι.Κ.Ε.", "ΙΔΙΩΤΙΚΗ ΚΕΦΑΛΑΙΟΥΧΙΚΗ ΕΤΑΙΡΕΙΑ"]) assert.ok(ask(form).includes("accounts2025") && !ask(form).includes("board"), form);
  assert.ok(ask("ΕΠΕ").includes("representation"));
  assert.ok(!ask("ΟΕ").includes("accounts2025") && ask("ΟΕ").includes("statute"));
  const sole = ask("ΑΤΟΜΙΚΗ ΕΠΙΧΕΙΡΗΣΗ");
  assert.deepEqual(sole, ["licence", "goal", "declA", "declB", "declC"]);
  assert.ok(ask("").includes("statute"), "unknown form asks for the statute");
});
test("new companies, linked companies and hiring", () => {
  assert.ok(!ask("ΙΚΕ", "2025-01-01").includes("accounts2024"));
  assert.ok(ask("ΙΚΕ", undefined, t.unknown).includes("linked"));
  assert.ok(ask("ΙΚΕ", undefined, t.no, t.yes).includes("declD"));
  assert.ok(ask("ΙΚΕ", undefined, t.no, t.yes).includes("maturity") && !isOurs("maturity"));
  const software = suggestDocs({ facts: [], answers: [[t.q.job.q, t.yes], [t.kad.q, "62101100 ΛΟΓΙΣΜΙΚΟ"]] });
  assert.equal(software.find((d) => d.key === "maturity")!.on, false);
});
test("doubt goes to a person, never to a refusal or an approval", () => {
  const yes = { readable: "yes", match: "yes" };
  assert.equal(judge("accounts2025", { ...yes, years: ["2025"], afm: ["EL" + AFM] }, AFM).state, "ok");
  assert.equal(judge("accounts2024", { ...yes, years: ["2025"], afm: [AFM] }, AFM).state, "wrong");
  assert.equal(judge("accounts2024", { ...yes, afm: [AFM] }, AFM).state, "review");
  assert.equal(judge("statute", { ...yes, afm: ["999999999"] }, AFM).state, "review");
  assert.equal(judge("linked", { ...yes, afm: ["999999999"] }, AFM).state, "ok");
  assert.equal(judge("declA", { ...yes, signed: "no" }, AFM).state, "wrong");
  assert.equal(judge("declA", { ...yes, signed: "unsure" }, AFM).state, "review");
  assert.equal(judge("declA", { ...yes, blank: "yes", signed: "no" }, AFM).state, "wrong");
  assert.equal(judge("statute", { readable: "yes", match: "unsure" }, AFM).state, "review");
  for (const junk of [{}, { match: true }, { readable: 1, match: ["yes"] }]) assert.equal(judge("statute", junk, AFM).state, "review");
});
test("seven days without an upload", () => {
  const now = new Date("2026-12-20T10:00:00Z"), ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
  const base = { docs: ["statute", "licence"] as ("statute" | "licence")[], files: [] as { docKey: string; state: string }[], sentAt: ago(9), lastUploadAt: null as Date | null, remindedAt: null as Date | null };
  assert.equal(progress({ ...base, sentAt: null }, now), null);
  assert.deepEqual([progress(base, now)!.overdue, progress(base, now)!.idle], [true, 9]);
  assert.equal(progress({ ...base, sentAt: ago(6.9) }, now)!.overdue, false);
  assert.equal(progress({ ...base, lastUploadAt: ago(2) }, now)!.overdue, false);
  assert.equal(progress({ ...base, remindedAt: ago(1) }, now)!.overdue, false);
  assert.equal(progress({ ...base, remindedAt: ago(8), sentAt: ago(20) }, now)!.overdue, true);
  assert.equal(progress({ ...base, files: [{ docKey: "statute", state: "ok" }, { docKey: "licence", state: "review" }] }, now)!.overdue, false);
  assert.deepEqual(progress({ ...base, files: [{ docKey: "statute", state: "wrong" }] }, now)!.missing, ["statute", "licence"]);
  assert.equal(docState([{ state: "ok" }, { state: "rejected" }]), "wrong");
});
test("files", () => {
  assert.equal(fileType(Buffer.from("%PDF-1.7")), "application/pdf");
  assert.equal(fileType(Buffer.from("<html>")), null);
  assert.equal(fileType(Buffer.from("PK\x03\x04")), null);
  const { body, secret } = seal(Buffer.from("ΑΦΜ 800000014"));
  assert.ok(!body.includes("800000014"));
  assert.equal(unseal(body, secret).toString(), "ΑΦΜ 800000014");
  body[20] ^= 1;
  assert.throws(() => unseal(body, secret));
});
test("links cannot be edited", async () => {
  const { documentsToken, readToken } = await import("./ai-skills-dossier");
  const token = documentsToken({ id: "abc", accountantVersion: 2 }, "accountant");
  assert.deepEqual(readToken(token), { id: "abc", who: "accountant", version: 2 });
  assert.equal(readToken(token.replace(".a2.", ".c.")), null);
  assert.equal(readToken(token.replace("abc", "abd")), null);
  for (const bad of ["", "a.b", "a.c.", "...."]) assert.equal(readToken(bad), null);
});
test("the gov.gr texts are complete and leave no blanks", () => {
  const make = (...a: Parameters<typeof declarationText>) => { const r = declarationText(...a); assert.ok("text" in r, JSON.stringify(r)); return r.text; };
  const a = make("declA", { registered: "2024-03-05" }, "ΔΟΚΙΜΗ ΙΚΕ", AFM);
  assert.deepEqual(a.match(/^\d+(?=\. )/gm)?.map(Number), Array.from({ length: 39 }, (_, i) => i + 1));
  assert.ok(a.includes("την 05/03/2024") && a.includes(AFM) && !a.includes("…"));
  assert.ok(make("declA", { exempt: "ατομική επιχείρηση" }, "Χ", AFM).includes("δεν είναι υπόχρεη"));
  const d = make("declD", { fte: "0,5", job: JOBS[1], extra: [QUALIFICATIONS[1], "άλλο"] }, "Χ", AFM);
  assert.deepEqual(d.match(/^\d+(?=\. )/gm)?.map(Number), Array.from({ length: 10 }, (_, i) => i + 1));
  assert.ok(d.includes("0,5 ΕΜΕ") && d.includes("μεταπτυχιακό") && !d.includes("άλλο,") && !d.includes("…"));
  for (const bad of [{}, { registered: "αύριο" }]) assert.ok("error" in declarationText("declA", bad, "Χ", AFM));
  for (const fte of ["0", "2", "α"]) assert.ok("error" in declarationText("declD", { fte, job: JOBS[0] }, "Χ", AFM));
});
