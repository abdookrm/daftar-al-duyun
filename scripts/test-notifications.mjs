import assert from "node:assert/strict";
import { dueDateAt } from "../src/notification-schedule.js";

const now = new Date("2026-12-13T10:00:00").getTime();

assert.equal(dueDateAt("", 0, now), null);
assert.equal(dueDateAt("not-a-date", 0, now), null);
assert.equal(dueDateAt("2026-12-12", 0, now), null);
assert.equal(dueDateAt("2026-12-13", 0, now), null);
assert.equal(dueDateAt("2026-12-13", 1, now), null);

const tomorrow = dueDateAt("2026-12-14", 0, now);
assert.ok(tomorrow instanceof Date);
assert.ok(tomorrow.getTime() > now);

const tomorrowReminder = dueDateAt("2026-12-15", 1, now);
assert.ok(tomorrowReminder instanceof Date);
assert.ok(tomorrowReminder.getTime() > now);

console.log(
  "ok - past due reminders are dropped instead of rescheduled in a loop",
);
