// One panel on the Applications page. Terminal/Windows: a quiet panel. Paper:
//   paper="index" (default) an index card: cream, with the red line under the 56px title row;
//                 the body stays plain so no rule ever runs through a number or a table row.
//   paper="graph" graph paper, for charts.
export function Card({ title, aside, children, className = "", bodyClass = "p-4 md:p-6", paper = "index", as: Tag = "section", ...rest }) {
  const head = !!(title || aside);
  const look = paper === "graph" ? "paper-sheet" : `paper-card paper-index ${head ? "" : "paper-card-plain"}`;
  return (
    <Tag {...rest} className={`${look} min-w-0 rounded-[10px] border border-line bg-panel paper:rounded-[4px] ${className}`}>
      {head && (
        <header data-no-rule className={`flex h-14 items-center gap-4 border-b border-line px-4 md:px-6 ${paper === "graph" ? "paper:bg-[#fffdf8]/80" : "paper:border-transparent"}`}>
          {title && <h2 className="truncate font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{title}</h2>}
          {aside && <div className="ml-auto flex min-w-0 items-center gap-4">{aside}</div>}
        </header>
      )}
      <div data-no-rule className={bodyClass}>{children}</div>
    </Tag>
  );
}
