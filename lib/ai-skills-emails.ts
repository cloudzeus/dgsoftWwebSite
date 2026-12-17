/** AI SKILLS emails: newsletter, confirmation to the customer, notice to the team. Tables and inline CSS for Outlook. */
import type { Reason } from "@/lib/ai-skills-check";
import { AI_SKILLS, AI_SKILLS_CHECK_HASH, AI_SKILLS_PATH, AI_SKILLS_TRAINING_RATE } from "@/lib/ai-skills-content";
import type { AiSkillsRecord } from "@/lib/ai-skills-request";

// Fixed, not from the environment: images and links must work in the inbox even when the mail is prepared on localhost.
const SITE = "https://dgsoft.gr";
const IMG = `${SITE}/ai-skills`;
const PHONE = `<a href="tel:+302105711581" style="color:#ffffff;font-weight:700;text-decoration:none;white-space:nowrap;">210 5711581</a>`;
const FONT = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const t = AI_SKILLS.el;

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const table = (inner: string, style = "") => `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:separate;${style}">${inner}</table>`;
export const row = (inner: string, style = "") => `<tr><td style="${style}">${inner}</td></tr>`;
export const button = (label: string, href: string) =>
  `<table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr><td bgcolor="#e60000" style="background-color:#e60000;border-radius:28px;"><a href="${href}" style="display:inline-block;padding:16px 18px;color:#ffffff;font-size:16px;font-weight:700;text-align:center;text-decoration:none;${FONT}">${label}</a></td></tr></table>`;
export const h2 = (s: string, color = "#ffffff") => `<h2 style="margin:0;font-size:22px;line-height:1.25;font-weight:700;color:${color};">${s}</h2>`;
export const p = (s: string, color = "#d4d4d4") => `<p style="margin:10px 0 0;font-size:16px;line-height:1.6;color:${color};">${s}</p>`;
export const logo = `<a href="${SITE}" style="text-decoration:none;color:#ffffff;font-size:22px;font-weight:700;"><img src="${IMG}/mail-logo.png" width="130" alt="DGSOFT" border="0" style="display:block;" /></a>`;
export const footer = (extra = "") => row(
  `<p style="margin:0;font-size:13px;line-height:1.6;color:#a3a3a3;">DGSOFT, Λεωφ. Κηφισού 48, Περιστέρι 121 33<br /><a href="tel:+302105711581" style="color:#a3a3a3;">210 5711581</a> &nbsp; <a href="mailto:info@dgsoft.gr" style="color:#a3a3a3;">info@dgsoft.gr</a> &nbsp; <a href="${SITE}" style="color:#a3a3a3;">dgsoft.gr</a>${extra}</p>`,
  "padding:28px 28px 32px;border-top:1px solid #333333;");
export const page = (lang: string, preheader: string, inner: string, background = "#000000") => `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="${background === "#000000" ? "dark" : "light"}"></head>
<body style="margin:0;padding:0;background-color:${background};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${background};">${preheader}</div>
${table(`<tr><td align="center" style="padding:20px 12px;">${inner}</td></tr>`, `background-color:${background};${FONT}`)}
</body></html>`;
export const dark = (rows: string) => table(rows, `max-width:600px;margin:0 auto;background-color:#0a0a0a;border:1px solid #333333;border-radius:16px;overflow:hidden;${FONT}`);

/** 70 / 30 split as a bar that survives every mail client. */
const grantBar = `${table(`<tr><td width="70%" bgcolor="#e60000" style="height:14px;line-height:14px;font-size:0;background-color:#e60000;">&nbsp;</td><td width="30%" bgcolor="#ffffff" style="height:14px;line-height:14px;font-size:0;background-color:#ffffff;">&nbsp;</td></tr>`)}`;

// ── Newsletter ──

export const AI_SKILLS_NEWSLETTER = {
  name: "AI SKILLS: έως 70% επιχορήγηση",
  subject: "Βάλτε την AI στη δουλειά σας με έως 70% επιχορήγηση",
  preheader: "Δείτε αν μπορεί η επιχείρησή σας. Οι αιτήσεις ανοίγουν στις 14/1/2027.",
  description: "Πρόγραμμα ΕΣΠΑ, έως 70% επιχορήγηση και 200.000 € προϋπολογισμός. Πλήρες email με κουμπιά προς τον έλεγχο συμμετοχής.",
};

/** A fragment: the newsletter designer wraps it. `{{unsubscribe_url}}` is filled per recipient on sending. */
export function newsletterHtml(): string {
  const link = (content: string) => `${SITE}${AI_SKILLS_PATH}?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=ai-skills&amp;utm_content=${content}${AI_SKILLS_CHECK_HASH}`;
  const figure = (big: string, small: string, pad: string) => `<td valign="top" style="padding:${pad};"><span style="font-size:15px;color:#d4d4d4;">έως</span><br /><span style="font-size:32px;line-height:1.2;font-weight:800;color:#ffffff;white-space:nowrap;">${big}</span><br /><span style="font-size:15px;line-height:1.5;color:#d4d4d4;">${small}</span></td>`;
  const example = (image: string, title: string, body: string) => row(table(
    `<tr><td width="36%" valign="top" style="padding:0 18px 0 0;"><img src="${IMG}/${image}.jpg" width="190" alt="" border="0" style="display:block;width:100%;max-width:190px;height:auto;border-radius:10px;" /></td><td valign="middle"><p style="margin:0;font-size:18px;line-height:1.3;font-weight:700;color:#ffffff;">${title}</p><p style="margin:6px 0 0;font-size:15px;line-height:1.5;color:#d4d4d4;">${body}</p></td></tr>`), "padding:18px 0 0;");
  const date = (day: string, label: string, color: string) => `<td width="50%" valign="top" style="padding:16px 12px 0 0;border-top:4px solid ${color};"><span style="font-size:20px;font-weight:700;color:#ffffff;">${day}</span><br /><span style="font-size:15px;line-height:1.5;color:#d4d4d4;">${label}</span></td>`;
  return `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#000000;">${AI_SKILLS_NEWSLETTER.preheader}</div>` + dark([
    row(logo, "padding:24px 28px;"),
    row(`<a href="${link("hero")}"><img src="${IMG}/mail-hero.jpg" width="600" alt="Ομάδα εργασίας μπροστά σε οθόνη τεχνητής νοημοσύνης" border="0" style="display:block;width:100%;height:auto;" /></a>`),
    row(`<h1 style="margin:0;font-size:32px;line-height:1.2;font-weight:800;color:#ffffff;">Βάλτε την AI <span style="color:#ff4d4d;">να δουλέψει για εσάς</span></h1>${p("Το AI SKILLS είναι νέο πρόγραμμα ΕΣΠΑ για μικρομεσαίες επιχειρήσεις. Εκπαιδεύετε την ομάδα σας στην τεχνητή νοημοσύνη και την εφαρμόζετε στη δουλειά σας.")}`, "padding:28px 28px 0;"),
    row(table(`<tr>${figure("70%", "επιχορήγηση", "0 28px 0 0")}${figure("200.000&nbsp;€", "προϋπολογισμός έργου", "0")}</tr>`), "padding:26px 28px 0;"),
    row(button("Συμπληρώστε το ερωτηματολόγιο", link("top")) + `<p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:#d4d4d4;">Γράφετε το ΑΦΜ σας, απαντάτε σε λίγες ερωτήσεις και βλέπετε αμέσως αν μπορείτε να συμμετάσχετε.</p>`, "padding:26px 28px 34px;"),
    row(h2("Πού θα σας βοηθήσει") + table(
      example("mail-invoices", t.apps.items[0].title, t.apps.items[0].text) +
      example("mail-quality", t.apps.items[5].title, t.apps.items[5].text) +
      example("mail-training", "Η ομάδα σας, εκπαιδευμένη", "Ζωντανά μαθήματα και πιστοποίηση, μέσα στο ωράριο.")), "padding:30px 28px 32px;background-color:#141414;"),
    row(h2("Τι πληρώνει το πρόγραμμα") + table(t.about.items.map((x) =>
      `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #333333;font-size:16px;line-height:1.4;color:#ffffff;">${x.name}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #333333;font-size:18px;font-weight:700;color:#ffffff;white-space:nowrap;">έως ${x.rate}%</td></tr>`).join(""), "margin-top:8px;"), "padding:30px 28px 32px;"),
    row(h2("Οι ημερομηνίες") + table(`<tr>${date("14/1/2027", "ανοίγουν οι αιτήσεις", "#e60000")}${date("25/2/2027", "κλείνουν οι αιτήσεις", "#ffffff")}</tr>`, "margin-top:18px;") + p("Ο φάκελος θέλει προετοιμασία. Ξεκινήστε τώρα για να είναι έτοιμος στην ώρα του."), "padding:30px 28px 32px;background-color:#141414;"),
    row(h2("Μπορεί η επιχείρησή σας;") + p(`Δείτε το σε λίγα λεπτά ή καλέστε μας στο ${PHONE}`) + `<div style="padding-top:22px;">${button("Συμπληρώστε το ερωτηματολόγιο", link("bottom"))}</div><p style="margin:16px 0 0;font-size:15px;line-height:1.5;color:#d4d4d4;">Δεν ανοίγει το κουμπί; <a href="${link("text")}" style="color:#ffffff;">Ανοίξτε το ερωτηματολόγιο από εδώ</a></p>`, "padding:32px 28px;"),
    footer(`<br /><br />${t.disclaimer}<br /><br />Δεν θέλετε άλλα ενημερωτικά; <a href="{{unsubscribe_url}}" style="color:#ffffff;">Διαγραφή από τη λίστα</a>`),
  ].join(""));
}

// ── Confirmation to the customer ──

const mail = {
  el: {
    subject: "Λάβαμε το αίτημά σας για το AI SKILLS", title: "Λάβαμε το αίτημά σας", hello: (n: string) => `Γεια σας ${n},`,
    text: "Σύμβουλός μας θα δει τις απαντήσεις σας και θα επικοινωνήσει μαζί σας για το επόμενο βήμα.",
    result: "Τι έδειξε ο έλεγχος", points: "Αυτά θα τα δούμε μαζί:", badText: "Αυτό φαίνεται να μην καλύπτεται σήμερα. Θα το ελέγξουμε κι εμείς πριν σας απαντήσουμε.",
    plan: "Το σχέδιό σας, ενδεικτικά", training: "Εκπαίδευση", trainingValue: (n: number, h: number) => `${n === 1 ? "1 άτομο" : `${n} άτομα`}, ${h} ώρες το καθένα`,
    next: "Τι ακολουθεί", steps: ["Ελέγχουμε τα στοιχεία σας", "Σας καλούμε ή σας γράφουμε", "Συμφωνούμε το σχέδιο και τα δικαιολογητικά"],
    dates: "Οι αιτήσεις ανοίγουν στις 14/1/2027 και κλείνουν στις 25/2/2027.", reply: `Θέλετε να προσθέσετε κάτι; Απαντήστε σε αυτό το email ή καλέστε στο ${PHONE}`,
  },
  en: {
    subject: "We received your AI SKILLS request", title: "We received your request", hello: (n: string) => `Hello ${n},`,
    text: "One of our consultants will go through your answers and contact you about the next step.",
    result: "What the check showed", points: "We will go through these together:", badText: "This does not seem to be covered today. We will check it ourselves before we reply.",
    plan: "Your plan, as an estimate", training: "Training", trainingValue: (n: number, h: number) => `${n === 1 ? "1 person" : `${n} people`}, ${h} hours each`,
    next: "What happens next", steps: ["We check your details", "We call or write to you", "We agree on the plan and the documents"],
    dates: "Applications open on 14 January 2027 and close on 25 February 2027.", reply: `Anything to add? Reply to this email or call ${PHONE}`,
  },
};

export function customerEmail(r: AiSkillsRecord, reasons: Reason[], locale: "el" | "en"): { subject: string; html: string } {
  const m = mail[locale];
  const c = AI_SKILLS[locale].check;
  const line = (k: string, v: string) => `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #333333;font-size:16px;color:#d4d4d4;">${k}</td><td align="right" style="padding:12px 0;border-bottom:1px solid #333333;font-size:17px;font-weight:700;color:#ffffff;">${v}</td></tr>`;
  const grant = Math.round((r.budget ?? 0) * 0.7);
  const html = page(locale, m.text, dark([
    row(logo, "padding:24px 28px;border-bottom:4px solid #e60000;"),
    row(`<h1 style="margin:0;font-size:30px;line-height:1.2;font-weight:800;color:#ffffff;">${m.title}</h1>${p(m.hello(esc(r.name)), "#ffffff")}${p(m.text)}`, "padding:32px 28px 30px;"),
    row(h2(m.result) + (r.company ? p(esc(r.company)) : "") + p(`<strong>${c[r.verdict]}</strong>`, r.verdict === "bad" ? "#ffffff" : "#ff4d4d") +
      p(r.verdict === "good" ? c.goodText : r.verdict === "maybe" ? m.points : m.badText) +
      (reasons.length ? table(reasons.map((x) => `<tr><td width="18" valign="top" style="padding:8px 0;font-size:16px;line-height:1.5;color:#ff4d4d;">•</td><td style="padding:8px 0;font-size:16px;line-height:1.5;color:#ffffff;">${c.reasons[x]}</td></tr>`).join(""), "margin-top:6px;") : ""), "padding:28px;background-color:#141414;"),
    r.budget ? row(h2(m.plan) + `<p style="margin:18px 0 12px;font-size:16px;color:#d4d4d4;">${c.grant} ${c.upTo}<br /><span style="font-size:36px;line-height:1.3;font-weight:800;color:#ffffff;">${c.money(grant)}</span></p>` + grantBar +
      table(line(`${c.own70} ${c.from}`, c.money(r.budget - grant)) + line(c.budget, c.money(r.budget)) + line(m.training, m.trainingValue(r.people ?? 1, r.hours ?? 0)), "margin-top:8px;") +
      `<p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#a3a3a3;">${c.note}</p>`, "padding:30px 28px;") : "",
    row(h2(m.next) + table(m.steps.map((s, i) => `<tr><td width="44" valign="middle" style="padding:10px 0;"><table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr><td width="30" height="30" align="center" bgcolor="#e60000" style="background-color:#e60000;border-radius:15px;font-size:15px;font-weight:700;color:#ffffff;">${i + 1}</td></tr></table></td><td style="padding:10px 0;font-size:16px;line-height:1.5;color:#ffffff;">${s}</td></tr>`).join(""), "margin-top:8px;") + p(m.dates) + p(m.reply), "padding:30px 28px;background-color:#141414;"),
    footer(`<br /><br />${c.disclaimer}`),
  ].join("")));
  return { subject: m.subject, html };
}

// ── Notice to the team: light, dense, easy to print ──

export function teamEmail(r: AiSkillsRecord, stored: boolean): { subject: string; html: string } {
  const c = t.check;
  const who = r.company ?? r.name;
  const section = (title: string, rows: [string, string][]) => rows.length ? row(h2(title, "#0a0a0a") + table(rows.map(([k, v]) =>
    `<tr><td width="52%" valign="top" style="padding:9px 14px 9px 0;border-bottom:1px solid #e5e5e5;font-size:15px;line-height:1.45;color:#525252;">${k}</td><td valign="top" style="padding:9px 0;border-bottom:1px solid #e5e5e5;font-size:15px;line-height:1.45;font-weight:600;color:#0a0a0a;">${v}</td></tr>`).join(""), "margin-top:6px;"), "padding:24px 28px 0;") : "";
  const safe = (rows: [string, string][]) => rows.map(([k, v]): [string, string] => [esc(k), esc(v)]);
  const a = (href: string, label: string) => `<a href="${href}" style="color:#b80000;">${label}</a>`;
  const html = page("el", `${c[r.verdict]}. ${esc(r.phone ?? r.email)}`, table([
    row(logo, "padding:20px 28px;background-color:#0a0a0a;border-bottom:4px solid #e60000;"),
    row(`<p style="margin:0;font-size:15px;color:#525252;">Νέο αίτημα AI SKILLS</p><h1 style="margin:4px 0 0;font-size:26px;line-height:1.25;font-weight:800;color:#0a0a0a;">${esc(who)}</h1>${p(`<strong>${c[r.verdict]}</strong>`, r.verdict === "bad" ? "#525252" : "#b80000")}`, "padding:26px 28px 0;"),
    stored ? row(button("Ανοίξτε το αίτημα", `${SITE}/admin/eu-programs/ai-skills`), "padding:18px 28px 0;")
      : row("<strong>Προσοχή:</strong> το αίτημα δεν αποθηκεύτηκε στη διαχείριση. Κρατήστε αυτό το email.", "padding:18px 28px 0;font-size:15px;line-height:1.5;color:#b80000;"),
    section("Επικοινωνία", [
      ["Ονοματεπώνυμο", esc(r.name)], ["Email", a(`mailto:${esc(r.email)}`, esc(r.email))],
      ["Τηλέφωνο", r.phone ? a(`tel:${r.phone.replace(/[^\d+]/g, "")}`, esc(r.phone)) : "Δεν δόθηκε"],
    ]),
    section("Επιχείρηση", [["ΑΦΜ", r.afm ?? "Δεν δόθηκε"], ...safe(r.details.facts)]),
    r.budget ? section("Το σχέδιο που είδε", [
      ["Προϋπολογισμός έργου", c.money(r.budget)], ["Επιχορήγηση 70%, έως", c.money(Math.round(r.budget * 0.7))],
      ["Εκπαίδευση", mail.el.trainingValue(r.people ?? 1, r.hours ?? 0)],
      ["Κόστος εκπαίδευσης, εκτίμηση", c.money((r.people ?? 0) * (r.hours ?? 0) * AI_SKILLS_TRAINING_RATE)],
    ]) : "",
    r.details.points.length ? row(h2(r.verdict === "bad" ? "Τι αποκλείει την επιχείρηση" : "Τι να ελέγξετε", "#0a0a0a") + table(r.details.points.map((x) => row(`• ${esc(x)}`, "padding:6px 0;font-size:15px;line-height:1.45;color:#0a0a0a;")).join(""), "margin-top:6px;"), "padding:24px 28px 0;") : "",
    section("Οι απαντήσεις", safe(r.details.answers)),
    row("Αν απαντήσετε σε αυτό το email, η απάντηση πάει στον πελάτη.", "padding:22px 28px 28px;font-size:14px;color:#525252;"),
  ].join(""), `max-width:640px;margin:0 auto;background-color:#ffffff;border:1px solid #d4d4d4;border-radius:12px;overflow:hidden;${FONT}`), "#f5f5f5");
  return { subject: `AI SKILLS: ${who}`, html };
}
