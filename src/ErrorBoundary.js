import React from "react";
import { ScrollView, Text, View } from "react-native";
import { C } from "./ui/theme";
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
        <Text style={{ fontSize: 22, fontWeight: "700", color: C.tx }}>
          حدث خطأ غير متوقع
        </Text>
        <Text style={{ marginTop: 12, color: C.mut, lineHeight: 22 }}>
          لم تُفقد بياناتك. أغلق التطبيق وأعد فتحه للمتابعة. إذا تكرر الخطأ
          فاحتفظ بنسخة احتياطية قبل أي تعديل.
        </Text>
        <ScrollView style={{ marginTop: 16 }}>
          <Text selectable style={{ color: C.danger, fontSize: 12 }}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
        </ScrollView>
      </View>
    );
  }
}
