import { connection } from "next/server";
import { CONTACT, LegalPage } from "../components/LegalPage";
import { NAME } from "@/lib/grind/brand";

export const metadata = {
  title: `Terms | ${NAME}`,
  description: `The rules for using ${NAME}, the free job board and application tracker.`,
};

export default async function TermsPage() {
  // Per request, like every /grind page: src/proxy.js gives /grind a per-request script nonce, and a
  // page built once at build time has no nonce, so the browser would block all of its scripts.
  await connection();
  return (
    <LegalPage title="Terms" other={{ href: "/grind/privacy", label: "Privacy policy" }}>
      <section>
        <p>
          {NAME} is a free tool built and run by Oladele Magbadelo. By using it you agree to these terms.
        </p>
      </section>

      <section>
        <h2>What {NAME} is</h2>
        <p>
          A board of internship and new grad postings gathered from public trackers every 15 minutes, plus a private place to
          track your own applications. Postings come from other people&apos;s lists: they can be wrong, out of date or already
          closed, so check the employer&apos;s own page before you rely on one. {NAME} isn&apos;t affiliated with the companies it lists.
        </p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>Keep your email account secure: anyone who can read it can sign in to {NAME} as you.</li>
          <li>What you log is yours. You can export it or delete it at any time (see the <a href="/grind/privacy">privacy policy</a>).</li>
        </ul>
      </section>

      <section>
        <h2>Fair use</h2>
        <p>Don&apos;t use {NAME} to:</p>
        <ul>
          <li>scrape it, or hit it with automated requests;</li>
          <li>send sign in emails to addresses that aren&apos;t yours;</li>
          <li>try to reach anyone else&apos;s data or get around its limits;</li>
          <li>store anything illegal or anyone else&apos;s private information in your notes.</li>
        </ul>
        <p>Accounts that do may be suspended or deleted.</p>
      </section>

      <section>
        <h2>No guarantees</h2>
        <p>
          {NAME} is provided as it is,complete or error-free. Keep
          your own copy of anything important. To the extent the law allows, I&apos;m not liable for
          missed postings, lost data or decisions you make using {NAME}. {NAME} may change, or stop, at any time; if it stops,
          signed-in users will get a chance to export first.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If these terms change in a way that matters, the date at the top changes and signed-in users will see a note. Questions
          go to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
