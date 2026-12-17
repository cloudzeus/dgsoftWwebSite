/** Emails about the supporting documents: request, reminder, receipt, and the notice to us. */
import { button, dark, esc, footer, h2, logo, p, page, row, table } from "@/lib/ai-skills-emails";
import { docOf, isOurs, type DocKey } from "@/lib/ai-skills-documents";

type Item = { key: DocKey; note?: string | null };
export type DocumentsMail = { kind: "request" | "reminder" | "received"; to: "customer" | "accountant"; name: string; company: string; url: string; missing: Item[]; received: DocKey[] };

const items = (list: Item[], mark: string, color: string, hints: boolean) => table(list.map(({ key, note }) =>
  `<tr><td width="26" valign="top" style="padding:10px 0;border-bottom:1px solid #333333;font-size:16px;line-height:1.5;color:${color};">${mark}</td><td style="padding:10px 0;border-bottom:1px solid #333333;font-size:16px;line-height:1.5;color:#ffffff;"><strong>${docOf(key).title}</strong>${hints || note ? `<br /><span style="font-size:15px;color:#d4d4d4;">${esc(note || docOf(key).hint)}</span>` : ""}</td></tr>`).join(""), "margin-top:8px;");

export function documentsEmail(m: DocumentsMail): { subject: string; html: string } {
  const company = esc(m.company);
  const sign = m.missing.some(({ key }) => isOurs(key));
  const done = m.kind === "received" && !m.missing.length;
  const copy = {
    request: m.to === "accountant"
      ? ["Έγγραφα για τον φάκελο AI SKILLS", `Η επιχείρηση ${company} ετοιμάζει αίτηση για το πρόγραμμα AI SKILLS και σας ορίζει ως λογιστή της. Χρειαζόμαστε από εσάς τα παρακάτω έγγραφα.`]
      : sign ? ["Υπογράψτε και ανεβάστε τα έγγραφα", `Ο φάκελος της επιχείρησης ${company} είναι σχεδόν έτοιμος. Χρειαζόμαστε τα παρακάτω, με την υπογραφή σας όπου τη ζητάμε.`]
      : ["Λίγα έγγραφα για να ξεκινήσουμε", `Για την επιχείρηση ${company} χρειαζόμαστε μόνο όσα δείτε παρακάτω. Τη μελέτη και τις δηλώσεις τις ετοιμάζουμε εμείς.`],
    reminder: ["Λείπουν ακόμη έγγραφα", `Μια φιλική υπενθύμιση για τον φάκελο της επιχείρησης ${company}. Αν κάτι σας δυσκολεύει, καλέστε μας και το βλέπουμε μαζί.`],
    received: done ? ["Λάβαμε όσα ζητήσαμε", `Ο φάκελος της επιχείρησης ${company} έχει όλα τα έγγραφα που ζητήσαμε. ${m.received.some(isOurs) ? "Τα βλέπει σύμβουλός μας και επικοινωνεί μαζί σας." : "Τώρα ετοιμάζουμε εμείς τη μελέτη και τις δηλώσεις, και θα σας τις στείλουμε για έγκριση και υπογραφή."}`] : ["Λάβαμε τα έγγραφά σας", `Δείτε τι πήραμε και τι λείπει ακόμη για την επιχείρηση ${company}.`],
  }[m.kind];
  const [title, text] = copy;
  const html = page("el", text, dark([
    row(logo, "padding:24px 28px;border-bottom:4px solid #e60000;"),
    row(`<h1 style="margin:0;font-size:30px;line-height:1.2;font-weight:800;color:#ffffff;">${title}</h1>${p(`Γεια σας ${esc(m.name)},`, "#ffffff")}${p(text)}${done ? "" : `<div style="padding-top:22px;">${button(m.kind === "request" ? "Ανεβάστε τα έγγραφα" : "Συνεχίστε από εκεί που μείνατε", m.url)}</div>`}`, "padding:32px 28px 30px;"),
    m.kind === "received" && m.received.length ? row(h2("Λάβαμε") + items(m.received.map((key) => ({ key })), "✓", "#ffffff", false), "padding:28px;background-color:#141414;") : "",
    m.missing.length ? row(h2(m.kind === "request" ? "Τι χρειαζόμαστε" : "Τι λείπει") + items(m.missing, "•", "#ff4d4d", true), "padding:28px;") : "",
    done ? "" : row(p("Δεκτά αρχεία: PDF, JPG ή PNG, έως 10 MB το καθένα. Ο σύνδεσμος είναι μόνο για εσάς, μην τον προωθήσετε. Δεν θα σας ζητήσουμε ποτέ κωδικούς Taxisnet."), "padding:0 28px 28px;"),
    footer("<br /><br />Οι αιτήσεις ανοίγουν στις 14/1/2027 και κλείνουν στις 25/2/2027."),
  ].join("")));
  return { subject: `${title}: ${m.company}`, html };
}

export function teamDocumentsEmail(m: { company: string; by: "customer" | "accountant"; received: DocKey[]; review: DocKey[]; missing: DocKey[]; adminUrl: string }): { subject: string; html: string } {
  const part = (title: string, keys: DocKey[]) => keys.length ? row(h2(title, "#0a0a0a") + `<ul style="margin:8px 0 0;padding-left:20px;font-size:15px;line-height:1.7;color:#0a0a0a;">${keys.map((k) => `<li>${docOf(k).title}</li>`).join("")}</ul>`, "padding:22px 28px 0;") : "";
  const html = page("el", `${m.received.length} έγγραφα ήρθαν`, table([
    row(logo, "padding:20px 28px;background-color:#0a0a0a;border-bottom:4px solid #e60000;"),
    row(`<p style="margin:0;font-size:15px;color:#525252;">Δικαιολογητικά AI SKILLS, από ${m.by === "accountant" ? "τον λογιστή" : "τον πελάτη"}</p><h1 style="margin:4px 0 0;font-size:26px;line-height:1.25;font-weight:800;color:#0a0a0a;">${esc(m.company)}</h1>${p(`<strong>${m.missing.length ? `Λείπουν ${m.missing.length}` : "Ήρθαν όσα ζητήσαμε"}</strong>`, "#b80000")}<div style="padding-top:16px;">${button("Δείτε τον φάκελο", m.adminUrl)}</div>`, "padding:26px 28px 0;"),
    part("Θέλουν τη ματιά σας", m.review), part("Ήρθαν", m.received.filter((k) => !m.review.includes(k))), part("Λείπουν", m.missing),
    row("Τα αρχεία δεν επισυνάπτονται. Ανοίγουν μόνο από τη διαχείριση, με λογαριασμό super admin.", "padding:22px 28px 28px;font-size:14px;color:#525252;"),
  ].join(""), "max-width:640px;margin:0 auto;background-color:#ffffff;border:1px solid #d4d4d4;border-radius:12px;overflow:hidden;font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"), "#f5f5f5");
  return { subject: `Δικαιολογητικά: ${m.company}`, html };
}
