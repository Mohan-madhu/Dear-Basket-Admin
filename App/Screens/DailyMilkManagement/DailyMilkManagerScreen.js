import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import DailyMilkStatus from "../../Components/DailyMilkStatus";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import {
  FEATURE_KEYS,
  isFeatureEnabled,
} from "../../../App_Utils/Services/FeatureSettingsService";
import DailyMilkBooking from "../DailyMilkUserBooking30Days";
import DailyMilkRenewalBooking from "../DailyMilkUserBooking30Days_Renewal";
import DailyMilkActionHub from "./DailyMilkActionHub";
import DailyMilkRegistrationForm from "./DailyMilkRegistrationForm";
import CenterState from "./components/CenterState";
import useDailyMilkManager from "./hooks/useDailyMilkManager";
import { getBookingPhase, hasValidBookingDates } from "./dailyMilkUtils";
import DailyMilkCancellationActions from "./DailyMilkCancellationActions";
import { getMilkExpiryReminder } from "../../../App_Utils/Utils/milkExpiryReminder";

export default function DailyMilkManagerScreen({ refreshKey }) {
  const { setLoading } = useLoading();
  const {
    userData,
    registration,
    bookings,
    demoOrders,
    featureSettings,
    screenLoading,
    refreshing,
    refreshAll,
    submitDemo,
  } = useDailyMilkManager({ refreshKey, setLoading });
  const [modeOverride, setModeOverride] = useState(null);
  const [renewalBooking, setRenewalBooking] = useState(null);
  const expiryReminder = useMemo(() => getMilkExpiryReminder(bookings), [bookings]);

  const phaseInfo = useMemo(() => getBookingPhase(bookings), [bookings]);
  const registrationStatus = Number(registration?.status);
  const renewalSource = useMemo(() => {
    if (hasValidBookingDates(renewalBooking)) return [renewalBooking];
    if (hasValidBookingDates(phaseInfo.latestBooking)) return [phaseInfo.latestBooking];
    return phaseInfo.validBookings.filter(hasValidBookingDates);
  }, [renewalBooking, phaseInfo.latestBooking, phaseInfo.validBookings]);
  const statusKey = useMemo(() => {
    const ids = phaseInfo.activeBookings.map((item) => item?.transid).filter(Boolean).join("-");
    return ids || phaseInfo.latestBooking?.transid || "daily-milk-status";
  }, [phaseInfo.activeBookings, phaseInfo.latestBooking?.transid]);

  const handleBookingCompleted = useCallback(async () => {
    setLoading(true, "Refreshing Karava paal...");
    try {
      setModeOverride(null);
      setRenewalBooking(null);
      await refreshAll({ silent: true });
    } finally {
      setLoading(false);
    }
  }, [refreshAll, setLoading]);

  const handleRegistered = useCallback(async () => {
    setModeOverride(null);
    setLoading(true, "Refreshing Karava paal...");
    try {
      await refreshAll({ silent: true });
    } finally {
      setLoading(false);
    }
  }, [refreshAll, setLoading]);

  const askDemo = useCallback(() => {
    Alert.alert("Demo Karava paal", "Select delivery batch.", [
      { text: "Morning", onPress: () => submitDemo("Morning") },
      { text: "Evening", onPress: () => submitDemo("Evening") },
      { text: "Cancel", style: "cancel" },
    ]);
  }, [submitDemo]);

  // QA change (CHG-002): refreshAll() sets screenLoading AND refreshing to true on the first load,
  // so "screenLoading && !refreshing" was never true and the spinner was skipped. The screen then
  // fell through to the "Login required" state while the user was still being read from storage.
  // Pull-to-refresh uses refreshAll({ silent: true }), which never sets screenLoading, so it is unaffected.
  if (screenLoading) {
    return (
      <View className="flex-1 bg-slate-950 items-center justify-center">
        <ActivityIndicator color="#22d3ee" size="large" />
        <Text className="text-slate-300 mt-4 font-semibold">
          Loading Karava paal...
        </Text>
      </View>
    );
  }

  if (!userData?.transid) {
    return (
      <CenterState
        icon="person-circle-outline"
        title="Login required"
        subtitle="Please login again to manage Karava paal."
        actionLabel="Refresh"
        onAction={() => refreshAll()}
      />
    );
  }

  if (!isFeatureEnabled(featureSettings, FEATURE_KEYS.DAILY_MILK)) {
    return (
      <CenterState
        icon="lock-closed-outline"
        title="Karava paal is currently unavailable"
        subtitle="Karava paal booking and renewal have been paused by the admin."
        actionLabel="Refresh"
        onAction={() => refreshAll()}
      />
    );
  }

  if (!registration) {
    return (
      <DailyMilkRegistrationForm
        userData={userData}
        onRegistered={handleRegistered}
      />
    );
  }

  if (registrationStatus === 3) {
    if (modeOverride === "re-register") {
      return (
        <DailyMilkRegistrationForm
          userData={{
            ...registration,
            ...userData,
            name: registration.name,
            dob: registration.dob,
            address: registration.address,
            mobile: registration.mobile,
            latitude: registration.latitude,
            longitude: registration.longitude,
            familymembers: registration.familymembers,
          }}
          onRegistered={handleRegistered}
        />
      );
    }
    return (
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerStyle={{ paddingTop: 32, paddingBottom: 40 }}
      >
        <View className="px-4 mb-3">
          <Text className="text-white text-2xl font-black">Registration cancelled</Text>
          <Text className="text-slate-400 text-sm mt-1">
            Your ₹199 security deposit refund is tracked here. You can register again with a fresh deposit.
          </Text>
        </View>
        <DailyMilkCancellationActions
          registration={registration}
          userData={userData}
          onChanged={() => refreshAll({ silent: true })}
        />
        <TouchableOpacity
          onPress={() => setModeOverride("re-register")}
          className="mx-4 rounded-2xl bg-cyan-500 px-4 py-4 items-center"
        >
          <Text className="text-slate-950 font-black">Register for Karava paal Again</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (registrationStatus === 0) {
    return (
      <CenterState
        icon="hourglass-outline"
        title="Waiting for approval"
        subtitle="Your Karava paal registration is pending admin approval."
        actionLabel="Refresh"
        onAction={() => refreshAll()}
      />
    );
  }

  if (registrationStatus === 2) {
    return (
      <CenterState
        icon="close-circle-outline"
        title="Registration rejected"
        subtitle="Please contact admin to update your registration details."
        actionLabel="Refresh"
        onAction={() => refreshAll()}
      />
    );
  }

  // QA CHG-017: before the start date the page showed only the upcoming card,
  // so day 1 could never be skipped or changed. This opens the normal
  // Manage Booking panel (skip / reduce / extra) for the upcoming booking.
  if (modeOverride === "manage_upcoming" && phaseInfo.phase === "future" && phaseInfo.latestBooking?.transid) {
    return (
      <View className="flex-1 bg-slate-950">
        <View className="px-4 pt-4">
          <TouchableOpacity
            className="self-start rounded-full bg-slate-800 px-4 py-2 mb-2"
            onPress={() => {
              setModeOverride(null);
              refreshAll({ silent: true });
            }}
          >
            <Text className="text-cyan-200 font-bold">Back</Text>
          </TouchableOpacity>
        </View>
        <DailyMilkStatus key={`upcoming-${phaseInfo.latestBooking.transid}`} BookingData={[phaseInfo.latestBooking]} />
      </View>
    );
  }

  if (modeOverride === "new_booking") {
    return (
      <ScrollView
        className="flex-1 bg-slate-950"
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-4 pt-4">
          <TouchableOpacity
            className="self-start rounded-full bg-slate-800 px-4 py-2 mb-2"
            onPress={() => setModeOverride(null)}
          >
            <Text className="text-cyan-200 font-bold">Back</Text>
          </TouchableOpacity>
        </View>
        <DailyMilkBooking
          DailyMilkRegistrationID={registration.transid}
          setupd={() => refreshAll({ silent: true })}
          CheckAlreadyRegistered={() => refreshAll({ silent: true })}
          onBookingCompleted={handleBookingCompleted}
        />
      </ScrollView>
    );
  }

  if (modeOverride === "renewal") {
    if (renewalSource.length === 0) {
      return (
        <CenterState
          icon="alert-circle-outline"
          title="Renewal data unavailable"
          subtitle="Please refresh Karava paal details before renewing."
          actionLabel="Refresh"
          onAction={() => {
            setModeOverride(null);
            refreshAll({ silent: true });
          }}
        />
      );
    }

    return (
      <View className="flex-1 bg-slate-950">
        <View className="px-4 pt-4">
          <TouchableOpacity
            className="self-start rounded-full bg-slate-800 px-4 py-2 mb-2"
            onPress={() => setModeOverride(null)}
          >
            <Text className="text-cyan-200 font-bold">Back</Text>
          </TouchableOpacity>
        </View>
        <DailyMilkRenewalBooking
          key={renewalSource[0]?.transid || "daily-milk-renewal"}
          UserBooked={renewalSource}
          onBookingCompleted={handleBookingCompleted}
        />
      </View>
    );
  }

  if (phaseInfo.phase === "active") {
    return (
      <View className="flex-1 bg-slate-950">
        {expiryReminder && (
          <View accessibilityRole="alert" className="mx-4 mt-3 rounded-2xl border border-amber-500 bg-slate-800 p-4">
            <Text className="text-amber-200 text-lg font-bold">
              {expiryReminder.daysRemaining === 0 ? "Booking Ends Today" : "Booking Expiring Soon"}
            </Text>
            {expiryReminder.bookings.map((booking) => (
              <TouchableOpacity
                key={booking.transid}
                accessibilityRole="button"
                accessibilityLabel={`Renew ${booking.productname || "milk booking"}`}
                onPress={() => {
                  setRenewalBooking(booking);
                  setModeOverride("renewal");
                }}
                className="mt-2 rounded-xl bg-cyan-500 px-3 py-3"
              >
                <Text className="text-slate-950 font-bold">Renew {booking.productname || "milk booking"}</Text>
                <Text className="text-slate-950">Ends {String(booking.bookingenddate).slice(0, 10)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <DailyMilkStatus
          key={statusKey}
          BookingData={phaseInfo.activeBookings}
        />
        <DailyMilkCancellationActions registration={registration} userData={userData} onChanged={() => refreshAll({ silent: true })} />
      </View>
    );
  }

  if (phaseInfo.phase === "future") {
    return (
        <DailyMilkActionHub
        registration={registration}
        phase={phaseInfo.phase}
        latestBooking={phaseInfo.latestBooking}
        featureSettings={featureSettings}
        demoOrders={demoOrders}
        refreshing={refreshing}
        onBook={() => setModeOverride("new_booking")}
        onRenew={() => setModeOverride("renewal")}
        onDemo={askDemo}
          onRefresh={() => refreshAll({ silent: true })}
          onManageUpcoming={() => setModeOverride("manage_upcoming")}
          cancellationActions={<DailyMilkCancellationActions registration={registration} userData={userData} onChanged={() => refreshAll({ silent: true })} />}
      />
    );
  }

  return (
    <DailyMilkActionHub
      registration={registration}
      phase={phaseInfo.phase}
      latestBooking={phaseInfo.latestBooking}
      featureSettings={featureSettings}
      demoOrders={demoOrders}
      refreshing={refreshing}
      onBook={() => setModeOverride("new_booking")}
      onRenew={() => setModeOverride("renewal")}
      onDemo={askDemo}
      onRefresh={() => refreshAll({ silent: true })}
      cancellationActions={<DailyMilkCancellationActions registration={registration} userData={userData} onChanged={() => refreshAll({ silent: true })} />}
    />
  );
}
