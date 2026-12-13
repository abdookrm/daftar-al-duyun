const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const dueDateAt = (value, daysBefore = 0, now = Date.now()) => {
  if (!DATE_ONLY.test(String(value || ""))) return null;
  const date = new Date(`${value}T09:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  date.setDate(date.getDate() - daysBefore);
  // Past reminders are dropped, never re-scheduled for "now + 60s"; doing so
  // makes every later sync schedule the same reminder again.
  if (date.getTime() <= now) return null;
  return date;
};
