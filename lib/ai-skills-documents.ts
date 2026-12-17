/** The documents an AI SKILLS application needs (call Ψ1ΥΝΗ-321, Annex I) and what makes an uploaded file the right one. Pure logic. */
import { AI_SKILLS } from "./ai-skills-content";
import { closedYears } from "./ai-skills-check";

export const DOC_STEPS = { company: "Εταιρικά", finance: "Οικονομικά", declarations: "Υπογραφές", gov: "gov.gr" } as const;
export type DocStep = keyof typeof DOC_STEPS;

type Doc = {
  step: DocStep; title: string; hint: string;
  /** For the AI: what the file must be. */
  look: string;
  year?: string;
  signed?: boolean;
  /** Usually in the accountant's hands. */
  accountant?: boolean;
  /** For the admin: what our own forms declare. */
  about?: string;
  /** Official form, in public/ai-skills/entypa. */
  form?: string;
  /** Belongs to other businesses, so another ΑΦΜ is expected. */
  others?: boolean;
};

export const DOCS = {
  statute: { step: "company", title: "Καταστατικό", hint: "Το ισχύον κωδικοποιημένο, με σήμανση κατάθεσης στο ΓΕΜΗ", look: "Καταστατικό εταιρείας (ισχύον, κωδικοποιημένο)" },
  board: { step: "company", title: "Συγκρότηση ΔΣ", hint: "Με τον νόμιμο εκπρόσωπο και σήμανση κατάθεσης", look: "Πρακτικό ή ανακοίνωση συγκρότησης Διοικητικού Συμβουλίου σε σώμα και ορισμού νομίμου εκπροσώπου" },
  shareholders: { step: "company", title: "Πρακτικό Γενικής Συνέλευσης", hint: "Το πιο πρόσφατο, με τη μετοχική σύνθεση. Αν άλλαξε μετά, και απόσπασμα του βιβλίου μετόχων", look: "Πρακτικό Γενικής Συνέλευσης με τη μετοχική σύνθεση, ή απόσπασμα βιβλίου μετόχων", accountant: true },
  representation: { step: "company", title: "Πράξη εκπροσώπησης", hint: "Μόνο αν ο εκπρόσωπος δεν φαίνεται στο καταστατικό", look: "Πράξη ή πιστοποιητικό εκπροσώπησης εταιρείας (ορισμός διαχειριστή ή νομίμου εκπροσώπου)" },
  kalo: { step: "company", title: "Πιστοποιητικό Μητρώου ΚΑΛΟ", hint: "Σε ισχύ, από το Μητρώο Κοινωνικής και Αλληλέγγυας Οικονομίας", look: "Πιστοποιητικό εγγραφής στο Γενικό Μητρώο Φορέων Κοινωνικής και Αλληλέγγυας Οικονομίας" },
  licence: { step: "company", title: "Άδεια ή γνωστοποίηση λειτουργίας", hint: "Αν δεν χρειάζεστε άδεια, πείτε μας το και ετοιμάζουμε εμείς τη δήλωση", look: "Άδεια λειτουργίας, γνωστοποίηση ή έγκριση λειτουργίας, απαλλαγή από άδεια, αίτηση έκδοσης ή ανανέωσης άδειας, ή υπεύθυνη δήλωση ότι δεν απαιτείται άδεια λειτουργίας" },
  owners: { step: "company", title: "Πραγματικοί δικαιούχοι", hint: "Εκτύπωση από το Μητρώο, με τα ονόματα", look: "Βεβαίωση ή εκτύπωση καταχώρισης στο Κεντρικό Μητρώο Πραγματικών Δικαιούχων", accountant: true },
  accounts2025: { step: "finance", title: "Οικονομικές καταστάσεις 2025", hint: "Όπως δημοσιεύτηκαν στο ΓΕΜΗ", look: "Οικονομικές καταστάσεις (ισολογισμός, κατάσταση αποτελεσμάτων), οποιασδήποτε χρήσης", year: "2025", accountant: true },
  accounts2024: { step: "finance", title: "Οικονομικές καταστάσεις 2024", hint: "Όπως δημοσιεύτηκαν στο ΓΕΜΗ", look: "Οικονομικές καταστάσεις (ισολογισμός, κατάσταση αποτελεσμάτων), οποιασδήποτε χρήσης", year: "2024", accountant: true },
  linked: { step: "finance", title: "Συνδεδεμένες επιχειρήσεις", hint: "Μετοχική σύνθεση, εικόνα από την ΑΑΔΕ και οικονομικά των δύο τελευταίων χρήσεων για καθεμία. Συνήθως τα έχει ο λογιστής", look: "Εταιρικό ή οικονομικό έγγραφο συνδεδεμένης ή συνεργαζόμενης επιχείρησης: καταστατικό, μετοχική σύνθεση, βεβαίωση τρέχουσας εικόνας από την ΑΑΔΕ, έντυπο Ε3 ή οικονομικές καταστάσεις", accountant: true, others: true },
  goal: { step: "declarations", title: "Έντυπο στόχου τεχνητής νοημοσύνης", hint: "Είναι η μελέτη που σας ετοιμάσαμε. Υπογράψτε την και ανεβάστε την", look: "Έντυπο Περιγραφής και Τεκμηρίωσης Στόχου Εφαρμογής Τεχνητής Νοημοσύνης (Παράρτημα ΙΧ, Μέρος Α), συμπληρωμένο", signed: true, form: "stochos-tn", about: "Η μελέτη: ανάγκες, στόχος AI και σχέδιο κατάρτισης. Χωρίς αυτήν η αίτηση απορρίπτεται" },
  declA: { step: "gov", title: "Υπεύθυνη δήλωση Α", hint: "Έχουμε έτοιμο το κείμενο, την εκδίδετε στο gov.gr. Αν οι εκπρόσωποι υπογράφουν από κοινού, μία από τον καθένα", look: "Υπεύθυνη δήλωση ν. 1599/1986 του νομίμου εκπροσώπου για την αίτηση στη δράση AI SKILLS (Υπόδειγμα Α), συμπληρωμένη", signed: true, form: "dilosi-a", about: "Ότι τα στοιχεία της αίτησης είναι αληθή και η επιχείρηση πληροί τους όρους. Την εκδίδει ο πελάτης στο gov.gr" },
  declB: { step: "declarations", title: "Δήλωση Β, μέγεθος επιχείρησης", hint: "Σας τη στέλνουμε συμπληρωμένη. Αρκεί απλή υπογραφή. Σε δίκτυα franchise υπογράφει ορκωτός ελεγκτής", look: "Υπεύθυνη δήλωση για την ιδιότητα ΜμΕ, μικρομεσαίας επιχείρησης (Υπόδειγμα Β), συμπληρωμένη", signed: true, accountant: true, form: "dilosi-b", about: "Ότι είναι μικρομεσαία, με εργαζόμενους, τζίρο και ενεργητικό, μαζί με τις συνδεδεμένες. Αρκεί απλή υπογραφή" },
  declC: { step: "declarations", title: "Δήλωση Γ, ενισχύσεις De Minimis", hint: "Σας τη στέλνουμε συμπληρωμένη. Ελέγξτε τα ποσά και υπογράψτε", look: "Υπεύθυνη δήλωση σώρευσης για ενισχύσεις ήσσονος σημασίας, de minimis (Υπόδειγμα Γ), συμπληρωμένη", signed: true, accountant: true, form: "dilosi-g", about: "Ποιες ενισχύσεις De Minimis έχουν πάρει η ίδια και οι συνδεδεμένες της" },
  declD: { step: "gov", title: "Δήλωση Δ, νέα θέση εργασίας", hint: "Έχουμε έτοιμο το κείμενο, την εκδίδετε στο gov.gr", look: "Υπεύθυνη δήλωση δέσμευσης δημιουργίας και διατήρησης νέας θέσης εργασίας ΤΝ (Υπόδειγμα Δ), συμπληρωμένη", signed: true, form: "dilosi-d", about: "Ότι θα δημιουργήσει τη νέα θέση AI και θα την κρατήσει τρία χρόνια μετά. Την εκδίδει ο πελάτης στο gov.gr" },
  maturity: { step: "company", title: "Τεχνολογική ωριμότητα", hint: "Απόφαση ολοκλήρωσης έργου ΕΣΠΑ ή τιμολόγια ψηφιακής επένδυσης. Δεν χρειάζεται αν έχετε ΚΑΔ 62 ή 63", look: "Απόφαση ολοκλήρωσης πράξης ΕΣΠΑ, τιμολόγιο λογισμικού ή εξοπλισμού πληροφορικής, ή άλλο αποδεικτικό ψηφιακού μετασχηματισμού" },
} satisfies Record<string, Doc>;
export type DocKey = keyof typeof DOCS;
export const DOC_KEYS = Object.keys(DOCS) as DocKey[];
export const docOf = (key: DocKey): Doc => DOCS[key];
/** Who has to bring a document. The customer never sees what is ours. */
export type By = "customer" | "accountant" | "dgsoft";
/** We write the study and the declarations, the customer only signs them. */
export const isOurs = (key: DocKey) => docOf(key).step === "declarations" || isGov(key);
/** Issued by the customer on gov.gr, with a text of ours. */
export const isGov = (key: DocKey): key is "declA" | "declD" => docOf(key).step === "gov";

export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_FILES = 5;

/** The call accepts PDF, JPG and PNG. The content decides, not the name. */
export function fileType(head: Uint8Array): "application/pdf" | "image/jpeg" | "image/png" | null {
  const starts = (...b: number[]) => b.every((x, i) => head[i] === x);
  return starts(0x25, 0x50, 0x44, 0x46) ? "application/pdf" : starts(0xff, 0xd8, 0xff) ? "image/jpeg" : starts(0x89, 0x50, 0x4e, 0x47) ? "image/png" : null;
}

// ── Which documents to ask for ──

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ.]/g, "").toUpperCase();
const t = AI_SKILLS.el.check;

/** Suggested from the legal form and the answers: at first only what the customer alone has. The admin has the last word. */
export function suggestDocs(request: { answers: [string, string][]; facts: [string, string][]; founded?: string | null }): { key: DocKey; on: boolean; why: string }[] {
  const form = plain(request.facts.find(([k]) => k === t.afm.fields.form)?.[1] ?? "");
  const answer = (q: "linked" | "job") => request.answers.find(([k]) => k === t.q[q].q)?.[1];
  const is = (re: RegExp) => re.test(form);
  const sole = is(/ΑΤΟΜΙΚ|ΦΥΣΙΚΟ ΠΡΟΣΩΠΟ|ΕΛΕΥΘΕΡ/);
  const social = is(/ΚΟΙΝΣΕΠ|ΚΟΙΝΩΝΙΚ|ΣΥΝΕΤΑΙΡΙΣΜΟΣ ΕΡΓΑΖ/);
  const ae = !social && is(/(^|[^Α-Ω])ΑΕ($|[^Α-Ω])|ΑΝΩΝΥΜ/);
  const epe = is(/ΕΠΕ($|[^Α-Ω])|ΠΕΡΙΟΡΙΣΜΕΝΗΣ/);
  const ike = is(/ΙΚΕ($|[^Α-Ω])|ΙΔΙΩΤΙΚΗ ΚΕΦ/);
  const double = ae || epe || ike;
  const years = request.founded ? closedYears(request.founded) : 2;
  const linked = answer("linked") !== t.no;
  const job = answer("job") === t.yes;
  const books = double ? "Τηρεί διπλογραφικά βιβλία" : "Μόνο αν τηρεί διπλογραφικά βιβλία";
  const tech = /^6[23]/.test(request.answers.find(([k]) => k === t.kad.q)?.[1] ?? "");
  const list: [DocKey, boolean, string][] = [
    ["statute", !sole, sole ? "Δεν χρειάζεται σε ατομική επιχείρηση" : form ? "Δεν είναι ατομική επιχείρηση" : "Δεν ξέρουμε τη νομική μορφή"],
    ["board", ae, ae ? "Επειδή είναι ΑΕ" : "Μόνο για ΑΕ"],
    ["shareholders", ae, ae ? "Επειδή είναι ΑΕ" : "Μόνο για ΑΕ"],
    ["representation", epe, "Για ΕΠΕ, αν δεν φαίνεται στο καταστατικό"],
    ["kalo", social, "Μόνο για κοινωνικές επιχειρήσεις"],
    ["licence", true, "Αν δεν απαιτείται, ετοιμάζουμε εμείς δήλωση"],
    ["owners", !sole, sole ? "Συνήθως δεν είναι υπόχρεη" : "Για όσους είναι υπόχρεοι"],
    ["accounts2025", double && years >= 1, books],
    ["accounts2024", double && years >= 2, years >= 2 ? books : "Δεν είχε κλεισμένη χρήση το 2024"],
    ["linked", linked, linked ? "Δεν αποκλείστηκε στο ερωτηματολόγιο" : "Απάντησε ότι δεν έχει"],
    ["goal", true, DOCS.goal.about],
    ["declA", true, DOCS.declA.about], ["declB", true, DOCS.declB.about], ["declC", true, DOCS.declC.about],
    ["declD", job, job ? DOCS.declD.about : "Μόνο αν γίνει πρόσληψη"],
    ["maturity", job && !tech, !job ? "Μόνο αν γίνει πρόσληψη" : tech ? "Δεν χρειάζεται, έχει ΚΑΔ 62 ή 63" : "Σκέφτεται πρόσληψη"],
  ];
  return list.map(([key, on, why]) => ({ key, on, why }));
}

// ── Is it the right file ──

/** ok: the AI confirmed it. wrong: the customer should change it. review: a person decides. */
export type FileState = "checking" | "ok" | "wrong" | "review" | "accepted" | "rejected";
export type AiReply = { readable?: unknown; match?: unknown; seen?: unknown; blank?: unknown; afm?: unknown; years?: unknown; signed?: unknown };

const short = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 120) : "");
const list = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => String(x).replace(/\D/g, ""));

/** The AI only reports what it sees. The decision is made here, and any doubt goes to a person. */
export function judge(key: DocKey, reply: AiReply, afm: string): { state: "ok" | "wrong" | "review"; note: string } {
  const doc = docOf(key);
  const seen = short(reply.seen);
  if (reply.readable === "no") return { state: "wrong", note: "Δεν διαβάζεται. Ανεβάστε πιο καθαρή εικόνα ή το αρχικό PDF." };
  if (doc.form && reply.blank === "yes") return { state: "wrong", note: "Είναι το κενό έντυπο. Ανεβάστε αυτό που σας στείλαμε συμπληρωμένο, με υπογραφή." };
  if (reply.match === "no") return { state: "wrong", note: seen ? `Μοιάζει με άλλο έγγραφο: ${seen}` : "Μοιάζει με άλλο έγγραφο." };
  if (reply.match !== "yes" || reply.readable !== "yes") return { state: "review", note: "Δεν είμαστε βέβαιοι ότι είναι το σωστό. Θα το δούμε εμείς." };
  const years = list(reply.years).filter((y) => y.length === 4);
  if (doc.year && years.length && !years.includes(doc.year)) return { state: "wrong", note: `Αφορά τη χρήση ${years.join(", ")}. Χρειαζόμαστε τη χρήση ${doc.year}.` };
  if (doc.year && !years.length) return { state: "review", note: "Δεν φαίνεται καθαρά σε ποια χρήση αφορά. Θα το δούμε εμείς." };
  if (doc.signed && reply.signed === "no") return { state: "wrong", note: "Λείπει η υπογραφή." };
  if (doc.signed && reply.signed !== "yes") return { state: "review", note: "Δεν φαίνεται καθαρά η υπογραφή. Θα το δούμε εμείς." };
  const found = list(reply.afm).filter((x) => x.length === 9);
  if (!doc.others && found.length && !found.includes(afm)) return { state: "review", note: "Γράφει άλλο ΑΦΜ από της επιχείρησης. Θα το δούμε εμείς." };
  const facts = [doc.year && `Χρήση ${doc.year}`, found.includes(afm) && "ίδιο ΑΦΜ με της επιχείρησης", doc.signed && "υπάρχει υπογραφή"].filter(Boolean).join(", ");
  return { state: "ok", note: facts ? facts[0].toUpperCase() + facts.slice(1) : "" };
}

// ── Where the file stands ──

export type DocState = "missing" | "checking" | "wrong" | "review" | "ok";

/** One document can have up to five files; the worst one decides. */
export function docState(files: { state: string }[]): DocState {
  const has = (...s: FileState[]) => files.some((f) => s.includes(f.state as FileState));
  return !files.length ? "missing" : has("wrong", "rejected") ? "wrong" : has("checking") ? "checking" : has("review") ? "review" : "ok";
}

export const REMIND_DAYS = 7;
export const daysSince = (d: Date, now = new Date()) => Math.floor((now.getTime() - d.getTime()) / 86_400_000);

export type Progress = { total: number; received: number; review: number; missing: DocKey[]; idle: number; overdue: boolean; remindedDays: number | null };

/** null: the link was never sent. */
export function progress(d: { docs: DocKey[]; files: { docKey: string; state: string }[]; sentAt: Date | null; lastUploadAt: Date | null; remindedAt: Date | null }, now = new Date()): Progress | null {
  if (!d.sentAt) return null;
  const states = d.docs.map((key) => [key, docState(d.files.filter((f) => f.docKey === key))] as const);
  const missing = states.filter(([, s]) => s === "missing" || s === "wrong").map(([k]) => k);
  const last = d.lastUploadAt && d.lastUploadAt > d.sentAt ? d.lastUploadAt : d.sentAt;
  const idle = daysSince(last, now);
  const remindedDays = d.remindedAt && d.remindedAt > last ? daysSince(d.remindedAt, now) : null;
  return { total: states.length, received: states.length - missing.length, review: states.filter(([, s]) => s === "review").length, missing, idle, remindedDays, overdue: missing.length > 0 && (remindedDays ?? idle) >= REMIND_DAYS };
}
