import { backend, reportAccess, postReport } from "./habitat-invitations.mjs";
import {
  bindSearch,
  clock,
  journey,
  matches,
  reportDelta,
} from "./habitat-search.mjs";
const clean = (v) =>
  String(v || "")
    .replace(/[\r\n\x00-\x1f]/g, " ")
    .slice(0, 200);
const link = (p) =>
  "https://habitat.jesicat.online/#home/" + encodeURIComponent(p.id);
const home = (p) =>
  clean(p.address) +
  " · " +
  clean(p.suburb) +
  " · " +
  (p.rent == null ? "Rent missing" : "$" + clean(p.rent) + "/wk") +
  "\n" +
  link(p);
export function digest(
  { workspace, prefs, previous, intake },
  now = new Date(),
) {
  bindSearch(workspace, { prefs });
  const { properties, settings } = workspace;
  const rows = properties.filter((p) => matches(p, settings));
  const { snapshot, changes } = reportDelta(rows, previous);
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Australia/Sydney",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Australia/Sydney",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
  const upcoming = properties
    .filter(
      (p) =>
        !p.deleted && !p.archivedAt && !["Leased", "Withdrawn"].includes(p.listingStatus),
    )
    .flatMap((p) =>
      p.inspections
        .filter(
          (i) =>
            !i.removedFromInspections &&
            i.availability === "Scheduled" &&
            i.intention !== "Cancelled" &&
            i.date + "T" + (i.end || "23:59") > day + "T" + time,
        )
        .map((i) => ({ ...i, p })),
    )
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const lines = [
    "Habitat · " + day,
    rows.length +
      " matches · " +
      changes.length +
      " new or changed · " +
      upcoming.length +
      " upcoming inspections",
    "Times are Sydney local. Confirm details with the listing before travelling.",
    "",
  ];
  if (intake !== "ok")
    lines.push(
      "Alert intake needs checking. Open Habitat to review the queue.",
    );
  const missing = rows.filter(
    (p) =>
      p.rent == null ||
      p.beds == null ||
      p.baths == null ||
      !p.air ||
      p.air === "Unknown",
  );
  lines.push(
    missing.length +
      " matching homes need rent, room or cooling details checked.",
    "",
  );
  for (const date of new Set(upcoming.map((i) => i.date))) {
    lines.push("INSPECTIONS · " + date);
    for (const i of upcoming.filter((i) => i.date === date)) {
      lines.push(
        clean(i.start) +
          "–" +
          clean(i.end || "?") +
          (i.estimatedEnd ? " estimated" : "") +
          " · " +
          clean(i.intention) +
          (i.intention === "Undecided" ? " — decide whether to go" : "") +
          " · " +
          home(i.p),
      );
    }
    const plan = journey(properties, date, settings, prefs, now);
    if (plan.length)
      lines.push("Going · " + (prefs.arrivalBuffer ?? settings.buffer) + " min default arrival buffer");
    for (const b of plan) {
      const routeLabel=b.routeStatus==='timed'?'time-specific estimate':b.routeStatus==='legacy'?'previous estimate; timing not verified':b.routeStatus==='stale'?'timed estimate needs recheck':b.routeStatus==='blocked'?'route check blocked':b.routeStatus==='conflict'?'conflicting route evidence':b.routeStatus==='not-found'?'no route found in checked source':'route not checked';
      if (b.type === "leg")
        lines.push(
          b.sameBuilding ? "Same building · no travel or parking buffer" : b.time == null
            ? "Check travel time before leaving. · "+routeLabel
            : clean(b.mode) +
                " · " +
                b.time +
                " min est. · "+routeLabel+" · leave " +
                clock(b.depart) +
                " · arrive " +
                clock(b.arrival) + (b.visit ? " · "+b.buffer+" min buffer" : "") + (b.unchecked ? " · check preceding leg" : ""),
        );
      if (b.type === "visit")
        lines.push(clean(b.start) + " · " + clean(b.property.address));
      if (b.type === "break")
        lines.push(
          "Inspection break · " +
            b.gap +
            " min · " +
            (b.via ? "Going home" : "Staying out"),
        );
      if (b.clash) lines.push("CLASH — revise this plan.");
    }
    lines.push("");
  }
  for (const { reason, p } of changes) lines.push(reason + " · " + home(p));
  for (const p of properties)
    if (previous?.[p.id] && !Object.hasOwn(snapshot, p.id))
      lines.push("No longer matching · " + home(p));
  lines.push(
    "Open the planner · https://habitat.jesicat.online/#planner",
    "Change delivery · https://habitat.jesicat.online/#settings",
  );
  return { snapshot, text: lines.join("\n") };
}
export function message(sender, to, text) {
  for (const email of [sender, to])
    if (
      !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ||
      email.length > 254
    )
      throw Error("Address unavailable");
  const encoded = Buffer.from(text)
    .toString("base64")
    .match(/.{1,76}/g)
    .join("\r\n");
  return Buffer.from(
    [
      "From: Habitat <" + sender + ">",
      "To: " + to,
      "Subject: Habitat daily inspection and property report",
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encoded,
    ].join("\r\n"),
  ).toString("base64url");
}
export async function dispatch(
  ticket,
  rpc,
  env,
  access = reportAccess,
  post = postReport,
) {
  const data = await rpc("prepare", { ticket });
  let sending = false;
  try {
    if (!data.owner || data.owner !== env.HABITAT_GMAIL_OWNER_ID)
      throw Error("Wrong owner");
    const { prefs, sender, slot } = data;
    const mail = prefs.mail?.trim().toLowerCase();
    const to = slot === "Hyper" ? sender : mail;
    if (
      slot !== "Hyper" &&
      (!mail ||
        mail !== env.HABITAT_GMAIL_MAILBOX?.toLowerCase() ||
        (mail === sender && prefs.report.to === "Both"))
    )
      throw Error("Recipient not eligible");
    const { snapshot, text } = digest(data);
    const payload = message(sender, to, text);
    const params = { ticket, mail: prefs.mail, report: prefs.report };
    const auth = await rpc("authorize", params);
    if (!auth.credential) throw Error("No verified sender");
    const headers = await access(sender, auth.credential);
    if (!(await rpc("sending", params)).ok) throw Error("Permission changed");
    sending = true;
    const receipt = await post(headers, payload);
    if (!receipt || !(await rpc("sent", { ticket, snapshot, receipt })).ok)
      throw Error("Receipt unavailable");
    return true;
  } catch {
    await rpc(sending ? "uncertain" : "failed", { ticket }).catch(() => {});
    throw Error("Daily delivery unavailable");
  }
}
export async function reportJob(ticket) {
  const url = process.env.HYPER_SUPABASE_URL?.replace(/\/$/, "");
  const result = await fetch(url + "/rest/v1/rpc/habitat_report_ticket", {
    method: "POST",
    headers: {
      apikey: process.env.HYPER_SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reference: ticket }),
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!result.ok || (await result.json()) !== true) return false;
  return dispatch(ticket, await backend(true), process.env);
}
