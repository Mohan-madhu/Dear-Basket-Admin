import React from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const ForgotPasswordScreen = ({ navigation, route }) => {
  const source = route?.params?.source || "Dear Basket";

  const submitRequest = () => {
    Alert.alert(
      "Password reset unavailable",
      "Self-service password reset is not available yet. Please contact the Dear Basket admin/support team for a verified reset. No account details were submitted.",
      [{ text: "OK" }]
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-gray-100"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        className="absolute top-12 left-5 z-10 h-10 w-10 items-center justify-center rounded-full bg-white border border-gray-200"
      >
        <Ionicons name="chevron-back" size={22} color="#374151" />
      </TouchableOpacity>

      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow justify-center px-6 py-24"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center mb-8">
          <View className="h-20 w-20 rounded-3xl bg-blue-600 items-center justify-center shadow shadow-black/10">
            <MaterialCommunityIcons name="lock-reset" size={42} color="#ffffff" />
          </View>
          <Text className="text-3xl font-bold text-gray-800 mt-5 text-center">
            Forgot Password
          </Text>
          <Text className="text-sm text-gray-500 mt-2 text-center">
            {source} account password reset
          </Text>
        </View>

        <View className="bg-white rounded-3xl p-5 border border-gray-200 shadow shadow-black/10">
          <Text className="text-lg font-extrabold text-gray-900 mb-1">Need help signing in?</Text>
          <Text className="text-xs text-gray-500 mb-5">
            Password resets require support verification. This app cannot accept a reset request or collect account details until the secure reset service is available.
          </Text>

          <TouchableOpacity onPress={submitRequest} className="bg-blue-600 py-4 rounded-2xl">
            <Text className="text-white text-center text-base font-extrabold">Password Reset Help</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default ForgotPasswordScreen;
