import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

const CHANNEL_ID = "due-dates";
let setupPromise = null;

export const setupNotifications = () => {
  if (Platform.OS === "web") return Promise.resolve();
  if (setupPromise) return setupPromise;
  setupPromise = (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "مواعيد الاستحقاق / Due dates",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#15803d",
      });
    }
  })().catch(() => {});
  return setupPromise;
};

const permissionGranted = async (ask) => {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (!ask) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
};

const localDateKey = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

const dueDateAt = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const date = new Date(`${value}T09:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getTime() <= Date.now()) {
    return value === localDateKey() ? new Date(Date.now() + 60 * 1000) : null;
  }
  return date;
};

const runSync = async ({ debts, customerName, lastActivity, t, ask = false }) => {
  if (Platform.OS === "web") return;
  await setupNotifications();
  if (!(await permissionGranted(ask))) return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = new Map(
    scheduled.map((request) => [request.identifier, request]),
  );
  const wanted = new Set();
  const tasks = [];

  for (const debt of debts || []) {
    if (!debt.due || debt.settled) continue;
    const when = dueDateAt(debt.due);
    if (!when || when.getTime() <= Date.now()) continue;
    const identifier = `due-${debt.id}`;
    const name = customerName(debt.c) || t("زبون");
    const description = debt.desc || t("حساب بدون وصف");
    const last = lastActivity?.[debt.id] || "";
    const signature = `${debt.due}|${description}|${name}|${last}|${t("تذكير بموعد استحقاق")}`;
    wanted.add(identifier);
    if (existing.get(identifier)?.content?.data?.signature === signature)
      continue;
    tasks.push(
      (async () => {
        await Notifications.cancelScheduledNotificationAsync(identifier).catch(
          () => {},
        );
        await Notifications.scheduleNotificationAsync({
          identifier,
          content: {
            title: t("تذكير بموعد استحقاق"),
            body: last
              ? t(
                  "الدين «{desc}» للزبون {name} مستحق بتاريخ {date}. آخر عملية: {last}.",
                  {
                    desc: description,
                    name,
                    date: debt.due,
                    last,
                  },
                )
              : t("الدين «{desc}» للزبون {name} مستحق بتاريخ {date}.", {
                  desc: description,
                  name,
                  date: debt.due,
                }),
            data: {
              debtId: debt.id,
              customerId: debt.c,
              signature,
            },
            sound: "default",
            color: "#15803d",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: when,
            channelId: CHANNEL_ID,
          },
        });
      })().catch(() => {}),
    );
  }

  for (const request of scheduled) {
    if (
      request.identifier.startsWith("due-") &&
      !wanted.has(request.identifier)
    ) {
      tasks.push(
        Notifications.cancelScheduledNotificationAsync(
          request.identifier,
        ).catch(() => {}),
      );
    }
  }

  await Promise.all(tasks);
};

let syncQueue = Promise.resolve();

export const syncDueNotifications = (options) => {
  syncQueue = syncQueue.then(() => runSync(options)).catch(() => {});
  return syncQueue;
};
