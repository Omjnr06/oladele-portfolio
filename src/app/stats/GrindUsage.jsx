const n = (v) => Number(v ?? 0).toLocaleString();

function Tile({ label, value, note }) {
  return (
    <div className="border-t border-line pt-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-2xl tabular-nums text-fg">{value}</dd>
      {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
    </div>
  );
}

/**
 * The owner's view of Grind usage: totals only (see grind_usage_stats). "Not counting you" figures
 * leave out the owner account, whose imported history would otherwise swamp a small beta.
 */
export function GrindUsage({ usage }) {
  if (!usage) return null;
  if (usage.error) {
    return (
      <section className="mt-12">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Grind usage</h2>
        <p className="mt-3 text-sm text-muted">{usage.error}</p>
      </section>
    );
  }
  const weekly = usage.weekly ?? [];
  return (
    <section className="mt-12">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Grind usage</h2>
      <p className="mt-2 text-sm text-muted">Totals only. &ldquo;Not counting you&rdquo; leaves out the owner account.</p>
      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
        <Tile label="Accounts" value={n(usage.accounts_not_owner)} note={`not counting you · ${n(usage.accounts_7d)} new this week`} />
        <Tile label="Active, last 7 days" value={n(usage.active_7d)} note={`${n(usage.active_30d)} in the last 30`} />
        <Tile label="Applications logged" value={n(usage.applications_not_owner)} note={`not counting you · ${n(usage.applications_7d)} this week · ${n(usage.applications)} with yours`} />
        <Tile label="People logging applications" value={n(usage.people_with_applications)} />
        <Tile label="Reached an interview" value={n(usage.interviews_not_owner)} note={`${n(usage.interviews)} with yours`} />
        <Tile label="Offers" value={n(usage.offers_not_owner)} note={`${n(usage.offers)} with yours`} />
        <Tile label="Companies applied to" value={n(usage.companies)} note="everyone, including you" />
        <Tile label="Roles tracked" value={n(usage.roles_tracked)} note={`${n(usage.roles_open)} open now`} />
        <Tile label="Pipeline runs" value={n(usage.runs_ok)} note={usage.first_role_seen ? `first role seen ${String(usage.first_role_seen).slice(0, 10)}` : null} />
      </dl>

      {weekly.length > 0 && (
        <table className="mt-10 w-full text-sm">
          <caption className="mb-3 text-left font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Last 12 weeks, not counting you</caption>
          <thead>
            <tr className="border-b border-line text-left font-mono text-[11px] text-muted">
              <th className="py-2 font-normal">Week of</th>
              <th className="py-2 text-right font-normal">Sign-ups</th>
              <th className="py-2 text-right font-normal">Applications</th>
            </tr>
          </thead>
          <tbody>
            {weekly.map((w) => (
              <tr key={w.week} className="border-b border-line/60">
                <td className="py-2 font-mono">{w.week}</td>
                <td className="py-2 text-right font-mono tabular-nums">{w.signups}</td>
                <td className="py-2 text-right font-mono tabular-nums">{w.applications}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
