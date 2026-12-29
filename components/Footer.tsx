import Link from "next/link";
import { AUTHOR, SITE_NAME } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="footer">
      <p>Designed and developed by <a href={AUTHOR.url} target="_blank" rel="noopener">{AUTHOR.name}</a></p>
      <nav aria-label="Policies"><span>© {new Date().getFullYear()} {SITE_NAME}</span><Link href="/privacy">Privacy</Link><Link href="/cookies">Cookies</Link><Link href="/terms">Terms</Link></nav>
    </footer>
  );
}
