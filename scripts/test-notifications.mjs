import assert from "node:assert/strict";
import {
  buildDueNotificationContent,
  buildDueNotificationSignature,
} from "../src/notification-content.js";
import { dueDateAt } from "../src/notification-schedule.js";

const t = (key, params = {}) =>
  Object.entries(params).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, String(value)),
    key,
  );

const generic = buildDueNotificationContent({
  daysBefore: 0,
  description: "سلفة",
  name: "أحمد",
  date: "2026-12-13",
  details: false,
  t,
});
assert.equal(generic.body.includes("أحمد"), false);
assert.equal(generic.body.includes("سلفة"), false);
assert.match(generic.body, /اليوم/);

const genericSoon = buildDueNotificationContent({
  daysBefore: 3,
  description: "سلفة",
  name: "أحمد",
  date: "2026-12-16",
  details: false,
  t,
});
assert.equal(genericSoon.body.includes("أحمد"), false);
assert.match(genericSoon.body, /3/);

const detailed = buildDueNotificationContent({
  daysBefore: 0,
  description: "سلفة",
  name: "أحمد",
  date: "2026-12-13",
  details: true,
  t,
});
assert.match(detailed.body, /أحمد/);
assert.match(detailed.body, /سلفة/);

const genericSignature = buildDueNotificationSignature({
  due: "2026-12-13",
  daysBefore: 0,
  description: "سلفة",
  name: "أحمد",
  last: "دفعة",
  details: false,
  title: generic.title,
  body: generic.body,
});
assert.equal(genericSignature.includes("أحمد"), false);
assert.equal(genericSignature.includes("سلفة"), false);
assert.equal(
  genericSignature,
  buildDueNotificationSignature({
    due: "2026-12-13",
    daysBefore: 0,
    description: "وصف آخر",
    name: "زبون آخر",
    last: "عملية أخرى",
    details: false,
    title: generic.title,
    body: generic.body,
  }),
);

const detailedSignature = buildDueNotificationSignature({
  due: "2026-12-13",
  daysBefore: 0,
  description: "سلفة",
  name: "أحمد",
  last: "دفعة",
  details: true,
  title: detailed.title,
  body: detailed.body,
});
assert.match(detailedSignature, /أحمد/);
assert.match(detailedSignature, /سلفة/);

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
