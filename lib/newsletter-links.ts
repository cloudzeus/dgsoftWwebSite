/** Newsletter links go through dgsoft.gr to count clicks. Mailgun's own tracking address has no valid https certificate, so it is off. */
import { createHmac, timingSafeEqual } from "node:crypto";

const secret = () => {
  const s = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
};
const sign = (recipient: string, url: string) => createHmac("sha256", secret()).update(`newsletter-click\n${recipient}\n${url}`).digest("base64url");

/** Signed, so the address cannot be used to send people anywhere else. */
export function clickUrl(site: string, recipient: string, url: string) {
  return `${site}/newsletter/click?${new URLSearchParams({ r: recipient, u: url, s: sign(recipient, url) })}`;
}

export function validClick(recipient: string, url: string, signature: string) {
  const a = Buffer.from(signature), b = Buffer.from(sign(recipient, url));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Call before the unsubscribe link is filled in, so that one stays direct. */
export const countClicks = (html: string, site: string, recipient: string) =>
  html.replace(/(<a\b[^>]*?\shref=)(["'])(https?:\/\/.*?)\2/gi, (_, start, quote, url) => `${start}"${clickUrl(site, recipient, url.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")).replace(/&/g, "&amp;")}"`);
