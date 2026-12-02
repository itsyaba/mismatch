import { CATEGORY_LABEL, PASS_LABEL } from "@/lib/labels";
import type { EvidenceRow } from "@/lib/types";
import s from "./mismatch.module.css";

const MAX_REQUESTS = 3;
const seconds = (ms: number) => `+${(ms / 1000).toFixed(1)} s`;
const shorten = (url: string) => {
  const bare = url.replace(/^https?:\/\//, "").split("?")[0];
  return bare.length > 58 ? `${bare.slice(0, 57)}…` : bare;
};

/** What the browser recorded, grouped by tool. Facts only: which request, when, which cookie. */
export function SiteLane({ row }: { row: EvidenceRow }) {
  if (!row.observed) return <p>{row.note}</p>;
  const { pass, requests, cookies } = row.observed;

  return (
    <div>
      <p className={`${s.small} ${s.muted}`} style={{ marginBottom: "0.6rem" }}>
        {row.rule === "vendor-not-in-policy" ? "Seen in at least one of the three visits" : PASS_LABEL[pass]}
      </p>
      {row.vendors.map((vendor) => {
        const mine = requests.filter((request) => request.vendor === vendor);
        const myCookies = cookies.filter((cookie) => cookie.vendor === vendor);
        const kind = mine[0]?.category ?? myCookies[0]?.category ?? "unknown";
        return (
          <div className={s.vendor} key={vendor}>
            <span className={s.vendorName}>{vendor}</span> <span className={s.vendorKind}>{CATEGORY_LABEL[kind]}</span>
            {mine.length > 0 && (
              <ul className={s.requests}>
                {mine.slice(0, MAX_REQUESTS).map((request) => (
                  <li key={request.url}>
                    <span className={s.mono}>{shorten(request.url)}</span>
                    <span className={s.time}>{seconds(request.atMs)}</span>
                  </li>
                ))}
                {mine.length > MAX_REQUESTS && <li className={`${s.small} ${s.muted}`}>and {mine.length - MAX_REQUESTS} more requests</li>}
              </ul>
            )}
            {myCookies.length > 0 && (
              <p className={s.small} style={{ marginTop: "0.35rem" }}>
                Cookies set: <span className={s.mono}>{myCookies.map((cookie) => cookie.name).join(", ")}</span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
