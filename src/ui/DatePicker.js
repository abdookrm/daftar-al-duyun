import { useEffect, useRef, useState } from "react";
import { Dimensions, FlatList, Modal, View } from "react-native";
import { Btn, In, M, Row } from "./components";
import { C, Text } from "./theme";
import { MONTHS_AR, MONTHS_EN, pad2 } from "./helpers";
import { dateLabel, isIsoDate } from "../format";
import { isRtl, localeOf } from "../i18n.js";

const WHEEL_ITEM_HEIGHT = 42;
const WheelColumn = ({ data, value, onChange, width }) => {
  const ref = useRef(null);
  const selectedIndex = Math.max(
    0,
    data.findIndex((item) => item.value === value),
  );
  const commit = (event) => {
    const offset = event.nativeEvent.contentOffset.y;
    const index = Math.max(
      0,
      Math.min(data.length - 1, Math.round(offset / WHEEL_ITEM_HEIGHT)),
    );
    if (data[index] && data[index].value !== value)
      onChange(data[index].value);
  };
  useEffect(() => {
    ref.current?.scrollToOffset({
      offset: selectedIndex * WHEEL_ITEM_HEIGHT,
      animated: false,
    });
  }, [selectedIndex]);
  return (
    <View
      style={{ height: WHEEL_ITEM_HEIGHT * 3, width, overflow: "hidden" }}
    >
      <FlatList
        ref={ref}
        data={data}
        keyExtractor={(item) => String(item.value)}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        getItemLayout={(_, index) => ({
          length: WHEEL_ITEM_HEIGHT,
          offset: WHEEL_ITEM_HEIGHT * index,
          index,
        })}
        initialScrollIndex={selectedIndex}
        contentContainerStyle={{ paddingVertical: WHEEL_ITEM_HEIGHT }}
        onMomentumScrollEnd={commit}
        onScrollEndDrag={commit}
        renderItem={({ item, index }) => (
          <View
            style={{
              height: WHEEL_ITEM_HEIGHT,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                textAlign: "center",
                fontSize: index === selectedIndex ? 18 : 16,
                color: index === selectedIndex ? C.tx : C.mut,
                fontWeight: index === selectedIndex ? "700" : "400",
              }}
            >
              {item.label}
            </Text>
          </View>
        )}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: WHEEL_ITEM_HEIGHT,
          left: 0,
          right: 0,
          height: WHEEL_ITEM_HEIGHT,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: "#9aa3af",
        }}
      />
    </View>
  );
};

export const DatePickerModal = ({ value, onSave, onClose, lang, t }) => {
  const initial = isIsoDate(value)
    ? new Date(`${value}T12:00:00`)
    : new Date();
  const [year, setYear] = useState(initial.getFullYear());
  const [month, setMonth] = useState(initial.getMonth());
  const [day, setDay] = useState(initial.getDate());
  const maxDay = new Date(year, month + 1, 0).getDate();
  useEffect(() => {
    if (day > maxDay) setDay(maxDay);
  }, [maxDay, day]);
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let item = 2000; item <= currentYear + 5; item += 1)
    years.push({ value: item, label: String(item) });
  if (!years.some((item) => item.value === year))
    years.push({ value: year, label: String(year) });
  years.sort((left, right) => left.value - right.value);
  const months = (isRtl(lang) ? MONTHS_AR : MONTHS_EN).map(
    (fallback, index) => {
      let label = fallback;
      try {
        label = new Intl.DateTimeFormat(localeOf(lang), {
          month: "long",
        }).format(new Date(2020, index, 1));
      } catch (error) {}
      return { value: index, label };
    },
  );
  const days = Array.from({ length: maxDay }, (_, index) => ({
    value: index + 1,
    label: pad2(index + 1),
  }));
  const columnWidth = Math.min(
    104,
    Math.max(76, (Dimensions.get("window").width - 120) / 3),
  );
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#0008",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            backgroundColor: C.card,
            borderRadius: 18,
            padding: 18,
          }}
        >
          <Text
            style={{
              textAlign: "center",
              fontSize: 18,
              fontWeight: "700",
              color: C.tx,
              marginBottom: 12,
            }}
          >
            {t("اختيار التاريخ")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <WheelColumn
              data={days}
              value={day}
              onChange={setDay}
              width={columnWidth}
            />
            <WheelColumn
              data={months}
              value={month}
              onChange={setMonth}
              width={columnWidth}
            />
            <WheelColumn
              data={years}
              value={year}
              onChange={setYear}
              width={columnWidth}
            />
          </View>
          <M
            t={dateLabel(`${year}-${pad2(month + 1)}-${pad2(day)}`)}
            s={{ textAlign: "center", marginTop: 10 }}
          />
          <Row s={{ marginTop: 12 }}>
            <Btn
              t={t("إلغاء")}
              c={C.mut}
              on={onClose}
              s={{ flex: 1, marginHorizontal: 3 }}
            />
            <Btn
              t={t("تم")}
              on={() =>
                onSave(
                  `${year}-${pad2(month + 1)}-${pad2(
                    Math.min(day, maxDay),
                  )}`,
                )
              }
              s={{ flex: 1, marginHorizontal: 3 }}
            />
          </Row>
        </View>
      </View>
    </Modal>
  );
};

export const DateField = ({ value, onChange, lang, t, label, allowClear }) => {
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);
  return (
    <>
      <M t={label || t("التاريخ")} />
      {manual ? (
        <>
          <In
            value={value}
            onChangeText={onChange}
            placeholder="YYYY-MM-DD"
          />
          <M
            t={t("أدخل التاريخ بصيغة YYYY-MM-DD.")}
            s={{ fontSize: 11, marginBottom: 6 }}
          />
        </>
      ) : (
        <Row s={{ alignItems: "center", marginVertical: 6 }}>
          <Btn
            t={value ? dateLabel(value) : t("بدون تاريخ")}
            c={C.mut}
            on={() => setOpen(true)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          {allowClear && !!value && (
            <Btn
              t={t("مسح")}
              c={C.mut}
              on={() => onChange("")}
              s={{ marginHorizontal: 3 }}
            />
          )}
        </Row>
      )}
      <Btn
        t={manual ? t("اختيار من التقويم") : t("كتابة يدوية")}
        c={C.mut}
        on={() => setManual((current) => !current)}
        s={{ marginBottom: 6 }}
      />
      {open && (
        <DatePickerModal
          value={value}
          onClose={() => setOpen(false)}
          onSave={(next) => {
            onChange(next);
            setOpen(false);
          }}
          lang={lang}
          t={t}
        />
      )}
    </>
  );
};

