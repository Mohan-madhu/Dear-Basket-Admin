import React from "react";
import { Text, TextInput, View } from "react-native";

// QA change (CHG-003): optional `required` prop shows a red * after the label
// so customers can see which fields must be filled in.
export function FormLabel({ label, required }) {
  return (
    <Text className="text-slate-300 text-xs font-bold uppercase tracking-wide mb-2">
      {label}
      {required ? <Text className="text-rose-400"> *</Text> : null}
    </Text>
  );
}

export default function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  required = false,
}) {
  return (
    <View className="mb-4">
      <FormLabel label={label} required={required} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#64748b"
        keyboardType={keyboardType}
        multiline={multiline}
        className={`rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-white ${
          multiline ? "min-h-[92px]" : ""
        }`}
      />
    </View>
  );
}
