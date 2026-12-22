import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { API, getUserFacingErrorMessage } from "../../App_Utils/Services/APIService";
import Storage from "../../App_Utils/Services/StorageService";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";

const FILTERS = ["PENDING", "APPROVED", "REJECTED"];

const formatDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusBg = (status) => {
  if (status === "APPROVED") return "bg-emerald-100";
  if (status === "REJECTED") return "bg-rose-100";
  return "bg-amber-100";
};

const statusText = (status) => {
  if (status === "APPROVED") return "text-emerald-700";
  if (status === "REJECTED") return "text-rose-700";
  return "text-amber-700";
};

const refundLabel = (status) => {
  const value = String(status || "").toUpperCase();
  if (value === "REFUNDED") return "Refunded";
  if (value === "PENDING") return "Refund pending";
  if (value === "FAILED") return "Refund failed";
  if (value === "NOT_APPLICABLE") return "No deposit refund due";
  return "Not applicable";
};

export default function DailyMilkCancellationRequestsScreen() {
  const navigation = useNavigation();
  const [filter, setFilter] = useState("PENDING");
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [actionModal, setActionModal] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { setLoading } = useLoading();

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await API.GET_FRESH(
        `DailyMilkRegistration/cancellation-requests?status=${filter}`
      );
      setItems(Array.isArray(response?.Response) ? response.Response : []);
    } catch (error) {
      Alert.alert(
        "Karava paal",
        getUserFacingErrorMessage(error, "Could not load cancellation requests.")
      );
    } finally {
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (item, action, extra = {}) => {
    const admin = await Storage.getData("DATA");
    const path =
      action === "approve"
        ? `DailyMilkRegistration/cancellation-requests/${item.requestid}/approve`
        : action === "reject"
          ? `DailyMilkRegistration/cancellation-requests/${item.requestid}/reject`
          : `DailyMilkRegistration/cancellation-requests/${item.requestid}/refunded`;
    setSubmitting(true);
    setLoading(
      true,
      action === "approve"
        ? "Approving cancellation…"
        : action === "reject"
          ? "Declining request…"
          : "Updating refund status…"
    );
    try {
      await API.PUT(path, {
        adminid: admin?.transid || admin?.name || "ADMIN",
        ...extra,
      });
      setActionModal(null);
      setRemarks("");
      await load();
      Alert.alert(
        "Updated",
        action === "approve"
          ? "Registration cancelled. Future deliveries are stopped from the next day. Refund is pending manual processing."
          : action === "reject"
            ? "Cancellation request declined. The registration remains active."
            : "Refund status marked as refunded."
      );
    } catch (error) {
      Alert.alert(
        "Could not update",
        getUserFacingErrorMessage(error, "Please try again.")
      );
    } finally {
      setSubmitting(false);
      setLoading(false);
    }
  };

  const confirmApprove = (item) => {
    Alert.alert(
      "Approve cancellation?",
      "This cancels the Karava paal registration and stops future deliveries from the next day. Today's delivery continues. Monthly booking amounts are not refunded. The ₹199 deposit must be refunded manually.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Approve & Cancel", style: "destructive", onPress: () => act(item, "approve") },
      ]
    );
  };

  const confirmRefunded = (item) => {
    Alert.alert(
      "Mark refunded?",
      "Only mark this after the ₹199 manual bank transfer is complete. This does not transfer money.",
      [
        { text: "Not yet", style: "cancel" },
        { text: "Mark Refunded", onPress: () => act(item, "refunded") },
      ]
    );
  };

  return (
    <View className="flex-1 bg-slate-100">
      <View className="px-4 pt-5 pb-3">
        <View className="flex-row items-center mb-2">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-white border border-slate-200 items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#0f172a" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-2xl font-black text-slate-900">
              Milk Cancellation Requests
            </Text>
            <Text className="text-slate-500 mt-1 text-xs">
              Approve to stop future deliveries. Refund the ₹199 manually, then mark it refunded.
            </Text>
          </View>
        </View>
      </View>

      <View className="flex-row px-3 pb-3">
        {FILTERS.map((value) => (
          <TouchableOpacity
            key={value}
            onPress={() => setFilter(value)}
            className={`flex-1 mx-1 rounded-xl py-3 items-center ${filter === value ? "bg-cyan-600" : "bg-white"}`}
          >
            <Text
              className={`font-black text-xs ${filter === value ? "text-white" : "text-slate-600"}`}
            >
              {value}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        contentContainerStyle={{ padding: 12, paddingBottom: 32 }}
      >
        {!items.length ? (
          <View className="items-center mt-16 px-6">
            <Ionicons name="checkmark-done-circle-outline" size={44} color="#94a3b8" />
            <Text className="text-center text-slate-500 mt-3">
              No {filter.toLowerCase()} cancellation requests.
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const depositAmount =
              item.deposit_amount != null ? Number(item.deposit_amount).toFixed(2) : null;
            const isPending = item.status === "PENDING";
            const isApproved = item.status === "APPROVED";
            const refundPending = String(item.refund_status || "").toUpperCase() === "PENDING";
            return (
              <View
                key={item.requestid}
                className="bg-white rounded-2xl border border-slate-200 p-4 mb-3"
              >
                <View className="flex-row justify-between items-start">
                  <View className="flex-1 pr-2">
                    <Text className="text-lg font-black text-slate-900">
                      {item.name || "Karava paal customer"}
                    </Text>
                    <Text className="text-slate-500 text-xs mt-1">
                      Registration: {item.registrationid}
                    </Text>
                    <Text className="text-slate-600 mt-1">
                      {item.mobile || ""} · User: {item.userid}
                    </Text>
                    {item.requestedat ? (
                      <Text className="text-slate-400 text-xs mt-1">
                        Requested {formatDate(item.requestedat)}
                      </Text>
                    ) : null}
                  </View>
                  <View className={`rounded-full px-2 py-1 ${statusBg(item.status)}`}>
                    <Text className={`text-[10px] font-black ${statusText(item.status)}`}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <Text className="text-slate-700 mt-3">
                  <Text className="font-bold">Reason: </Text>
                  {item.reason}
                </Text>

                <View className="mt-3 rounded-xl bg-slate-50 p-3">
                  <Text className="text-slate-800 font-bold">Refund details</Text>
                  <Text className="text-slate-600 mt-1">
                    Account name: {item.bank_account_name}
                  </Text>
                  <Text className="text-slate-600">
                    Account number: {item.bank_account_number}
                  </Text>
                  <Text className="text-slate-600">IFSC: {item.bank_ifsc}</Text>
                  {item.upi_id ? (
                    <Text className="text-slate-600">UPI ID: {item.upi_id}</Text>
                  ) : null}
                  <Text className="text-slate-600 mt-1">
                    Deposit: {depositAmount != null ? `₹${depositAmount}` : "No deposit record"}{" "}
                    · {refundLabel(item.refund_status)}
                  </Text>
                  {item.refundedat ? (
                    <Text className="text-slate-500 text-xs mt-1">
                      Refunded on {formatDate(item.refundedat)}
                    </Text>
                  ) : null}
                </View>

                {item.adminremarks ? (
                  <Text className="text-slate-600 text-xs mt-2">
                    Admin note: {item.adminremarks}
                  </Text>
                ) : null}

                {isPending ? (
                  <View className="flex-row mt-3">
                    <TouchableOpacity
                      onPress={() => {
                        setRemarks("");
                        setActionModal({ type: "reject", item });
                      }}
                      className="flex-1 mr-2 rounded-xl border border-rose-200 bg-rose-50 py-3 items-center"
                    >
                      <Text className="text-rose-700 font-bold">Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmApprove(item)}
                      className="flex-1 ml-2 rounded-xl bg-emerald-600 py-3 items-center"
                    >
                      <Text className="text-white font-bold">Approve & Cancel</Text>
                    </TouchableOpacity>
                  </View>
                ) : isApproved && refundPending ? (
                  <TouchableOpacity
                    onPress={() => confirmRefunded(item)}
                    className="mt-3 rounded-xl bg-cyan-700 py-3 items-center"
                  >
                    <Text className="text-white font-bold">Mark Refunded</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={Boolean(actionModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionModal(null)}
      >
        <View className="flex-1 justify-center bg-black/70 px-4">
          <View className="rounded-2xl bg-white p-5">
            <Text className="text-lg font-black text-slate-900">
              Decline cancellation request
            </Text>
            <Text className="text-slate-500 text-sm mt-1">
              The customer's registration stays active. Add an optional reason for the customer.
            </Text>
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Reason (optional)"
              placeholderTextColor="#94a3b8"
              multiline
              className="mt-3 rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-slate-900 min-h-[80px]"
            />
            <View className="flex-row mt-4">
              <TouchableOpacity
                onPress={() => setActionModal(null)}
                className="flex-1 mr-2 rounded-xl border border-slate-300 py-3 items-center"
              >
                <Text className="text-slate-700 font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={submitting}
                onPress={() =>
                  act(actionModal.item, "reject", {
                    adminremarks: remarks.trim() || null,
                  })
                }
                className={`flex-1 ml-2 rounded-xl py-3 items-center ${submitting ? "bg-rose-800" : "bg-rose-600"}`}
              >
                <Text className="text-white font-bold">
                  {submitting ? "Declining…" : "Decline Request"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
