// Grind's case study (/projects/grind). Rendered by the normal CaseStudy component, so it works in every look.
// The hero (showcase "grind-live") is the live board reel plus public totals from /api/grind/public.
// Version history: real commits, newest last. Add an entry each time Grind ships something worth telling.
import { NAME } from "../../lib/grind/brand.js";

export const grind = {
  id: "grind",
  slug: "grind",
  project: "grind",
  title: NAME,
  badge: { label: "Solo build", color: "accent" },
  kicker: "Next.js · Python · Postgres",
  summary: `Your whole internship search in one place: every new internship and new-grad role, refreshed every 15 minutes, next to a tracker for every application you send. ${NAME} started as a script that pinged my phone and is now in public beta.`,
  marginNote: "started as a hashmap",
  stage: "Public beta · since December 2026",
  showcase: "grind-live",
  actions: [
    { label: `Open ${NAME}`, href: "/grind", icon: "external", color: "accent", internal: true },
    { label: "GitHub", href: "https://github.com/Omjnr06/grind-backend", icon: "document", color: "accent-2" },
  ],
  modern: { file: "grind.md", prompt: "omj@grind:~$", glow: "accent" },
  sections: [
    {
      id: "why",
      label: "Why I built it",
      blocks: [
        // PLACEHOLDER: Junior rewrites this section in his own words.
        { type: "heading", text: "Why I built it", color: "accent" },
        { type: "text", body: "Last year I applied to internships rather late in the process without any direct goal, plan, or way to track where I was applying and how I was applying. In this super competitive market, finding roles a week after they opened is most likely going to lead to absolutely nothing. I was discouraged after second year, so going into thes summer I knew I had to build something to better streamline that process." },
        { type: "text", body: "In almost every coffee chat I had with people who had successfully signed,I was told the same thing: apply as early as possibile. Recruiters read the first applications most closely, and some roles close within hours. That advice is only useful if you hear about a role as soon as it opens, so I built something that would tell me." },
        { type: "text", body: "I started showing my friends my tool, and how it had helped me secure a way better response rate. That's when it stopped being a script for me and became something to build properly for other students." },
        { type: "text", body: "I'm building this out with the number 1 intention of still just helping people. I think that the most important and best projects are built to help other people solve a problem, and thats what I'm attmepting to do." },
      ],
    },
    {
      id: "history",
      label: "Version history",
      blocks: [
        { type: "heading", text: "Version history", color: "accent" },
        { type: "text", variant: "lead", body: "Every stage is a real commit. From a dictionary on a cron job to a product with accounts." },
        {
          type: "log",
          entries: [
            {
              hash: "4f6b5a4",
              repo: "Grind",
              date: "Jul 17, 2026",
              title: "feat: internship ping alert system pulling from public repos",
              body: "A Python script on a GitHub Actions cron, every 15 minutes. It read public internship lists, remembered every posting in a dictionary keyed by its link, and pushed anything new to my phone. The first run recorded everything without alerting, so I wasn't hit with 700 pings at once.",
              code: `for p in postings:
    key = p["url_key"]
    prev = state.get(key)
    reopened = bool(prev) and not prev.get("is_open", True) and p["is_open"]
    is_new = prev is None or reopened
    if is_new and not seeding:
        if tier == "A":
            a_new.append(p)`,
            },
            {
              hash: "cbf2f7e",
              repo: "Grind",
              date: "Jul 25, 2026",
              title: "feat: added open roles.json for the website dashboard",
              body: "Each run wrote every open role to a JSON file, and the first /grind page on this site read it. An Applied button in each alert logged the role to a Notion table.",
              code: `def write_open_roles(open_roles, now):
    open_roles.sort(key=lambda r: (r["tier"], r["company"].lower()))
    with open("open_roles.json", "w") as f:
        json.dump(payload, f)`,
            },
            {
              hash: "8c0093f",
              repo: "Grind",
              date: "Jul 28, 2026",
              title: "feat: added digest extra to send the pipeline to friends",
              body: "Friends started asking for the list, so a daily email digest went out to them too.",
            },
            {
              hash: "d1bde9a",
              repo: "Grind",
              date: "Aug 6, 2026",
              title: "feat: added Simplify as a source, new dedup logic",
              body: "A third source meant the same role arrived under different links. Postings now also match on company, title and location, so one role is one alert.",
              code: `def _content_key(p):
    def n(s):
        return re.sub(r"[^a-z0-9]", "", (s or "").lower())
    return (n(p["company"]), n(p["title"]), n(p["location"]))`,
            },
            {
              hash: "d0f7324",
              repo: "Grind",
              date: "Oct 26, 2026",
              title: "feat: friend emails for anyone, product manager roles",
              body: "The recipient list moved into Notion so anyone could sign up for emails, each person got the US or Canadian roles they wanted, and product manager roles got their own track.",
            },
            {
              hash: "2b62ec6",
              repo: "oladele-portfolio",
              date: "Nov 4, 2026",
              title: "feat: rebuilt the grind page",
              body: "The board became a real page: filters saved in the link so an email can open a filtered view, keyboard shortcuts, roles grouped by how new they are, and a private dashboard of my own applications.",
            },
            {
              hash: "6ded407",
              repo: "grind-backend",
              date: "Dec 5, 2026",
              title: "feat: self-sustaining engine writing to a database",
              body: `${NAME} moved into its own repo. Postgres on Neon replaced the JSON state file, and each run saves everything it found in one transaction or nothing at all.`,
              code: `insert into seen (url_key, is_open, tier, track, company, title, first_seen)
values (%s, %s, %s, %s, %s, %s, %s)
on conflict (url_key) do update set
  is_open = excluded.is_open, tier = excluded.tier, ...`,
            },
            {
              hash: "80395c6",
              repo: "grind-backend",
              date: "Dec 6, 2026",
              title: "feat: sign-in with row-level security built in",
              body: "Accounts: sign in with Google or an emailed link. Postgres itself checks that each person only ever reads their own applications, so a bug in the site's code still can't show one student's list to another.",
              code: `create policy own_rows on applications
  using (user_id = current_setting('app.user_id', true))
  with check (user_id = current_setting('app.user_id', true));`,
            },
            {
              hash: "872559e",
              repo: "grind-backend",
              date: "Dec 7, 2026",
              title: "feat: status history for applications",
              body: "Every status change is kept, so the tracker can show how long each application sat at each stage.",
            },
            {
              hash: "51af560",
              repo: "oladele-portfolio",
              date: "Dec 9, 2026",
              title: "feat: home page with the live board reel, public beta",
              body: `${NAME} got a home page and opened to its first beta users, with anonymous totals feeding the numbers at the top of this page.`,
            },
            {
              hash: "a7d45b6",
              repo: "grind-backend",
              date: "Dec 10, 2026",
              title: "feat: data, quant and hardware tracks",
              body: "Roles now sort into five tracks instead of two, going by each tracker's own category first and job titles second. Hardware roles the old bot used to drop were added quietly, dated by when they were posted, so they didn't bury the board as new.",
            },
            {
              hash: "512e0e0",
              repo: "grind-backend",
              date: "Dec 23, 2026",
              title: "fix: stop downloading the whole history every run",
              body: "Grind hit its database's monthly data-transfer limit, because every run downloaded every role it had ever seen. Now each run keeps a copy between runs and checks one version number first, so the database only sends what changed.",
            },
            {
              hash: "03a643b",
              repo: "grind-backend",
              date: "Dec 29, 2026",
              title: "feat: keep job ids from links",
              body: "Two different IBM roles shared one careers page, so Grind treated them as one role and wouldn't let you save the second. Links now keep the job's id, like ?jobId= or ?gh_jid=, which separated 337 roles that had been merged. The switch sent no repeat alerts.",
            },
            {
              hash: "9e4c4c9",
              repo: "grind-backend",
              date: "Dec 29, 2026",
              title: "feat: test direct sources",
              body: "Grind now also reads about 600 companies' own job boards on Greenhouse, Lever and Ashby, quietly next to the trackers, and notes when each role first shows up in each place. It only reads public listings, asks whether anything changed before downloading, and backs off the moment a site says slow down. Alerts switch over only once the numbers show the source is faster.",
            },
          ],
        },
      ],
    },
    {
      id: "system",
      label: "How it works",
      blocks: [
        { type: "heading", text: "From a posting to your tracker", color: "accent" },
        { type: "text", body: "Every 15 minutes a GitHub Actions job reads 7 public internship trackers, removes duplicates, sorts each role by track and company tier, and saves the run to Postgres. The site reads that feed for the public board. When you sign in, the roles you mark as applied go into your own tracker." },
        { type: "flow", steps: [
          { label: "7 trackers", sub: "public lists", color: "muted" },
          { label: "Engine", sub: "every 15 min", color: "accent" },
          { label: "Postgres", sub: "Neon", color: "accent-2" },
          { label: "Board", sub: "open to all", color: "accent" },
          { label: "Tracker", sub: "your account", color: "ok" },
        ] },
        { type: "heading", text: "Key decisions", color: "accent" },
        { type: "points", tone: "accent", items: [
          { title: "Stay quiet on the first run", body: "A new source is recorded without alerting, so adding one never floods anyone with hundreds of old roles." },
          { title: "One role, one alert", body: "The same posting shows up on several trackers under different links. Matching on company, title and location as well as the link keeps it to one alert." },
          { title: "Security in the database", body: "Row-level security means Postgres, not the site's code, decides whose applications a request can see." },
          { title: "The board stays public", body: "Anyone can browse every role without an account. Signing in adds tracking, and soon alerts." },
          { title: "Counts, never rows", body: "The numbers on this page are totals from one database function. Small numbers stay hidden so no one in a small beta can be picked out." },
          { title: "Stay inside the free tier", body: "In December the engine downloaded its whole history from the database every run and used up the free plan's monthly data transfer early. Now it keeps a copy between runs and asks only for what changed, and every feature gets a cost check before it ships." },
        ] },
        { type: "heading", text: "Stack", color: "accent-2" },
        { type: "tags", items: ["Next.js", "React", "Tailwind", "Python", "PostgreSQL (Neon)", "Better Auth", "GitHub Actions", "Resend", "Vercel"] },
      ],
    },
    {
      id: "next",
      label: "What's next",
      blocks: [
        { type: "heading", text: "What's next", color: "accent" },
        { type: "points", tone: "neutral", items: [
          { title: "Straight from the source", body: "In testing: Grind reads about 600 companies' own job boards on Greenhouse, Lever and Ashby next to the trackers, and measures how much earlier each role shows up there. Alerts switch over once the numbers prove it." },
          { title: "Connect your AI agent", body: "Let Claude, and later Muse, read the board and update your tracker for you. Grind stays the record of everything you applied to, whoever pressed submit, and never applies for you." },
          { title: "Instant alerts", body: "An email the moment a role you care about opens, instead of waiting for a digest." },
          { title: "Business tracks", body: "Finance, consulting and marketing roles, alongside the data, quant and hardware tracks." },
          { title: "A Chrome extension", body: "Mark a role applied from the company's own application page." },
        ] },
        { type: "note", body: "This case study is updated as the project moves. Last updated December 2026." },
      ],
    },
  ],
};
