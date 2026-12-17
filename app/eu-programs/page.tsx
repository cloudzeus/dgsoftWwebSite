"use client";

import { useState, useRef } from "react";
import { trackConversion } from "@/lib/conversions";
import Navigation from "../components/Navigation";
import Footer from "../components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, GraduationCap, TrendingUp, HandCoins, Building2, Globe2, Smartphone, X, Search, Loader2, Video, CheckCircle } from "lucide-react";
import Link from "next/link";
import { useLocale } from "../context/LocaleContext";
import db from "../../data/db.json";
import Faq from "../components/Faq";
import AiSkillsBanner from "../components/AiSkillsBanner";
import { submitContactForm } from "@/app/lib/actions/contact";

const iconMap: Record<string, typeof Smartphone> = {
    Smartphone,
    HandCoins,
    TrendingUp,
    Building2,
    GraduationCap,
};

export default function EUProgramsPage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [vat, setVat] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [address, setAddress] = useState("");
    const [zipCode, setZipCode] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [employees, setEmployees] = useState("");
    const [closedYears, setClosedYears] = useState("");
    const [avgTurnover, setAvgTurnover] = useState("");
    const [contactTime, setContactTime] = useState("morning");
    const [contactMethod, setContactMethod] = useState("phone");
    const mountedAt = useRef(Date.now());
    const [honeypot, setHoneypot] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [teamsResult, setTeamsResult] = useState<{ joinUrl: string; subject: string; start: string } | null>(null);
    const locale = useLocale();
    const programs = (db as any).euPrograms || [];

    const handleFetchVat = async () => {
        if (!vat) return;
        setIsLoading(true);
        try {
            const res = await fetch("/api/vat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ afm: vat })
            });
            const data = await res.json();
            if (data.basic_rec) {
                setCompanyName(data.basic_rec.onomasia || "");
                const addr = `${data.basic_rec.postal_address || ""} ${data.basic_rec.postal_address_no || ""}`.trim();
                setAddress(addr);
                setZipCode(data.basic_rec.postal_zip_code || "");
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async () => {
        setSubmitError(null);
        setTeamsResult(null);
        if (contactMethod === "teams") {
            if (!email?.trim()) {
                setSubmitError(locale === "el" ? "Το email είναι απαραίτητο για Teams." : "Email is required for Teams.");
                return;
            }
            setIsLoading(true);
            try {
                const res = await fetch("/api/eu-programs/teams-request", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: email.trim(),
                        companyName: companyName.trim() || undefined,
                        vat: vat.trim() || undefined,
                        address: address.trim() || undefined,
                        zipCode: zipCode.trim() || undefined,
                        phone: phone.trim() || undefined,
                        employees: employees.trim() || undefined,
                        closedYears: closedYears.trim() || undefined,
                        avgTurnover: avgTurnover.trim() || undefined,
                        contactTime,
                        website: honeypot,
                        elapsedMs: Date.now() - mountedAt.current,
                    }),
                });
                const data = await res.json();
                if (!res.ok) {
                    setSubmitError(data.error ?? (locale === "el" ? "Αποτυχία αιτήματος." : "Request failed."));
                    return;
                }
                setTeamsResult({ joinUrl: data.joinUrl, subject: data.subject, start: data.start });
                trackConversion("euProgramRequest");
                setIsModalOpen(false);
            } catch (err) {
                setSubmitError(locale === "el" ? "Σφάλμα δικτύου. Δοκιμάστε ξανά." : "Network error. Please try again.");
            } finally {
                setIsLoading(false);
            }
            return;
        }
        if (!email.trim()) {
            setSubmitError(locale === "el" ? "Συμπληρώστε το email σας για να σας απαντήσουμε." : "Enter your email so we can reply.");
            return;
        }
        if (!phone.trim()) {
            setSubmitError(locale === "el" ? "Συμπληρώστε το τηλέφωνό σας για να σας καλέσουμε." : "Enter your phone number so we can call you.");
            return;
        }
        setIsLoading(true);
        const res = await submitContactForm({
            name: companyName.trim() || email.trim(),
            email: email.trim(),
            company: companyName.trim(),
            message: [
                "Αίτημα ελέγχου επιλεξιμότητας (Ευρωπαϊκά Προγράμματα)",
                `ΑΦΜ: ${vat || "—"}`,
                `Τηλέφωνο: ${phone}`,
                `Διεύθυνση: ${address || "—"} ${zipCode}`,
                `Εργαζόμενοι: ${employees || "—"}`,
                `Κλεισμένες χρήσεις: ${closedYears || "—"}`,
                `Μέσος κύκλος εργασιών: ${avgTurnover || "—"}`,
                `Ώρα επικοινωνίας: ${contactTime}`,
            ].join("\n"),
            website: honeypot,
            elapsedMs: Date.now() - mountedAt.current,
        }).catch(() => ({ success: false, error: undefined }));
        setIsLoading(false);
        if (!res.success) {
            setSubmitError(res.error ?? (locale === "el" ? "Δεν στάλθηκε. Δοκιμάστε ξανά ή καλέστε στο 210 5711581." : "Not sent. Try again or call +30 210 5711581."));
            return;
        }
        trackConversion("euProgramRequest");
        setIsModalOpen(false);
        alert(locale === "el" ? "Το αίτημά σας καταχωρήθηκε! Θα επικοινωνήσουμε μαζί σας σύντομα." : "Your request has been submitted! We will contact you soon.");
    };

    return (
        <main className="min-h-screen bg-monks-black flex flex-col relative">
            <Navigation />
            {teamsResult && (
                <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[90] max-w-md mx-4 bg-monks-gray border border-monks-accent/30 rounded-xl p-4 shadow-xl flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-monks-red-light shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                        <p className="text-white font-medium mb-1">{locale === "el" ? "Η συνάντηση ορίστηκε" : "Meeting scheduled"}</p>
                        <p className="text-monks-light text-sm mb-2">{teamsResult.subject}</p>
                        <p className="text-monks-light text-xs mb-3">{locale === "el" ? "Σας στάλθηκε email με τον σύνδεσμο Teams." : "Check your email for the Teams link."}</p>
                        <a
                            href={teamsResult.joinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 bg-monks-accent text-white font-semibold px-4 py-2 rounded-lg hover:bg-monks-red-dark transition-colors text-sm"
                        >
                            <Video className="h-4 w-4" />
                            {locale === "el" ? "Άνοιγμα Teams" : "Open Teams"}
                        </a>
                    </div>
                    <button
                        type="button"
                        onClick={() => setTeamsResult(null)}
                        className="text-monks-light hover:text-white p-1"
                        aria-label="Close"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>
            )}

            <AiSkillsBanner underNav />

            {/* Hero Section */}
            <section className="relative pt-24 pb-12 overflow-hidden">
                <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-monks-red-dark/30 rounded-full blur-[150px] -translate-y-1/2" />
                <div className="absolute bottom-0 right-0 w-[800px] h-[800px] bg-monks-accent/10 rounded-full blur-[150px] translate-y-1/3 translate-x-1/3" />

                <div className="max-w-[1800px] mx-auto px-6 md:px-12 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                    >
                        <h1 className="text-display-sm md:text-display-md font-bold text-white mb-6 leading-[1.1]">
                            {locale === "el" ? <>Ευρωπαϊκά <span className="gradient-text">Προγράμματα</span></> : <>European <span className="gradient-text">Programs</span></>}
                        </h1>
                        <p className="text-xl text-monks-light max-w-3xl leading-relaxed mb-8">
                            {locale === "el"
                                ? "Αξιοποιήστε τα τρέχοντα ευρωπαϊκά και εθνικά προγράμματα επιδότησης. Σας βοηθάμε να πετύχετε την απόλυτη ψηφιακή αναβάθμιση της επιχείρησής σας, αναλαμβάνοντας όλη τη διαδικασία υποβολής και υλοποίησης."
                                : "Make the most of current European and national funding programs. We help you achieve full digital upgrade of your business, handling the entire submission and implementation process."}
                        </p>

                        <div className="flex flex-wrap gap-3">
                            <button
                                onClick={() => setIsModalOpen(true)}
                                className="bg-monks-accent text-white hover:bg-monks-red-dark font-semibold px-8 py-4 rounded-full transition-all duration-300"
                            >
                                {locale === "el" ? "Ελέγξτε την Επιλεξιμότητά σας" : "Check Your Eligibility"}
                            </button>
                            <Link
                                href="/espa-ylopoiisi"
                                className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 font-semibold text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-monks-accent"
                            >
                                {locale === "el" ? "Πώς λειτουργεί η διαδικασία" : "How the process works"}
                            </Link>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Programs Grid */}
            <section className="pt-12 pb-24 relative flex-grow">
                <div className="max-w-[1800px] mx-auto px-6 md:px-12">
                    <div className="grid md:grid-cols-2 gap-8">
                        {programs.map((program: any, index: number) => {
                            const lang = program[locale] || program.el || {};
                            const Icon = iconMap[program.icon] || Smartphone;
                            return (
                                <Link href={`/eu-programs/${program.slug}`} key={program.slug || index}>
                                    <motion.div
                                        initial={{ opacity: 0, y: 40 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true, amount: 0.2 }}
                                        transition={{ duration: 0.6, delay: index * 0.1, ease: "backOut" }}
                                        className="group relative h-full"
                                    >
                                        <div className="relative h-full flex flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-monks-gray via-monks-dark to-monks-black border border-white/5 hover:border-monks-accent/30 transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_20px_40px_-15px_rgba(230,0,0,0.15)] p-10 mt-1">

                                            <div className="absolute bottom-0 right-0 p-8 opacity-0 group-hover:opacity-100 transform translate-x-4 group-hover:translate-x-0 transition-all duration-500">
                                                <ArrowUpRight className="w-8 h-8 text-monks-red-light" />
                                            </div>

                                            <div className="flex justify-between items-start mb-8 relative z-10">
                                                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-monks-accent/10 transition-colors duration-500 outline outline-1 outline-white/10 group-hover:outline-monks-accent/20">
                                                    <Icon className="w-8 h-8 text-white group-hover:text-monks-red-light transition-colors duration-500" />
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-xs text-monks-light tracking-wide block mb-1">{locale === "el" ? "Προϋπολογισμός" : "Budget"}</span>
                                                    <span className="font-bold text-monks-red-light bg-monks-accent/10 px-3 py-1 rounded-full text-sm shadow-sm backdrop-blur-sm">
                                                        {lang.amount || ""}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="mb-4 text-sm font-medium text-white/70 tracking-wider flex items-center gap-2">
                                                <Globe2 className="w-4 h-4 text-white/60 group-hover:text-monks-red-light transition-colors duration-300" />
                                                {lang.category || ""}
                                            </div>

                                            <h3 className="text-2xl font-bold text-white mb-4 group-hover:text-monks-red-light transition-colors duration-500 pr-8">
                                                {lang.title || ""}
                                            </h3>

                                            <p className="text-monks-light leading-relaxed flex-grow">
                                                {lang.desc || ""}
                                            </p>

                                        </div>
                                    </motion.div>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </section>

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                        <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="eu-modal-title"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-monks-gray border border-white/10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 md:p-8 relative shadow-2xl"
                        >
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                aria-label={locale === "el" ? "Κλείσιμο" : "Close"}
                                className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
                            >
                                <X className="w-6 h-6" aria-hidden="true" />
                            </button>

                            <h2 id="eu-modal-title" className="text-2xl font-bold text-white mb-6">{locale === "el" ? "Στοιχεία Επικοινωνίας" : "Contact Details"}</h2>

                            {/* Honeypot: invisible to people, filled by bots. */}
                            <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
                                <label htmlFor="eu-website">Website</label>
                                <input id="eu-website" type="text" name="website" tabIndex={-1} autoComplete="off"
                                    value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                            </div>

                            <div className="space-y-5">
                                <div>
                                    <label htmlFor="eu-vat" className="block text-sm font-medium text-monks-light mb-2">ΑΦΜ / VAT Number</label>
                                    <div className="flex gap-2">
                                        <input
                                            id="eu-vat"
                                            type="text"
                                            value={vat}
                                            onChange={(e) => setVat(e.target.value)}
                                            placeholder={locale === "el" ? "π.χ. 801946016" : "e.g. 801946016"}
                                            className="flex-grow bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleFetchVat}
                                            disabled={isLoading || !vat}
                                            aria-label={locale === "el" ? "Αναζήτηση ΑΦΜ" : "Search VAT"}
                                            className="bg-white/10 hover:bg-white/20 text-white px-4 rounded-lg flex items-center justify-center transition-colors disabled:opacity-50"
                                        >
                                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin text-monks-red-light" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
                                        </button>
                                    </div>
                                    <p className="text-xs text-monks-light mt-1">{locale === "el" ? "Συμπληρώστε το ΑΦΜ και κάντε αναζήτηση για αυτόματη συμπλήρωση." : "Enter VAT number and search for auto-fill."}</p>
                                </div>

                                <div>
                                    <label htmlFor="eu-company" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Όνομα Εταιρίας" : "Company Name"}</label>
                                    <input
                                        id="eu-company"
                                        type="text"
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="eu-address" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Διεύθυνση" : "Address"}</label>
                                        <input
                                            id="eu-address"
                                            type="text"
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="eu-zip" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Τ.Κ. (Zip Code)" : "Zip Code"}</label>
                                        <input
                                            id="eu-zip"
                                            type="text"
                                            value={zipCode}
                                            onChange={(e) => setZipCode(e.target.value)}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="eu-phone" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Τηλέφωνο Επικοινωνίας" : "Contact Phone"}</label>
                                        <input
                                            id="eu-phone"
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder={locale === "el" ? "π.χ. 2101234567" : "e.g. 2101234567"}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="eu-email" className="block text-sm font-medium text-monks-light mb-2">Email</label>
                                        <input
                                            id="eu-email"
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="π.χ. email@company.gr"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label htmlFor="eu-employees" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Εργαζόμενοι" : "Employees"}</label>
                                        <input
                                            id="eu-employees"
                                            type="number"
                                            value={employees}
                                            onChange={(e) => setEmployees(e.target.value)}
                                            placeholder={locale === "el" ? "π.χ. 12" : "e.g. 12"}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="eu-closed-years" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Κλεισμένες χρήσεις" : "Closed years"}</label>
                                        <input
                                            id="eu-closed-years"
                                            type="number"
                                            value={closedYears}
                                            onChange={(e) => setClosedYears(e.target.value)}
                                            placeholder={locale === "el" ? "π.χ. 2" : "e.g. 2"}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="eu-turnover" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Μέσος κύκλος εργασιών (€)" : "Average turnover (€)"}</label>
                                        <input
                                            id="eu-turnover"
                                            type="number"
                                            value={avgTurnover}
                                            onChange={(e) => setAvgTurnover(e.target.value)}
                                            placeholder="e.g. 100000"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="eu-contact-time" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Ιδανική Ώρα Επικοινωνίας" : "Preferred Contact Time"}</label>
                                        <select
                                            id="eu-contact-time"
                                            value={contactTime}
                                            onChange={(e) => setContactTime(e.target.value)}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-monks-accent transition-colors appearance-none"
                                        >
                                            <option value="morning">{locale === "el" ? "Πρωί (09:00 - 12:00)" : "Morning (09:00 - 12:00)"}</option>
                                            <option value="afternoon">{locale === "el" ? "Μεσημέρι (12:00 - 15:00)" : "Noon (12:00 - 15:00)"}</option>
                                            <option value="evening">{locale === "el" ? "Απόγευμα (15:00 - 18:00)" : "Afternoon (15:00 - 18:00)"}</option>
                                        </select>
                                    </div>
                                    <div>
                                        <span id="eu-contact-method-label" className="block text-sm font-medium text-monks-light mb-2">{locale === "el" ? "Τρόπος Επικοινωνίας" : "Contact Method"}</span>
                                        <div role="group" aria-labelledby="eu-contact-method-label" className="flex bg-white/5 border border-white/10 rounded-lg overflow-hidden p-1">
                                            <button
                                                type="button"
                                                onClick={() => setContactMethod("phone")}
                                                aria-pressed={contactMethod === 'phone'}
                                                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${contactMethod === 'phone' ? 'bg-monks-accent text-white' : 'text-monks-light hover:text-white'}`}
                                            >
                                                {locale === "el" ? "Τηλέφωνο" : "Phone"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setContactMethod("teams")}
                                                aria-pressed={contactMethod === 'teams'}
                                                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${contactMethod === 'teams' ? 'bg-monks-accent text-white' : 'text-monks-light hover:text-white'}`}
                                            >
                                                Microsoft Teams
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {submitError && (
                                    <p role="alert" className="text-sm text-red-400">{submitError}</p>
                                )}
                                <button
                                    type="button"
                                    className="w-full bg-monks-accent text-white font-semibold py-3 rounded-lg hover:bg-monks-red-dark transition-colors mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                    onClick={handleSubmit}
                                    disabled={isLoading}
                                >
                                    {isLoading ? (locale === "el" ? "Αποστολή…" : "Submitting…") : (locale === "el" ? "Υποβολή Αιτήματος" : "Submit Request")}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <Faq faqKey="espa" />

            <Footer />
        </main>
    );
}
