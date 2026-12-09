import { connection } from "next/server";
import { CONTACT, LegalPage } from "../components/LegalPage";
import { NAME } from "@/lib/grind/brand";

export const metadata = {
  title: `Privacy | ${NAME}`,
  description: `What ${NAME} stores about you, who handles it, and how to export or delete it.`,
};

export default async function PrivacyPage() {
  // Per request, like every /grind page: src/proxy.js gives /grind a per-request script nonce, and a
  // page built once at build time has no nonce, so the browser would block all of its scripts.
  await connection();
  return (
    <LegalPage title="Privacy" other={{ href: "/grind/terms", label: "Terms" }}>
      <section>
        <p>
          {NAME} is a free job board and application tracker run by Oladele Magbadelo. This page says what it keeps
          about you and why, in plain terms.
        </p>
      </section>

      <section>
        <h2>Without an account</h2>
        <p>
          The board is public, and accessible without an account. Like the rest of magbadelojr.com, the site counts page views with
          Vercel Analytics and measures loading speed with Vercel Speed Insights. Neither uses cookies or identifies you.
        </p>
        <p>
          {NAME} also counts a few clicks, such as how often a posting&apos;s Apply link is opened or a button on the {NAME} home page
          is used. Each count records the click, the page and the site&apos;s look at the time, and nothing that identifies you. Nothing
          is counted if your browser sends Do Not Track or Global Privacy Control.
        </p>
      </section>

      <section>
        <h2>With an account</h2>
        <ul>
          <li><strong>Who you are:</strong> your name and email address.</li>
          <li><strong>Your applications:</strong> what you log or mark applied (company, role, link, location, where you found it, status, date and notes), when each status changed, and your settings.</li>
          <li><strong>Signing in:</strong> each signed-in session records the device&apos;s IP address and browser, and lasts up to 30 days. With Google sign-in, the sign-in tokens Google issues are stored with your account. This website only asks Google for your basic profile and email address, and never uses the tokens to read anything else.</li>
          <li><strong>Stopping abuse:</strong> sign-in attempts are rate-limited using short counters keyed by IP address, and sign-in emails are limited per address using a one-way hash of it.</li>
          <li><strong>Links you paste:</strong> when you paste a posting link into Log application, {NAME}&apos;s server opens that page to read the company and role. Only what you save is kept.</li>
        </ul>
        <p>{NAME} has no passwords to leak. You sign in with Google or with a one time email link.</p>
      </section>

      <section>
        <h2>Who handles it</h2>
        <ul>
          <li><strong>Neon</strong> Serverless Postgres Database.</li>
          <li><strong>Vercel</strong> hosts the site and keeps short lived request logs.</li>
          <li><strong>Resend API</strong> sends the sign in emails.</li>
          <li><strong>Google</strong>, only if you choose to sign in with it.</li>
          <li><strong>Supabase</strong> stores the anonymous click counts.</li>
        </ul>
        <p>
          Each person&apos;s applications are locked to their account inside the database itself, so one person&apos;s data
          can&apos;t show up for another. The site does add up totals across everyone, such as how many applications have been
          logged or have reached an interview, and those totals never include anyone&apos;s details.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li><strong>Take it with you:</strong> Export CSV on the Applications page downloads everything you&apos;ve logged.</li>
          <li><strong>Remove one:</strong> a removed application can be brought back for 30 days, then it&apos;s deleted for good.</li>
          <li>
            <strong>Delete everything:</strong> Delete my account (in the account menu) deletes your account, sessions,
            applications, history and settings right away. The rate limit counters aren&apos;t linked to your account and
            expire on their own. Copies can remain in the database provider&apos;s short-term backups until those roll over.
          </li>
        </ul>
        <p>
          For anything else, including a copy of what&apos;s stored about you or a correction, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If this changes in a way that matters, the date at the top changes too.
          {NAME} isn&apos;t meant for children under 13.
        </p>
      </section>
    </LegalPage>
  );
}
