import React, { use, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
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

  const getRole = async () => {
    const role = await Storage.getData("ROLE");
    const userId = await Storage.getData("DATA");
    const userNameFromStorage = await Storage.getData("USER");
    console.log(role);
    setROLE(role);
    setUserID(userId?.transid);
    setUserName(userId?.name || userNameFromStorage || "");

  };

  const handlePregnancyApplication = async () => {
    try {
      const data = await Storage.getData("DATA");
      const resolvedUserId = userID || data?.transid || (await Storage.getData("USERID"));
      if (!resolvedUserId) {
        Alert.alert("Login required", "Please log in again before applying for pregnancy benefits.");
        return;
      }
      const res = await API.GET(`PregnancyApplication/check-is-user-booked/${encodeURIComponent(resolvedUserId)}`);
      const bookings = Array.isArray(res?.Response) ? res.Response : [];
      if (bookings.length > 0) navigation.navigate("PregnancyApplications");
      else Alert.alert("No Booking Found", "You need to have an active Daily Milk Booking to apply for pregnancy benefits.", [{ text: "OK" }]);
    } catch (error) {
      console.error("Pregnancy application lookup failed:", error);
      Alert.alert("Unable to check booking", "Please try again.", [{ text: "OK" }]);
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
        className="bg-white p-4 rounded-xl mb-4 flex-row items-center border-l-4 border-purple-500"
        activeOpacity={0.8}
      >
        <Ionicons
          name="woman"
          size={24}
          color="#8B5CF6"
          className="mr-3"
        />
        <View>
          <Text className="text-lg text-purple-500 mb-1">Pregnancy Benefits Application</Text>
          <Text className="text-gray-500">Apply for daily milk benefits during pregnancy</Text>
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
