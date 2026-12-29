import React from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { C, nativeRTL } from "./ui/theme";
import { textAlignFor } from "./ui/direction.js";
import { logError } from "./error-log.js";

export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    logError(error, "ErrorBoundary");
    if (info?.componentStack)
      logError(info.componentStack, "ErrorBoundary stack");
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View
        style={{
          flex: 1,
          padding: 24,
          paddingTop: 60,
          backgroundColor: C.bg,
        }}
      >
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: C.tx,
            textAlign: textAlignFor("rtl", nativeRTL, Platform.OS),
          }}
        >
          حدث خطأ غير متوقع
        </Text>
        <Text
          style={{
            marginTop: 12,
            color: C.mut,
            lineHeight: 22,
            textAlign: textAlignFor("rtl", nativeRTL, Platform.OS),
          }}
        >
          لم تُفقد بياناتك. أغلق التطبيق وأعد فتحه للمتابعة. إذا تكرر الخطأ
          فاحتفظ بنسخة احتياطية قبل أي تعديل.
        </Text>
        <ScrollView style={{ marginTop: 16 }}>
          <Text selectable style={{ color: C.dangerText, fontSize: 13 }}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
        </ScrollView>
      </View>
    );
  }
}
