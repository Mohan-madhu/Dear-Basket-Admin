import React, { useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const ForgotPasswordScreen = ({ navigation, route }) => {
  const [mobile, setMobile] = useState("");
  const mobileRef = useRef(null);
  const source = route?.params?.source || "Dear Basket";

  const handleMobileChange = (value) => {
    const digitsOnly = value.replace(/[^0-9]/g, "");
    if (digitsOnly.length <= 10) setMobile(digitsOnly);
  };

  const submitRequest = () => {
    Keyboard.dismiss();
    if (mobile.length !== 10) {
      Alert.alert("Error", "Please enter a valid 10-digit mobile number");
      setTimeout(() => mobileRef.current?.focus(), 0);
      return;
    }

    Alert.alert(
      "Password Reset",
      `Please contact the Dear Basket admin/support team to reset the password for ${mobile}.`,
      [{ text: "OK", onPress: () => navigation.goBack() }]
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
          <Text className="text-lg font-extrabold text-gray-900 mb-1">Enter mobile number</Text>
          <Text className="text-xs text-gray-500 mb-5">
            We will use this number to identify your Dear Basket account.
          </Text>

          <View className="flex-row items-center bg-gray-100 border border-gray-200 px-3 py-3 rounded-2xl mb-5">
            <Ionicons name="call-outline" size={20} color="#6b7280" />
            <TextInput
              ref={mobileRef}
              value={mobile}
              onChangeText={handleMobileChange}
              placeholder="Mobile number"
              placeholderTextColor="#6b7280"
              keyboardType="phone-pad"
              maxLength={10}
              className="ml-3 flex-1 text-gray-900"
              returnKeyType="done"
              onSubmitEditing={submitRequest}
            />
            {mobile ? <Text className="text-xs text-gray-500">{mobile.length}/10</Text> : null}
          </View>

          <TouchableOpacity onPress={submitRequest} className="bg-blue-600 py-4 rounded-2xl">
            <Text className="text-white text-center text-base font-extrabold">Request Reset</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default ForgotPasswordScreen;
