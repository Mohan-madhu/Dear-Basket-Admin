// QA change (CHG-009): one shared header for stack screens.
// - Big, easy-to-tap back button (48 dp touch area with hitSlop) on every screen that uses it.
// - Same top spacing everywhere, so headers never sit tight against the phone's status bar.
// - Optional search box (pass `search` props) and optional right-side action.
// The app root already applies the top safe-area inset (App.js SafeAreaView), so this only adds
// a small, consistent gap below the status bar rather than another full inset.
import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

export default function ScreenHeader({
  title,
  subtitle,
  onBack,
  showBack = true,
  right = null,
  search = null, // { value, onChangeText, placeholder }
  style,
}) {
  const navigation = useNavigation();
  const handleBack = () => {
    if (typeof onBack === "function") return onBack();
    if (navigation.canGoBack()) navigation.goBack();
  };
  const canShowBack = showBack && (typeof onBack === "function" || navigation.canGoBack());

  return (
    <View
      style={[
        {
          backgroundColor: "#FFFFFF",
          paddingTop: 12,
          paddingBottom: 12,
          paddingHorizontal: 12,
          borderBottomWidth: 1,
          borderBottomColor: "#E5E7EB",
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48 }}>
        {canShowBack ? (
          <TouchableOpacity
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#F1F5F9",
              marginRight: 10,
            }}
          >
            <Ionicons name="arrow-back" size={22} color="#0F172A" />
          </TouchableOpacity>
        ) : null}

        <View style={{ flex: 1 }}>
          {title ? (
            <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: "800", color: "#0F172A" }}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text numberOfLines={2} style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {right}
      </View>

      {search ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginTop: 10,
            backgroundColor: "#F1F5F9",
            borderRadius: 12,
            paddingHorizontal: 12,
          }}
        >
          <Ionicons name="search" size={18} color="#64748B" />
          <TextInput
            value={search.value}
            onChangeText={search.onChangeText}
            placeholder={search.placeholder || "Search"}
            placeholderTextColor="#94A3B8"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={{ flex: 1, paddingVertical: 10, marginLeft: 8, color: "#0F172A", fontSize: 14 }}
          />
          {search.value ? (
            <TouchableOpacity
              onPress={() => search.onChangeText("")}
              accessibilityLabel="Clear search"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
