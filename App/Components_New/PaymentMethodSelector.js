import React from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const THEMES = {
  blue: {
    border: "#2563eb",
    background: "#eff6ff",
    icon: "#2563eb",
    check: "#2563eb",
  },
  orange: {
    border: "#f97316",
    background: "#fff7ed",
    icon: "#ea580c",
    check: "#ea580c",
  },
};

export default function PaymentMethodSelector({ value, onChange, accent = "blue" }) {
  const theme = THEMES[accent] || THEMES.blue;
  const onlineSelected = value === "ONLINE";

  return (
    <View>
      <Text className="text-lg font-bold mb-1">Payment Method</Text>
      <Text className="text-xs text-gray-500 mb-3">
        Online payments are processed securely by Razorpay.
      </Text>

      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onChange("ONLINE")}
        className="mb-3 flex-row items-center rounded-xl border p-4"
        style={{
          borderWidth: onlineSelected ? 2 : 1,
          borderColor: onlineSelected ? theme.border : "#e2e8f0",
          backgroundColor: onlineSelected ? theme.background : "#ffffff",
        }}
        accessibilityRole="radio"
        accessibilityState={{ selected: onlineSelected }}
      >
        <View
          className="mr-3 h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: onlineSelected ? theme.border : "#f1f5f9" }}
        >
          <Ionicons name="card-outline" size={22} color={onlineSelected ? "#ffffff" : "#64748b"} />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-bold text-slate-900">Pay Online</Text>
          <Text className="mt-0.5 text-[12px] text-slate-500">UPI, cards and netbanking via Razorpay</Text>
        </View>
        <Ionicons
          name={onlineSelected ? "checkmark-circle" : "ellipse-outline"}
          size={24}
          color={onlineSelected ? theme.check : "#cbd5e1"}
        />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => Alert.alert(
          "Coming soon",
          "Cash on Delivery will be available in a future update. Please use Pay Online with Razorpay for now."
        )}
        className="flex-row items-center rounded-xl border border-dashed border-slate-300 bg-slate-100 p-4"
        accessibilityRole="button"
        accessibilityLabel="Cash on Delivery, coming soon"
        accessibilityState={{ disabled: true }}
        accessibilityHint="Cash on Delivery is not available yet. Tap for details."
      >
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-slate-200">
          <Ionicons name="cash-outline" size={22} color="#94a3b8" />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-bold text-slate-500">Cash on Delivery</Text>
          <Text className="mt-0.5 text-[12px] text-slate-400">Coming soon · not available yet</Text>
        </View>
        <Ionicons name="lock-closed-outline" size={20} color="#94a3b8" />
      </TouchableOpacity>
    </View>
  );
}
