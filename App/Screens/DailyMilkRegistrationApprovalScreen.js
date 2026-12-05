import React, { useEffect, useMemo, useRef, useState } from "react";
import ScreenHeader from "../../App_Utils/UI/ScreenHeader";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ScrollView,
  Linking,
  Platform,
} from "react-native";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";
import { API, getUserFacingErrorMessage } from "../../App_Utils/Services/APIService";
import Animated, { FadeIn, FadeOut, Layout } from "react-native-reanimated";
import { useNavigation } from "@react-navigation/native";
import Icon from "react-native-vector-icons/MaterialIcons";
import Storage from "../../App_Utils/Services/StorageService";
import { set } from "date-fns";

const DailyMilkRegistrationApprovalScreen = () => {
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const { setLoading } = useLoading();
  const [USER, setUSER] = useState(null);
  const [USERID, setUSERID] = useState(null);
  const [updatingIds, setUpdatingIds] = useState(() => new Set());
  const actionGuardRef = useRef(new Set());
  const navigation = useNavigation();
  // QA change (CHG-009): search by name, mobile, registration ID or address.
  const [search, setSearch] = useState("");
  const visibleRegistrations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pendingRegistrations;
    return pendingRegistrations.filter((item) =>
      [item?.name, item?.mobile, item?.transid, item?.userid, item?.address]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [pendingRegistrations, search]);
  // QA change (CHG-013): how many pending booking rows share each registration id.
  const pendingCountByRegistration = useMemo(() => {
    const counts = {};
    pendingRegistrations.forEach((item) => {
      const k = String(item?.transid || "");
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }, [pendingRegistrations]);

  const getRole = async () => {
    const data = await Storage.getData("DATA");
    setUSER(data.name);
    setUSERID(data.transid);
  };

  useEffect(() => {
    getRole();
  }, []);

  const fetchPendingRegistrations = async () => {
    try {
      setLoading(true, "Fetching registrations...");
      const res = await API.GET("DailyMilkBooking/DailyMilkApproval");
      // QA change (CHG-004): the API returns rows in no fixed order (no ORDER BY in
      // DailyMilkBooking/DailyMilkApproval), so sort by request time, oldest first,
      // so the admin works through the queue in the order customers applied.
      const requestTime = (item) => {
        const t = new Date(item?.rcm || 0).getTime();
        return Number.isNaN(t) ? 0 : t;
      };
      const pending = (Array.isArray(res?.Response) ? res.Response : [])
        .filter((item) => item.status === 0)
        .sort((a, b) => requestTime(a) - requestTime(b));
      setPendingRegistrations(pending);
      console.log("Pending Registrations:", pending);
    } catch (err) {
      Alert.alert("Error", "Failed to fetch registrations");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const confirmStatusUpdate = (transid, newStatus, item) => {
    const registrationKey = String(transid);
    if (actionGuardRef.current.has(registrationKey)) return;

    // Guard synchronously before opening the dialog so rapid taps cannot queue
    // multiple confirmations before React has re-rendered the row.
    actionGuardRef.current.add(registrationKey);
    Alert.alert(
      `${newStatus === 1 ? "Approve" : "Reject"} registration?`,
      `Are you sure you want to ${newStatus === 1 ? "approve" : "reject"} this Daily Milk registration?`,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => actionGuardRef.current.delete(registrationKey),
        },
        {
          text: newStatus === 1 ? "Approve" : "Reject",
          style: newStatus === 2 ? "destructive" : "default",
          onPress: () => handleStatusUpdate(transid, newStatus, item),
        },
      ],
      { cancelable: false }
    );
  };

  const handleStatusUpdate = async (transid, newStatus, item) => {
    const registrationKey = String(transid);
    setUpdatingIds((current) => new Set(current).add(registrationKey));

    console.log("Handling status update for:", transid, "New Status:", newStatus, "Item:", item);
    try {
      setLoading(true, `Processing ${newStatus === 1 ? "approval" : "rejection"}...`);

      const payload = {
        transid,
        status: newStatus,
        luu: USER,
        userid: item.userid,
        dailymilkbookingid: item.transid
      };
      console.log("Update Response:", payload);
      const res = await API.PUT("DailyMilkBooking/DailyMilkStatusUpdate", payload);

      Alert.alert(
        "Success",
        `Registration ${newStatus === 1 ? "approved" : "rejected"} successfully`,
        [{ text: "OK", onPress: fetchPendingRegistrations }]
      );

    } catch (err) {
      const message = getUserFacingErrorMessage(err, "Failed to update status");
      // QA change (CHG-004): the server refuses approval until the customer is mapped to a
      // delivery partner, but the old alert did not say where to do that. Offer a direct link.
      if (/not mapped to any partner/i.test(message)) {
        Alert.alert(
          "Map a delivery partner first",
          `${item?.name || "This customer"} is not mapped to a delivery partner yet. Map them in "User-Partner Mapping", then come back and approve.`,
          [
            { text: "Later", style: "cancel" },
            {
              text: "Open Mapping",
              onPress: () => navigation.navigate("PartnerUserMappingScreen"),
            },
          ]
        );
      } else {
        Alert.alert("Error", message);
      }
      console.log("Daily Milk registration status update failed:", err?.message || err);
    } finally {
      actionGuardRef.current.delete(registrationKey);
      setUpdatingIds((current) => {
        const next = new Set(current);
        next.delete(registrationKey);
        return next;
      });
      setLoading(false);
    }
  };

  const openMap = (latitude, longitude) => {
    if (!latitude || !longitude) {
      Alert.alert("Error", "Location coordinates not available");
      return;
    }

    const url = Platform.select({
      ios: `maps://app?ll=${latitude},${longitude}`,
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}`,
    });

    Linking.openURL(url).catch(() =>
      Alert.alert("Error", "Could not open maps app")
    );
  };

  useEffect(() => {
    fetchPendingRegistrations();
  }, []);






  // If you're in React Native, make sure these are imported where you use them:
  // import { Linking, Platform } from "react-native";

  // Helpers (put these inside your component file)
  const formatDate = (iso) => {
    if (!iso) return "-";
    const d = new Date(iso);
    return isNaN(+d)
      ? "-"
      : new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(d);
  };

  const formatDateRange = (start, end) => {
    const s = formatDate(start);
    const e = formatDate(end);
    return `${s} → ${e}`;
  };

  const formatCurrency = (num) =>
    typeof num === "number"
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(num)
      : "-";

  const statusInfo = (status) => {
    // 0: pending, 1: approved, 2: rejected (adjust if your API differs)
    switch (status) {
      case 1:
        return { label: "Approved", badgeCls: "bg-green-100 text-green-800" };
      case 2:
        return { label: "Rejected", badgeCls: "bg-red-100 text-red-800" };
      default:
        return { label: "Pending", badgeCls: "bg-amber-100 text-amber-800" };
    }
  };

  // optional: call & map helpers
  const callNumber = (phone) => {
    Linking.openURL(`tel:${phone}`);
  };

  const openMapSafe = (lat, lng, label) => {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return;
    const q = encodeURIComponent(label ?? "Location");
    const url =
      Platform.select({
        ios: `http://maps.apple.com/?ll=${latitude},${longitude}&q=${q}`,
        android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${q})`,
        default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
      }) || "";
    Linking.openURL(url);
  };

  // export if needed
  // export { formatDate, formatDateRange, formatCurrency, statusInfo, callNumber, openMapSafe };



  return (
    <View className="flex-1 bg-gray-50">
      {/* QA change (CHG-009): shared header with back button, refresh and search. */}
      <ScreenHeader
        title="Pending Approvals"
        subtitle={`${pendingRegistrations.length} waiting · oldest first`}
        right={
          <TouchableOpacity
            onPress={fetchPendingRegistrations}
            accessibilityLabel="Refresh"
            className="p-2 bg-blue-100 rounded-full"
          >
            <Icon name="refresh" size={20} color="#3b82f6" />
          </TouchableOpacity>
        }
        search={{
          value: search,
          onChangeText: setSearch,
          placeholder: "Search name, mobile or registration ID",
        }}
      />
    <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>

      {pendingRegistrations.length === 0 ? (
        <View className="items-center justify-center mt-16">
          <Icon name="check-circle" size={48} color="#d1d5db" />
          <Text className="text-gray-500 text-lg mt-4">
            No pending registrations
          </Text>
        </View>
      ) : (
        <View className="space-y-4">
          {/* {pendingRegistrations.map((item) => (
            <Animated.View
              key={item.transid}
              entering={FadeIn.delay(100)}
              exiting={FadeOut}
              layout={Layout.springify()}
              className="bg-white p-4 rounded-xl shadow-sm border border-gray-200"
            >
              <View className="flex-row justify-between items-start">
                <View className="flex-1">
                  <Text className="text-lg font-bold text-gray-800">
                    {item.name}
                  </Text>
                  <Text className="text-gray-500 text-sm">
                    ID: {item.transid}
                  </Text>
                  <Text className="text-gray-600 mt-1">
                    <Icon name="phone" size={14} color="#4b5563" /> {item.mobile}
                  </Text>
                </View>
                <Text className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full">
                  Pending
                </Text>
              </View>

              <View className="mt-3 space-y-1">
                <Text className="text-gray-600" numberOfLines={2}>
                  <Icon name="home" size={14} color="#4b5563" /> {item.address}
                </Text>
                <Text className="text-gray-600">
                  <Icon name="people" size={14} color="#4b5563" /> {item.familymembers} family members
                </Text>
                <Text className="text-gray-600">
                  <Icon name="cake" size={14} color="#4b5563" /> {new Date(item.dob).toLocaleDateString()}
                </Text>
              </View>

              <View className="flex-row justify-between mt-4 space-x-2">
                <TouchableOpacity
                  className="flex-row items-center justify-center flex-1 px-4 py-3 bg-blue-500 rounded-lg shadow-sm"
                  onPress={() => openMap(item.latitude, item.longitude)}
                >
                  <Icon name="map" size={18} color="white" />
                  <Text className="text-white font-medium ml-2">
                    View Location
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="flex-row justify-between mt-3 space-x-5">
                <TouchableOpacity
                  className="flex-1 flex-row items-center justify-center px-4 py-3 mr-2 bg-red-500 rounded-lg shadow-sm"
                  onPress={() => handleStatusUpdate(item.transid, 2)}
                >
                  <Icon name="close" size={20} color="white" />
                  <Text className="text-white font-medium ml-2">Reject</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  className="flex-1 flex-row items-center justify-center ml-2 px-4 py-3 bg-green-500 rounded-lg shadow-sm"
                  onPress={() => handleStatusUpdate(item.transid, 1)}
                >
                  <Icon name="check" size={20} color="white" />
                  <Text className="text-white font-medium ml-2">Approve</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          ))} */}

          {visibleRegistrations.length === 0 ? (
            <View className="bg-white p-4 rounded-xl border border-gray-200">
              <Text className="text-gray-600 text-center">
                {search.trim() ? "No registrations match your search." : "No pending registrations."}
              </Text>
            </View>
          ) : (
            visibleRegistrations.map((item, index) => {
              const s = statusInfo(item.status ?? 0);
              const isUpdating = updatingIds.has(String(item.transid));
              // QA change (CHG-013): the API returns one row per *booking* but only the
              // registration id (b.transid), so a customer with several pending bookings produced
              // duplicate React keys. Build a unique key per row.
              const rowKey = `${item.transid}|${item.bookingstartdate || ""}|${item.rcm || ""}|${index}`;
              const sameRegistrationCount = pendingCountByRegistration[String(item.transid)] || 1;
              return (
                <Animated.View
                  key={rowKey}
                  entering={FadeIn.delay(100)}
                  exiting={FadeOut}
                  layout={Layout.springify()}
                  className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-3"
                >
                  {/* Header */}
                  <View className="flex-row justify-between items-start">
                    <View className="flex-1 pr-2">
                      <Text className="text-lg font-bold text-gray-800">{item.name}</Text>
                      <Text className="text-gray-500 text-xs mt-0.5">ID: {item.transid}</Text>
                      <Text className="text-gray-600 mt-1">
                        <Icon name="phone" size={14} color="#4b5563" /> {item.mobile}
                      </Text>
                      {/* QA change (CHG-013): warn that Approve/Reject applies to every booking of
                          this registration (backend updates WHERE dailymilkregistrationid = ...). */}
                      {sameRegistrationCount > 1 ? (
                        <View className="mt-2 self-start rounded-lg bg-amber-50 border border-amber-200 px-2 py-1">
                          <Text className="text-amber-800 text-xs font-semibold">
                            {sameRegistrationCount} pending bookings for this customer · Approve/Reject applies to all of them
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className={`text-xs px-2 py-1 rounded-full ${s.badgeCls}`}>
                      {s.label}
                    </Text>
                  </View>

                  {/* Body */}
                  <View className="mt-3 space-y-1">
                    <Text className="text-gray-600" numberOfLines={2}>
                      <Icon name="home" size={14} color="#4b5563" /> {item.address}
                    </Text>

                    <Text className="text-gray-600">
                      <Icon name="people" size={14} color="#4b5563" /> {item.familymembers} family members
                    </Text>

                    <Text className="text-gray-600">
                      <Icon name="cake" size={14} color="#4b5563" /> {formatDate(item.dob)}
                    </Text>

                    <Text className="text-gray-600">
                      <Icon name="local-shipping" size={14} color="#4b5563" /> Delivery: {item.deliverytype || "-"}
                    </Text>

                    <Text className="text-gray-600">
                      <Icon name="shopping-cart" size={14} color="#4b5563" /> {item.productname} × {item.quantity} @ {formatCurrency(item.price)}
                    </Text>

                    <Text className="text-gray-600">
                      <Icon name="date-range" size={14} color="#4b5563" /> {formatDateRange(item.bookingstartdate, item.bookingenddate)}
                    </Text>

                    <Text className="text-gray-500 text-xs">
                      <Icon name="person" size={12} color="#6b7280" /> Created by {item.rcu} · {formatDate(item.rcm)}
                    </Text>
                  </View>

                  {/* Actions */}
                  <View className="flex-row justify-between mt-4 space-x-2">
                    <TouchableOpacity
                      className="flex-row items-center justify-center flex-1 px-4 py-3 bg-blue-500 rounded-lg shadow-sm"
                      onPress={() => openMapSafe(item.latitude, item.longitude, item.name)}
                    >
                      <Icon name="map" size={18} color="white" />
                      <Text className="text-white font-medium ml-2">View Location</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      className="flex-row items-center justify-center flex-1 px-4 py-3 bg-gray-800 rounded-lg shadow-sm ml-2"
                      onPress={() => callNumber(item.mobile)}
                    >
                      <Icon name="phone" size={18} color="white" />
                      <Text className="text-white font-medium ml-2">Call</Text>
                    </TouchableOpacity>
                  </View>

                  <View className="flex-row justify-between mt-3">
                    <TouchableOpacity
                      className={`flex-1 flex-row items-center justify-center px-4 py-3 mr-2 bg-red-500 rounded-lg shadow-sm ${isUpdating ? "opacity-50" : ""}`}
                      disabled={isUpdating}
                      onPress={() => confirmStatusUpdate(item.transid, 2, item)}
                    >
                      <Icon name="close" size={20} color="white" />
                      <Text className="text-white font-medium ml-2">Reject</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      className={`flex-1 flex-row items-center justify-center ml-2 px-4 py-3 bg-green-500 rounded-lg shadow-sm ${isUpdating ? "opacity-50" : ""}`}
                      disabled={isUpdating}
                      onPress={() => confirmStatusUpdate(item.transid, 1, item)}
                    >
                      <Icon name="check" size={20} color="white" />
                      <Text className="text-white font-medium ml-2">Approve</Text>
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              );
            })
          )}



        </View>
      )}
    </ScrollView>
    </View>
  );
};

export default DailyMilkRegistrationApprovalScreen;
