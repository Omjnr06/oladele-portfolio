// Below this a number is left out entirely: a count like "2 offers" in a small beta could point to a person.
export const MIN_PUBLIC = 10;

const monthYear = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * The totals shown in public (the case study), from grind_usage_stats() and the Apply-link click count.
 * Each appears only once it reaches MIN_PUBLIC; anything missing, broken or smaller is simply not there.
 */
export function pickPublic(usage, opened) {
  const u = usage && !usage.error ? usage : {};
  const all = [
    { id: "applications", label: "Internships logged", value: u.applications, note: "by everyone using it" },
    { id: "students", label: "Students signed up", value: u.accounts },
    { id: "interviews", label: "Reached an interview", value: u.interviews },
    { id: "offers", label: "Offers", value: u.offers },
    { id: "opened", label: "Apply links opened", value: opened, note: "from the board" },
    { id: "companies", label: "Companies applied to", value: u.companies },
    { id: "roles", label: "Roles tracked", value: u.roles_tracked, note: u.first_role_seen ? `since ${monthYear(u.first_role_seen)}` : undefined },
    { id: "runs", label: "Pipeline runs", value: u.runs_ok, note: "one every 15 minutes" },
  ];
  return all.filter((n) => Number.isFinite(n.value) && n.value >= MIN_PUBLIC);
}
