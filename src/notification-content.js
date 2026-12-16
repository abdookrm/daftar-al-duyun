export const buildDueNotificationSignature = ({
  due,
  daysBefore,
  description,
  name,
  last,
  details = false,
  title,
  body,
}) =>
  details
    ? [due, daysBefore, description, name, last, title, body].join("|")
    : [due, daysBefore, title, body].join("|");

export const buildDueNotificationContent = ({
  daysBefore,
  description,
  name,
  date,
  last,
  details = false,
  t,
}) => {
  const title =
    daysBefore === 0 ? t("تذكير بموعد استحقاق") : t("تذكير قبل الاستحقاق");
  if (!details) {
    return {
      title,
      body:
        daysBefore === 0
          ? t("لديك تذكير استحقاق اليوم. افتح دفتر الديون للتفاصيل.")
          : t("لديك تذكير استحقاق بعد {n} يوم. افتح دفتر الديون للتفاصيل.", {
              n: daysBefore,
            }),
    };
  }
  return {
    title,
    body:
      daysBefore === 0
        ? last
          ? t(
              "الدين «{desc}» للزبون {name} مستحق بتاريخ {date}. آخر عملية: {last}.",
              { desc: description, name, date, last },
            )
          : t("الدين «{desc}» للزبون {name} مستحق بتاريخ {date}.", {
              desc: description,
              name,
              date,
            })
        : t("الدين «{desc}» للزبون {name} مستحق بعد {n} يوم ({date}).", {
            desc: description,
            name,
            n: daysBefore,
            date,
          }),
  };
};
