import React from "react";
import { ScrollView, Text, View } from "react-native";

export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Unexpected app error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View
        style={{
          flex: 1,
          padding: 24,
          paddingTop: 60,
          backgroundColor: "#f5f6f8",
        }}
      >
        <Text style={{ fontSize: 22, fontWeight: "700", color: "#1c2430" }}>
          حدث خطأ غير متوقع
        </Text>
        <Text style={{ marginTop: 12, color: "#6b7686", lineHeight: 22 }}>
          لم تُفقد بياناتك. أغلق التطبيق وأعد فتحه للمتابعة. إذا تكرر الخطأ
          فاحتفظ بنسخة احتياطية قبل أي تعديل.
        </Text>
        <ScrollView style={{ marginTop: 16 }}>
          <Text selectable style={{ color: "#dc2626", fontSize: 12 }}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
        </ScrollView>
      </View>
    );
  }
}
