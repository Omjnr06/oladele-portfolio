import Link from "next/link";
import { CONTACT } from "./LegalPage";

const linkCls =
  "inline-flex min-h-10 items-center text-muted transition-[color] duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Bottom of every board/applications page: the policies and a way to reach a person. */
export function GrindFooter() {
  return (
    <footer data-no-rule className="mt-16 flex flex-wrap items-center gap-x-6 border-t border-line pt-4 text-sm">
      <Link href="/grind/privacy" className={linkCls}>Privacy</Link>
      <Link href="/grind/terms" className={linkCls}>Terms</Link>
      <a href={`mailto:${CONTACT}`} className={linkCls}>{CONTACT}</a>
    </footer>
  );
}
