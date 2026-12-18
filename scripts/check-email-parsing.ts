/** Self-check for lib/customer-emails.ts parsing. Run: npx tsx scripts/check-email-parsing.ts */
import assert from "node:assert";
import { parseEmailList, getEmailsForCustomer } from "../lib/customer-emails";

// semicolon, comma, space separators — all split
assert.deepStrictEqual(parseEmailList("a@x.gr;b@x.gr"), ["a@x.gr", "b@x.gr"]);
assert.deepStrictEqual(parseEmailList("a@x.gr, b@x.gr"), ["a@x.gr", "b@x.gr"]);
assert.deepStrictEqual(parseEmailList("a@x.gr b@x.gr"), ["a@x.gr", "b@x.gr"]);
assert.deepStrictEqual(parseEmailList(" a@x.gr ,; b@x.gr "), ["a@x.gr", "b@x.gr"]);

// shapes of the real failures from the 17/12 campaign (addresses anonymized)
assert.deepStrictEqual(parseEmailList("someone.x@gmail.com>"), ["someone.x@gmail.com"]);
assert.deepStrictEqual(parseEmailList("Γιώργος Παππάς"), []);
assert.deepStrictEqual(parseEmailList("-"), []);
assert.deepStrictEqual(parseEmailList('"Mr X" <a@x.gr>'), ["a@x.gr"]);
assert.deepStrictEqual(parseEmailList("a@x.gr."), ["a@x.gr"]);

// invalid tokens dropped
assert.deepStrictEqual(parseEmailList("info@foo"), []);
assert.deepStrictEqual(parseEmailList("---"), []);
assert.deepStrictEqual(parseEmailList("a@x.gr / junk"), ["a@x.gr"]);
assert.deepStrictEqual(parseEmailList(null), []);
assert.deepStrictEqual(parseEmailList(""), []);

// dedupe across fields, case-insensitive
assert.deepStrictEqual(
  getEmailsForCustomer({ EMAIL: "A@x.gr, b@x.gr", EMAILACC: "a@X.gr", CCCEMAILMAR: null }),
  ["A@x.gr", "b@x.gr"]
);

console.log("check-email-parsing: all assertions passed");
