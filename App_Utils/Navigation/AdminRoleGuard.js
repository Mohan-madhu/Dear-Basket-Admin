import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import Storage from "../Services/StorageService";
import { resetToLogin } from "../Services/AuthNavigationService";

const ADMIN_ROLE = "ADMIN";

const clearAuthStorage = async () => {
  await Promise.all([
    Storage.removeData("USER"),
    Storage.removeData("ROLE"),
    Storage.removeData("DATA"),
    Storage.removeData("ACCESS_TOKEN"),
    Storage.removeData("USERID"),
  ]);
};

export const AdminRoleGuard = ({ children, navigation }) => {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    const verifyRole = async () => {
      const [role, accessToken] = await Promise.all([
        Storage.getData("ROLE"),
        Storage.getData("ACCESS_TOKEN"),
      ]);
      const isAdmin =
        Boolean(accessToken) &&
        String(role || "").trim().toUpperCase() === ADMIN_ROLE;

      if (!active) return;

      if (isAdmin) {
        setAuthorized(true);
        setChecking(false);
        return;
      }

      await clearAuthStorage();
      if (!active) return;
      setChecking(false);
      resetToLogin(navigation);
    };

    verifyRole().catch(async (error) => {
      console.error("Admin role verification failed:", error);
      if (!active) return;
      await clearAuthStorage();
      if (!active) return;
      setChecking(false);
      resetToLogin(navigation);
    });

    return () => {
      active = false;
    };
  }, [navigation]);

  if (checking || !authorized) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return children;
};

export const withAdminRoleGuard = (ScreenComponent) => {
  const GuardedScreen = (props) => (
    <AdminRoleGuard navigation={props.navigation}>
      <ScreenComponent {...props} />
    </AdminRoleGuard>
  );

  GuardedScreen.displayName = `AdminRoleGuard(${ScreenComponent.displayName || ScreenComponent.name || "Screen"})`;
  return GuardedScreen;
};
