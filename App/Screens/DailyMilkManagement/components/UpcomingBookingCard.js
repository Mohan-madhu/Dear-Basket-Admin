// QA change (CHG-007): details for a Daily Milk booking that starts in the future.
// Before this, a customer with a future booking only saw "Booking scheduled" and the start date,
// with no approval status, payment status, delivery time or plan details.
// Uses only fields already returned by GET DailyMilkBooking/UserBookings/:id (no API change).
import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Config } from "../../../../config";
import { normalizeDate } from "../dailyMilkUtils";

const DAY_MS = 24 * 60 * 60 * 1000;

const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const formatMoney = (value) =>
  `₹${toNumber(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatQty = (value) => {
  const n = toNumber(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
};

const formatDay = (date) =>
  date
    ? date.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })
    : "N/A";

const formatClock = (hour, minute) => {
  const h = Number(hour);
  const m = Number(minute) || 0;
  if (!Number.isFinite(h)) return "";
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
};

const getSlot = (deliverytype) => {
  const key = String(deliverytype || "").trim().toLowerCase().startsWith("m") ? "Morning" : "Evening";
  const promise = Config?.DAILY_MILK_DELIVERY_PROMISE?.[key];
  if (!promise) return { label: deliverytype || "—", window: "", cutoff: "" };
  return {
    label: key,
    window: `${formatClock(promise.startHour, promise.startMinute)} – ${formatClock(promise.endHour, promise.endMinute)}`,
    cutoff:
      key === "Morning"
        ? `${formatClock(promise.cutoffHour, promise.cutoffMinute)} the day before`
        : `${formatClock(promise.cutoffHour, promise.cutoffMinute)} the same day`,
  };
};

// Booking status values used by the Milk Approval flow: 0 = pending, 1 = approved, 2 = rejected.
const getApproval = (status) => {
  const s = Number(status);
  if (s === 1) return { label: "Approved", tone: "green", icon: "checkmark-circle" };
  if (s === 2) return { label: "Rejected", tone: "red", icon: "close-circle" };
  return { label: "Waiting for admin approval", tone: "amber", icon: "time" };
};

const getPayment = (booking) => {
  const status = String(booking?.payment_status || "").trim().toUpperCase();
  const total = toNumber(booking?.totalamount);
  const paid = toNumber(booking?.paidamount);
  if (status === "PAID" || (total > 0 && paid >= total - 0.009)) {
    return { label: "Paid", tone: "green", icon: "checkmark-circle" };
  }
  if (paid > 0) return { label: `Part paid (${formatMoney(paid)})`, tone: "slate", icon: "wallet" };
  // Daily Milk is billed for milk actually received (DailyMilkPayment uses received amounts),
  // so nothing is due before the first delivery.
  return { label: "Pay after delivery", tone: "slate", icon: "wallet" };
};

const TONES = {
  green: { text: "text-emerald-300", bg: "bg-emerald-500/15", icon: "#6ee7b7" },
  amber: { text: "text-amber-300", bg: "bg-amber-400/15", icon: "#fcd34d" },
  red: { text: "text-rose-300", bg: "bg-rose-500/15", icon: "#fda4af" },
  slate: { text: "text-slate-300", bg: "bg-slate-800", icon: "#94a3b8" },
};

function Chip({ label, tone = "slate", icon }) {
  const t = TONES[tone] || TONES.slate;
  return (
    <View className={`flex-row items-center self-start rounded-full px-3 py-1.5 ${t.bg}`}>
      {icon ? <Ionicons name={icon} size={14} color={t.icon} /> : null}
      <Text className={`text-xs font-bold ${t.text} ${icon ? "ml-1.5" : ""}`}>{label}</Text>
    </View>
  );
}

function Row({ icon, label, value }) {
  return (
    <View className="flex-row items-start py-2.5 border-b border-slate-800">
      <Ionicons name={icon} size={18} color="#67e8f9" style={{ marginTop: 1 }} />
      <Text className="text-slate-400 text-sm ml-3 w-28">{label}</Text>
      <Text className="text-white text-sm font-semibold flex-1 text-right">{value}</Text>
    </View>
  );
}

function Step({ done, current, title, subtitle, last }) {
  const color = done ? "#34d399" : current ? "#fcd34d" : "#475569";
  return (
    <View className="flex-row">
      <View className="items-center mr-3">
        <Ionicons
          name={done ? "checkmark-circle" : current ? "ellipse" : "ellipse-outline"}
          size={20}
          color={color}
        />
        {!last ? <View style={{ width: 2, flex: 1, backgroundColor: "#334155", marginVertical: 2 }} /> : null}
      </View>
      <View className="flex-1 pb-4">
        <Text className={`text-sm font-bold ${done || current ? "text-white" : "text-slate-500"}`}>{title}</Text>
        {subtitle ? <Text className="text-slate-400 text-xs mt-0.5">{subtitle}</Text> : null}
      </View>
    </View>
  );
}

export default function UpcomingBookingCard({ booking }) {
  if (!booking) return null;


  const today = normalizeDate(new Date());
  const start = normalizeDate(booking.bookingstartdate);
  const end = normalizeDate(booking.bookingenddate);
  const placedOn = normalizeDate(booking.rcm);

  const daysUntil = today && start ? Math.round((start.getTime() - today.getTime()) / DAY_MS) : null;
  const totalDays = start && end ? Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1 : null;

  const approval = getApproval(booking.status);
  const payment = getPayment(booking);
  const slot = getSlot(booking.deliverytype);
  const perDay = toNumber(booking.price) * toNumber(booking.quantity);
  const isApproved = Number(booking.status) === 1;
  const isRejected = Number(booking.status) === 2;
  const isPaid = payment.label === "Paid";

  const countdown =
    daysUntil === null
      ? ""
      : daysUntil <= 0
        ? "Starts today"
        : daysUntil === 1
          ? "Starts tomorrow"
          : `Starts in ${daysUntil} days`;

  return (
    <View className="rounded-3xl border border-cyan-500/30 bg-slate-900 p-5 mb-5">
      {/* First delivery highlight */}
      <Text className="text-cyan-300 text-xs font-black uppercase tracking-widest">Your first delivery</Text>
      <Text className="text-white text-2xl font-black mt-2">{formatDay(start)}</Text>
      <Text className="text-slate-300 text-sm mt-1">
        {slot.label}
        {slot.window ? ` · ${slot.window}` : ""}
      </Text>
      {countdown ? (
        <View className="mt-3">
          <Chip label={countdown} tone="slate" icon="calendar" />
        </View>
      ) : null}

      {/* Status */}
      <View className="flex-row flex-wrap mt-4" style={{ gap: 8 }}>
        <Chip label={approval.label} tone={approval.tone} icon={approval.icon} />
        <Chip label={payment.label} tone={payment.tone} icon={payment.icon} />
      </View>

      {isRejected ? (
        <Text className="text-rose-200 text-xs mt-3 leading-5">
          This booking was rejected by the admin, so it will not be delivered. Please contact support or raise a ticket.
        </Text>
      ) : null}

      {/* Plan details */}
      <View className="mt-4">
        <Row icon="water-outline" label="Product" value={booking.productname || "Daily Milk"} />
        <Row
          icon="layers-outline"
          label="Quantity"
          value={`${formatQty(booking.quantity)} × ${formatMoney(booking.price)} per day`}
        />
        <Row
          icon="calendar-outline"
          label="Period"
          value={`${formatDay(start)} → ${formatDay(end)}${totalDays ? ` (${totalDays} days)` : ""}`}
        />
        <Row icon="cash-outline" label="Per day" value={formatMoney(perDay)} />
        <Row icon="wallet-outline" label="Total" value={formatMoney(booking.totalamount)} />
      </View>

      {/* What happens next */}
      {!isRejected ? (
        <View className="mt-5">
          <Text className="text-white text-base font-black mb-3">What happens next</Text>
          <Step done title="Booking placed" subtitle={placedOn ? formatDay(placedOn) : null} />
          <Step
            done={isApproved}
            current={!isApproved}
            title={isApproved ? "Approved by admin" : "Admin approval"}
            subtitle={isApproved ? null : "We will confirm your booking and assign a delivery partner."}
          />
          <Step
            current={isApproved}
            title="First milk delivery"
            subtitle={`${formatDay(start)} · ${slot.label}${slot.window ? `, ${slot.window}` : ""}`}
          />
          <Step
            last
            done={isPaid}
            title={isPaid ? "Payment received" : "Pay for what you receive"}
            subtitle={
              isPaid
                ? null
                : "Once deliveries start, this page shows your daily milk and the Pay option for the milk you have received."
            }
          />
        </View>
      ) : null}

      {/* Change rule */}
      {slot.cutoff ? (
        <View className="mt-1 rounded-2xl bg-slate-800 p-3 flex-row">
          <Ionicons name="information-circle-outline" size={18} color="#94a3b8" />
          <Text className="text-slate-300 text-xs ml-2 flex-1 leading-5">
            From your start date you can skip a day or add extra milk on this page. For {slot.label === "Evening" ? "an evening" : "a morning"} delivery, make the change before {slot.cutoff}.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
