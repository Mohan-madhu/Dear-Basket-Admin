import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { API, getUserFacingErrorMessage } from "../../../App_Utils/Services/APIService";

const PRESET_REASONS = [
  "Shifted to a new address",
  "No longer need milk delivery",
  "Milk quality issue",
  "Temporary break or travel",
  "Other",
];

const Field = ({
  label,
  value,
  onChangeText,
  placeholder,
  autoCapitalize = "none",
  keyboardType = "default",
  optional = false,
  maxLength,
}) => (
  <View className="mb-3">
    <Text className="text-slate-300 text-xs font-bold mb-1">
      {label}{optional ? " (optional)" : ""}
    </Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#64748b"
      autoCapitalize={autoCapitalize}
      keyboardType={keyboardType}
      maxLength={maxLength}
      className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-white"
    />
  </View>
);

const formatDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const refundStatusLabel = (status, hasRequest) => {
  const value = String(status || "").toUpperCase();
  if (value === "REFUNDED") return "Refunded to your bank account";
  if (value === "NOT_APPLICABLE") return "No refund due for this registration";
  if (value === "PENDING") return "Refund pending - manual bank transfer";
  if (value === "FAILED") return "Refund transfer failed - admin will retry";
  return hasRequest ? "Refund pending" : "Refund status unavailable";
};

export default function DailyMilkCancellationActions({
  registration,
  userData,
  onChanged,
}) {
  const [request, setRequest] = useState(null);
  const [visible, setVisible] = useState(false);
  const [preset, setPreset] = useState("");
  const [note, setNote] = useState("");
  const [holder, setHolder] = useState("");
  const [account, setAccount] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [upi, setUpi] = useState("");
  const [saving, setSaving] = useState(false);

  const registrationId = registration?.transid;

  const loadRequest = useCallback(async () => {
    if (!userData?.transid || !registrationId) {
      setRequest(null);
      return;
    }
    try {
      const response = await API.GET_FRESH(
        `DailyMilkRegistration/cancellation-status/${encodeURIComponent(userData.transid)}?registrationid=${encodeURIComponent(registrationId)}`
      );
      const next = response?.Response || null;
      setRequest(
        next && String(next.registrationid) === String(registrationId) ? next : null
      );
    } catch (error) {
      console.warn(
        "Karava paal cancellation status unavailable:",
        error?.message || error
      );
    }
  }, [registrationId, userData?.transid]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const openModal = () => {
    setPreset("");
    setNote("");
    setHolder(registration?.name || "");
    setAccount("");
    setIfsc("");
    setUpi("");
    setVisible(true);
  };

  const submit = async () => {
    if (!preset) {
      Alert.alert("Required details", "Please select a reason for cancellation.");
      return;
    }
    if (!note.trim()) {
      Alert.alert("Required details", "Please add a short note about your cancellation.");
      return;
    }
    if (!holder.trim() || !account.trim() || !ifsc.trim()) {
      Alert.alert(
        "Bank details required",
        "Please enter the account holder name, account number, and IFSC code for the refund."
      );
      return;
    }
    if (!/^\d{6,20}$/.test(account.trim())) {
      Alert.alert("Invalid account number", "Enter a valid bank account number (6 to 20 digits).");
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase())) {
      Alert.alert("Invalid IFSC", "Enter a valid 11-character IFSC code, for example ABCD0123456.");
      return;
    }

    setSaving(true);
    try {
      await API.POST("DailyMilkRegistration/cancellation-request", {
        userid: userData.transid,
        registrationid: registration.transid,
        reason: `${preset}: ${note.trim()}`,
        bank_account_name: holder.trim(),
        bank_account_number: account.trim(),
        bank_ifsc: ifsc.trim().toUpperCase(),
        upi_id: upi.trim() || null,
      });
      setVisible(false);
      await loadRequest();
      Alert.alert(
        "Request submitted",
        "Your cancellation request is waiting for admin approval."
      );
      onChanged?.();
    } catch (error) {
      Alert.alert(
        "Unable to submit",
        getUserFacingErrorMessage(error, "Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  if (![1, 3].includes(Number(registration?.status))) return null;

  const status = String(request?.status || "").toUpperCase();
  const isActive = Number(registration?.status) === 1;
  const hasRequest = Boolean(request);

  return (
    <View className="mx-4 mb-5 rounded-2xl border border-slate-700 bg-slate-900 p-4">
      {status === "PENDING" ? (
        <>
          <Text className="text-amber-300 font-black">Cancellation request pending</Text>
          <Text className="text-slate-400 text-sm mt-1">
            Delivery continues until admin approval. If approved, future deliveries stop from the next day and today's delivery continues.
          </Text>
          {request?.requestedat ? (
            <Text className="text-slate-500 text-xs mt-2">
              Requested on {formatDate(request.requestedat)}
            </Text>
          ) : null}
        </>
      ) : status === "APPROVED" || Number(registration?.status) === 3 ? (
        <>
          <Text className="text-white font-black">Registration cancelled</Text>
          <Text className="text-slate-400 text-sm mt-1">
            Refund status: {refundStatusLabel(request?.refund_status, hasRequest)}.
          </Text>
          {String(request?.refund_status || "").toUpperCase() === "PENDING" ? (
            <Text className="text-slate-500 text-xs mt-2">
              The ₹199 security deposit is refunded manually to your bank account after admin processing. It is not adjusted against milk bills.
            </Text>
          ) : null}
          {request?.refundedat ? (
            <Text className="text-slate-500 text-xs mt-2">
              Refunded on {formatDate(request.refundedat)}
            </Text>
          ) : null}
        </>
      ) : status === "REJECTED" ? (
        <>
          <Text className="text-rose-300 font-black">Cancellation request declined</Text>
          <Text className="text-slate-400 text-sm mt-1">
            Your registration remains active. You may submit another request if needed.
          </Text>
          {request?.adminremarks ? (
            <Text className="text-rose-200 text-xs mt-2">
              Admin note: {request.adminremarks}
            </Text>
          ) : null}
          {isActive ? (
            <TouchableOpacity
              onPress={openModal}
              className="mt-3 rounded-xl border border-rose-400/40 bg-rose-500/10 py-3 items-center"
            >
              <Text className="text-rose-200 font-bold">Submit Another Request</Text>
            </TouchableOpacity>
          ) : null}
        </>
      ) : isActive ? (
        <>
          <TouchableOpacity
            onPress={openModal}
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 py-3 items-center"
          >
            <Text className="text-rose-200 font-bold">Request Karava paal Cancellation</Text>
          </TouchableOpacity>
          <Text className="text-slate-500 text-xs text-center mt-2">
            ₹199 refundable deposit · manual bank refund after admin approval
          </Text>
        </>
      ) : null}

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end bg-black/70"
        >
          <View className="max-h-[92%] rounded-t-3xl border border-slate-700 bg-slate-950 p-5">
            <Text className="text-white text-xl font-black mb-1">Cancel Karava paal</Text>
            <Text className="text-slate-400 text-sm mb-4">
              Admin approval is required. The ₹199 deposit is refunded manually to your bank account after approval. It is not adjusted against milk bills.
            </Text>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 340 }}
            >
              <Text className="text-slate-300 text-xs font-bold mb-2">
                Reason for cancellation
              </Text>
              <View className="flex-row flex-wrap mb-3">
                {PRESET_REASONS.map((value) => (
                  <TouchableOpacity
                    key={value}
                    onPress={() => setPreset(value)}
                    className={`mr-2 mb-2 rounded-full border px-3 py-2 ${
                      preset === value
                        ? "border-rose-400 bg-rose-500/20"
                        : "border-slate-700 bg-slate-900"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        preset === value ? "text-rose-200" : "text-slate-300"
                      }`}
                    >
                      {value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Field
                label="Short note"
                value={note}
                onChangeText={setNote}
                placeholder="Add a short note (required)"
                maxLength={200}
              />
              <Field
                label="Bank account holder name"
                value={holder}
                onChangeText={setHolder}
                placeholder="Name on account"
                autoCapitalize="words"
              />
              <Field
                label="Bank account number"
                value={account}
                onChangeText={setAccount}
                placeholder="Account number"
                keyboardType="number-pad"
              />
              <Field
                label="IFSC code"
                value={ifsc}
                onChangeText={setIfsc}
                placeholder="e.g. ABCD0123456"
                autoCapitalize="characters"
              />
              <Field
                label="UPI ID"
                value={upi}
                onChangeText={setUpi}
                placeholder="name@bank"
                optional
              />
            </ScrollView>
            <View className="flex-row mt-1">
              <TouchableOpacity
                onPress={() => setVisible(false)}
                className="flex-1 mr-2 rounded-xl bg-slate-800 py-3 items-center"
              >
                <Text className="text-white font-bold">Keep Registration</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={submit}
                className={`flex-1 ml-2 rounded-xl py-3 items-center ${saving ? "bg-rose-800" : "bg-rose-500"}`}
              >
                <Text className="text-white font-black">
                  {saving ? "Submitting…" : "Submit Request"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
