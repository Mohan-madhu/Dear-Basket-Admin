import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from "react-native";
import { useDispatch } from "react-redux";
import Storage from "../../App_Utils/Services/StorageService";
import { clearCart } from "../Redux/CartReducer";
import { clearFavorites } from "../Redux/FavouriteReducer";
import { Ionicons } from "@expo/vector-icons";
import { API } from "../../App_Utils/Services/APIService";
import { resetToLogin } from "../../App_Utils/Services/AuthNavigationService";

export default function UserDashboard({ navigation }) {
  const dispatch = useDispatch();
  const [ROLE, setROLE] = useState(null);
  const [userID, setUserID] = useState(null);
  const [userName, setUserName] = useState("");
  const [checkingPregnancyBooking, setCheckingPregnancyBooking] = useState(false);

  // Storage values have not always had the same shape (DATA can be an object or
  // a JSON string and USERID can be a scalar or an object).  Normalize them at
  // the point of use instead of sending an undefined id to the API.
  const normalizeUserId = (value) => {
    let candidate = value;
    if (typeof candidate === "string") {
      try {
        candidate = JSON.parse(candidate);
      } catch {
        // A plain string is also a valid stored id.
      }
    }

    if (candidate && typeof candidate === "object") {
      candidate = candidate.transid || candidate.id || candidate.userid;
    }

    return candidate === null || candidate === undefined || String(candidate).trim() === ""
      ? null
      : String(candidate).trim();
  };

  const getStoredUserId = async () => {
    const [data, storedUserId] = await Promise.all([
      Storage.getData("DATA"),
      Storage.getData("USERID"),
    ]);
    return normalizeUserId(data) || normalizeUserId(storedUserId);
  };

  const getRole = async () => {
    const role = await Storage.getData("ROLE");
    const userId = await Storage.getData("DATA");
    const userNameFromStorage = await Storage.getData("USER");
    console.log(role);
    setROLE(role);
    const parsedUser = typeof userId === "string" ? (() => {
      try { return JSON.parse(userId); } catch { return null; }
    })() : userId;
    setUserID(normalizeUserId(parsedUser));
    setUserName(parsedUser?.name || userNameFromStorage || "");

  };

  const handlePregnancyApplication = async () => {
    if (checkingPregnancyBooking) return;
    setCheckingPregnancyBooking(true);
    try {
      // Read storage again rather than relying on state populated by the
      // initial effect; users can arrive here before that effect completes.
      const resolvedUserId = await getStoredUserId();
      if (!resolvedUserId) {
        Alert.alert("Login required", "Your user information is unavailable. Please log in again before applying for pregnancy benefits.", [
          { text: "OK" },
        ]);
        return;
      }

      setUserID(resolvedUserId);
      // Do not use a cached booking result: a newly-created/expired booking
      // must not make this decision from stale dashboard state.
      const res = await API.GET_FRESH(`PregnancyApplication/check-is-user-booked/${encodeURIComponent(resolvedUserId)}`);
      const bookings = Array.isArray(res) ? res : Array.isArray(res?.Response) ? res.Response : [];
      if (bookings.length > 0) navigation.navigate("PregnancyApplications");
      else Alert.alert("No Booking Found", "You need to have an active Karava paal Booking to apply for pregnancy benefits.", [{ text: "OK" }]);
    } catch (error) {
      console.error("Pregnancy application lookup failed:", error);
      Alert.alert("Unable to check booking", "We couldn't verify your booking. Check your internet connection and try again.", [
        { text: "Cancel", style: "cancel" },
        { text: "Retry", onPress: handlePregnancyApplication },
      ]);
    } finally {
      setCheckingPregnancyBooking(false);
    }
    //navigation.navigate("PregnancyApplications")
  };

  useEffect(() => {
    getRole();
  }, []);

  return (
    <View className="flex-1 bg-neutral-50 p-5">
      <Text className="text-3xl font-bold text-gray-900 mb-4">
        👋 Welcome {userName || "User"}
      </Text>

    

      <TouchableOpacity
        onPress={() => navigation.navigate("UserDetailsUpdateScreen")}
        className="bg-white p-4 rounded-xl mb-4 flex-row items-center border-l-4 border-blue-500"
        activeOpacity={0.8}
      >
        <Ionicons
          name="create-outline"
          size={24}
          color="#2563EB"
          className="mr-3"
        />
        <View>
          <Text className="text-lg text-blue-600 mb-1">Update User Details</Text>
          <Text className="text-gray-500">
            Edit your contact and delivery information
          </Text>
        </View>
      </TouchableOpacity>

    

      {/* My Favorites Button */}
      <TouchableOpacity
        onPress={() => navigation.navigate("FavoritesScreen")}
        className="bg-white p-4 rounded-xl mb-4 flex-row items-center border-l-4 border-pink-500"
        activeOpacity={0.8}
      >
        <Ionicons
          name="heart"
          size={24}
          color="#EC4899"
          className="mr-3"
        />
        <View>
          <Text className="text-lg text-pink-500 mb-1">My Favorites</Text>
          <Text className="text-gray-500">View your saved favorite items</Text>
        </View>
      </TouchableOpacity>

      {/* NEW: Pregnancy Application Button */}
      <TouchableOpacity
        onPress={handlePregnancyApplication}
        disabled={checkingPregnancyBooking}
        className="bg-white p-4 rounded-xl mb-4 flex-row items-center border-l-4 border-purple-500"
        activeOpacity={0.8}
      >
        {checkingPregnancyBooking ? (
          <ActivityIndicator size="small" color="#8B5CF6" className="mr-3" />
        ) : (
          <Ionicons name="woman" size={24} color="#8B5CF6" className="mr-3" />
        )}
        <View>
          <Text className="text-lg text-purple-500 mb-1">Pregnancy Benefits Application</Text>
          <Text className="text-gray-500">Apply for Karava paal benefits during pregnancy</Text>
        </View>
      </TouchableOpacity>

      {/* Raise Ticket Button */}
      <TouchableOpacity
        onPress={() => navigation.navigate("RaiseTicket")}
        className="mt-2 bg-emerald-500 py-3.5 rounded-lg"
        activeOpacity={0.8}
      >
        <Text className="text-white text-center font-bold text-base">
          🛠️ Raise a Ticket
        </Text>
      </TouchableOpacity>

      {/* Logout Button */}
      <TouchableOpacity
        onPress={async () => {
          await Storage.removeData("USER");
          await Storage.removeData("ROLE");
          await Storage.removeData("DATA");
           await Storage.removeData("ACCESS_TOKEN");
           await Storage.removeData("USERID");
           await Storage.removeData("favorites");
           await Storage.removeData("cart");
           dispatch(clearCart());
           dispatch(clearFavorites());
           resetToLogin(navigation);
        }}
        className="mt-8"
      >
        <Text className="text-red-500 text-center font-semibold">
          Logout
        </Text>
      </TouchableOpacity>
    </View>
  );
}
