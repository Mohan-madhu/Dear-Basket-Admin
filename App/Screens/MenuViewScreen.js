// ParentScreen.jsx
import React, { useState, useEffect } from "react";
import SectionComponent from "../Components/SectionComponent";
import DailyMilkManagerScreen from "./DailyMilkManagement/DailyMilkManagerScreen";
import Storage from "../../App_Utils/Services/StorageService";
import ViewDailyMilkRegistration from "./ViewDailyMilkRegistration";
import DearFoodieScreen from "./DearKitchen/DearFoodieScreen.js";
import {
  FEATURE_KEYS,
  getFeatureSettings,
  isFeatureEnabled,
} from "../../App_Utils/Services/FeatureSettingsService";
import { MENU_KIND, getMenuKind } from "../../App_Utils/Utils/menuIdentity";
import { ActivityIndicator, Text, View } from "react-native";

const log = (val = "", msg = "") => {
  console.log(`[MENU VIEW SCREEN] ${msg}`, val);
};

export default function MenuViewScreen({ MENU, dailyMilkRefreshKey }) {
  //log(MENU);
  const [ROLE, setROLE] = useState(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sections, setSections] = useState([]);
  const [featureSettings, setFeatureSettings] = useState(null);
  const menuKind = getMenuKind(MENU);

  const getRole = async () => {
    try {
      const role = await Storage.getData("ROLE");
      setROLE(role ? String(role).toUpperCase() : null);
    } catch (error) {
      log(error, "Failed to get ROLE");
      setROLE(null);
    } finally {
      setRoleLoaded(true);
    }
  };

  useEffect(() => {
    getRole();
  }, []);

  useEffect(() => {
    let mounted = true;
    getFeatureSettings({ fresh: true }).then((settings) => {
      if (mounted) setFeatureSettings(settings);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    // Simulate fetch safely and avoid state update after unmount
    let isMounted = true;
    const timer = setTimeout(() => {
      if (!isMounted) return;
      setSections([]);
      setLoading(true);
    }, 1000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  if (menuKind === MENU_KIND.DEAR_KITCHEN) {
    if (!isFeatureEnabled(featureSettings, FEATURE_KEYS.DEAR_KITCHEN)) {
      return (
        <View className="flex-1 items-center justify-center bg-slate-50 px-6">
          <Text className="text-center text-xl font-black text-slate-900">
            Dear Kitchen is currently unavailable
          </Text>
          <Text className="mt-2 text-center text-sm leading-6 text-slate-500">
            Food ordering has been paused by the admin. Please check again later.
          </Text>
        </View>
      );
    }
    return <DearFoodieScreen />;
  }

  if (menuKind === MENU_KIND.DAILY_MILK && (!roleLoaded || !featureSettings)) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="mt-3 text-sm text-gray-500">Loading Karava paal...</Text>
      </View>
    );
  }

  if (menuKind === MENU_KIND.DAILY_MILK) {
    if (!ROLE) {
      return (
        <View className="flex-1 items-center justify-center bg-white px-6">
          <Text className="text-center text-base font-semibold text-gray-800">
            Your session is not ready. Please sign in again.
          </Text>
        </View>
      );
    }
    if (!isFeatureEnabled(featureSettings, FEATURE_KEYS.DAILY_MILK)) {
      return (
        <View className="flex-1 items-center justify-center bg-slate-950 px-6">
          <Text className="text-center text-xl font-black text-white">
            Karava paal is currently unavailable
          </Text>
          <Text className="mt-2 text-center text-sm leading-6 text-slate-300">
            Karava paal booking and renewal have been paused by the admin.
          </Text>
        </View>
      );
    }
    if (ROLE === "ADMIN") {
      return <ViewDailyMilkRegistration />;
    } else {
      return <DailyMilkManagerScreen refreshKey={dailyMilkRefreshKey} />;
    }
  }
  return (
    <SectionComponent
      loading={loading}
      MENU={MENU}
      // placeholder="Search for atta, dal, coke…"
      onSearchPress={() => {}}
    />
  );
}
