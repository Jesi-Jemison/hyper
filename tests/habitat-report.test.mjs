import test from "node:test";
import assert from "node:assert/strict";
import { dispatch, digest, message } from "../lib/habitat-report.mjs";
const env = {
  HABITAT_GMAIL_OWNER_ID: "one",
  HABITAT_GMAIL_MAILBOX: "rent@example.org",
};
const data = () => ({
  owner: "one",
  sender: "owner@example.org",
  slot: "Hyper",
  prefs: {
    report: { enabled: true, to: "Hyper" },
    places: [{ address: "Private start", mode: "walking" }],
  },
  workspace: {
    settings: {
      origin: "Private origin",
      min: 600,
      max: 850,
      beds: 2,
      duration: 10,
      buffer: 5,
    },
    properties: ["09:00", "11:00", "11:02"].map((start, i) => ({
      id: "h" + i,
      address: "Example " + i,
      suburb: "Example",
      rent: 700,
      inspections: [
        {
          id: String(i),
          date: "2031-01-01",
          start,
          end: i ? "11:10" : "09:20",
          intention: "Going",
          availability: "Scheduled",
        },
      ],
    })),
  },
});
test("verified account daily content and checkpoint", () => {
  const d = data(),
    r = digest(d, new Date("2030-01-01"));
  assert.match(r.text, /Inspection break/);
  assert.match(r.text, /CLASH/);
  assert.match(r.text, /#home\/h0/);
  assert.doesNotMatch(r.text, /Private/);
  assert.match(digest({ ...d, previous: r.snapshot }).text, /0 new or changed/);
  assert.throws(() =>
    message("a@example.org", "b@example.org\nBCC: test", "test"),
  );
});
test("no provider call until claim, owner and settings checks pass", async () => {
  const d = data(),
    calls = [];
  const rpc = async (action) => {
    calls.push(action);
    return action === "prepare"
      ? d
      : action === "authorize"
        ? { credential: "fake" }
        : { ok: true };
  };
  await dispatch(
    "test",
    rpc,
    env,
    async () => ({}),
    async () => "receipt",
  );
  assert.deepEqual(calls, ["prepare", "authorize", "sending", "sent"]);
  d.slot = "Subscription";
  d.prefs.mail = "elsewhere@example.org";
  await assert.rejects(dispatch("test", rpc, env));
  assert.equal(calls.at(-1), "failed");
  d.prefs.mail = env.HABITAT_GMAIL_MAILBOX;
  await assert.rejects(
    dispatch(
      "test",
      rpc,
      env,
      async () => ({}),
      async () => {
        throw Error();
      },
    ),
  );
  assert.equal(calls.at(-1), "uncertain");
});
