"use client";
import { useEffect, useState } from "react";
import { BoardReel } from "@/app/grind/components/BoardReel";
import { loadGrindPublic } from "./publicData";

/**
 * The case study's live corner: a short board reel, then the totals under it in a compact grid (roles open
 * now, plus each public total that has reached 10). Looks the same with one number or nine.
 */
export default function GrindLive() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let on = true;
    loadGrindPublic().then((d) => on && setData(d));
    return () => {
      on = false;
    };
  }, []);
  const numbers = data?.total > 0 ? [{ id: "open", label: "Roles open now", value: data.total }, ...data.numbers] : [];

  return (
    <div data-no-rule className="min-h-[16rem]">
      {data?.reel?.length > 0 && <BoardReel rows={data.reel} compact className="" />}
      {numbers.length > 0 && (
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
          {numbers.map((n) => (
            <div key={n.id} data-number={n.id} className="flex min-w-0 flex-col border-t border-line pt-2">
              <dt className="order-last text-[12px] leading-snug text-muted">{n.label}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums text-bright">{n.value.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
