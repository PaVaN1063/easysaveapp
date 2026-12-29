import Link from "next/link";
import Footer from "./Footer";
import Logo from "./Logo";

export default function Policy({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="policy">
      <Link href="/" aria-label="Back to EasySave"><Logo height={40} /></Link>
      <article className="rise"><h1>{title}</h1><p className="muted">Last updated 29 December 2026</p>{children}</article>
      <Footer />
    </main>
  );
}
