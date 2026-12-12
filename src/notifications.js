import { Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { dateLabel, localDateKey } from "./format.js";
import { isExperimentalMacFeatureDisabled } from "./experimental";

const CHANNEL_ID = "due-dates";
let setupPromise = null;

const disabled = () => isExperimentalMacFeatureDisabled("notifications");

export const setupNotifications = () => {
  if (disabled()) return Promise.resolve();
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

export const notificationPermissionStatus = async () => {
  if (disabled() || Platform.OS === "web") return "unavailable";
  await setupNotifications();
  const current = await Notifications.getPermissionsAsync();
  return current.status;
};

export const requestNotificationPermission = async () => {
  if (disabled() || Platform.OS === "web") return "unavailable";
  await setupNotifications();
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return "granted";
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status;
};

export const openNotificationSettings = async () => {
  if (Platform.OS === "web") return;
  await Linking.openSettings();
};

export const sendTestNotification = async (t) => {
  if (disabled())
    throw new Error(t("الإشعارات معطلة في النسخة التجريبية لنظام macOS."));
  if (Platform.OS === "web") throw new Error(t("الإشعارات غير متاحة على هذا الجهاز."));
  await setupNotifications();
  if ((await notificationPermissionStatus()) !== "granted")
    throw new Error(t("صلاحية الإشعارات غير ممنوحة."));
  await Notifications.scheduleNotificationAsync({
    content: {
      title: t("إشعار تجريبي"),
      body: t("ستظهر تذكيرات الاستحقاق هنا."),
      data: { test: true },
      sound: "default",
      color: "#15803d",
    },
    trigger: null,
  });
};

export const debtIdFromNotificationResponse = (response) => {
  const value = Number(
    response?.notification?.request?.content?.data?.debtId,
  );
  return Number.isFinite(value) ? value : null;
};

export const subscribeNotificationResponses = (handler) => {
  if (disabled() || Platform.OS === "web") return () => {};
  const handle = (response) => {
    const debtId = debtIdFromNotificationResponse(response);
    if (debtId !== null) handler(debtId);
  };
  const subscription =
    Notifications.addNotificationResponseReceivedListener(handle);
  Notifications.getLastNotificationResponseAsync()
    .then(async (response) => {
      if (!response) return;
      handle(response);
      await Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  return () => subscription.remove();
};

const permissionGranted = async (ask) => {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (!ask) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
};

const dueDateAt = (value, daysBefore = 0) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const date = new Date(`${value}T09:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  date.setDate(date.getDate() - daysBefore);
  if (date.getTime() <= Date.now()) {
    if (daysBefore !== 0 || value !== localDateKey()) return null;
    return new Date(Date.now() + 60 * 1000);
  }
  return date;
};

const runSync = async ({
  debts,
  customerName,
  lastActivity,
  t,
  ask = false,
  enabled = true,
}) => {
  if (Platform.OS === "web") return;
  await setupNotifications();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  if (!enabled) {
    await Promise.all(
      scheduled
        .filter((request) => request.identifier.startsWith("due-"))
        .map((request) =>
          Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          ).catch(() => {}),
        ),
    );
    return;
  }
  if (!(await permissionGranted(ask))) return;

  const existing = new Map(
    scheduled.map((request) => [request.identifier, request]),
  );
  const wanted = new Set();
  const tasks = [];

  for (const debt of debts || []) {
    if (!debt.due || debt.settled) continue;
    const name = customerName(debt.c) || t("زبون");
    const description = debt.desc || t("حساب بدون وصف");
    const last = lastActivity?.[debt.id] || "";
    for (const daysBefore of [3, 1, 0]) {
      const when = dueDateAt(debt.due, daysBefore);
      if (!when) continue;
      const identifier = `due-${daysBefore}-${debt.id}`;
      const title =
        daysBefore === 0
          ? t("تذكير بموعد استحقاق")
          : t("تذكير قبل الاستحقاق");
      const body =
        daysBefore === 0
          ? last
            ? t(
                "الدين «{desc}» للزبون {name} مستحق بتاريخ {date}. آخر عملية: {last}.",
                { desc: description, name, date: dateLabel(debt.due), last },
              )
            : t("الدين «{desc}» للزبون {name} مستحق بتاريخ {date}.", {
                desc: description,
                name,
                date: dateLabel(debt.due),
              })
          : t(
              "الدين «{desc}» للزبون {name} مستحق بعد {n} يوم ({date}).",
              {
                desc: description,
                name,
                n: daysBefore,
                date: dateLabel(debt.due),
              },
            );
      const signature = `${debt.due}|${daysBefore}|${description}|${name}|${last}|${title}`;
      wanted.add(identifier);
      if (existing.get(identifier)?.content?.data?.signature === signature)
        continue;
      tasks.push(
        (async () => {
          await Notifications.cancelScheduledNotificationAsync(
            identifier,
          ).catch(() => {});
          await Notifications.scheduleNotificationAsync({
            identifier,
            content: {
              title,
              body,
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
  if (disabled()) return Promise.resolve();
  syncQueue = syncQueue.then(() => runSync(options)).catch(() => {});
  return syncQueue;
};
