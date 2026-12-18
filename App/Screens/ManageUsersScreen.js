import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import { Image } from "expo-image";
import * as DocumentPicker from "expo-document-picker";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import QRCodeGenerator from "qrcode";
import Icon from "react-native-vector-icons/MaterialIcons";
import { Config } from "../../config";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";
import { API, getUserFacingErrorMessage } from "../../App_Utils/Services/APIService";
import Storage from "../../App_Utils/Services/StorageService";
import { DEAR_BASKET_QR_TEMPLATE_DATA_URI } from "../../App_Utils/Assets/dearBasketQrTemplate";
import { DEAR_BASKET_QR_LOGO_DATA_URI } from "../../App_Utils/Assets/dearBasketQrLogo";

const Tab = createMaterialTopTabNavigator();
const ROLES = ["ADMIN", "PARTNER", "KITCHENPARTNER", "USER"];
const PASSWORD_MIN_LENGTH = 6;
const ROLE_LABELS = {
  ADMIN: "Admin",
  PARTNER: "Delivery Partner",
  KITCHENPARTNER: "Kitchen Partner",
  USER: "User",
};

const emptyForm = {
  transid: "",
  name: "",
  mobile: "",
  username: "",
  originalMobile: "",
  originalUsername: "",
  dob: "",
  address: "",
  profile: "",
  usertype: "USER",
  status: 1,
  password: "",
  confirmPassword: "",
};

const normalize = (value) => value === null || value === undefined ? "" : String(value);
const escapeHtml = (value) =>
  normalize(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
const isDeletedAccount = (user) => Number(user?.isdeleted || 0) === 1;
const assertAccountResponse = (response, fallbackMessage) => {
  const status = response?.Status ?? response?.status;
  const responseCode = response?.ResponseCode ?? response?.responseCode;
  const failed =
    status === 0 ||
    status === false ||
    (responseCode && String(responseCode) !== "200" && String(responseCode).toLowerCase() !== "success");

  if (failed) {
    throw new Error(response?.Message || response?.message || response?.error || fallbackMessage);
  }
  return response;
};
const formatDate = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN");
};
const isValidDob = (value) => {
  if (!value.trim()) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) && date <= today;
};

const profileUri = (value) => {
  const profile = String(value || "").trim();
  if (!profile || profile === "No File Uploaded") return null;
  if (/^https?:\/\//i.test(profile)) return profile;
  if (profile.startsWith("~/")) return `${Config.BASE_URL}${profile.slice(1)}`;
  if (profile.startsWith("/")) return `${Config.BASE_URL}${profile}`;
  return profile;
};

const RoleSelector = ({ value, onChange, disabled = false }) => (
  <View className="flex-row bg-gray-100 border border-gray-200 rounded-xl p-1">
    {ROLES.map((role) => {
      const active = value === role;
      return (
        <TouchableOpacity
          key={role}
          disabled={disabled}
          onPress={() => onChange(role)}
          className={`flex-1 min-h-10 rounded-lg items-center justify-center ${active ? "bg-blue-600" : "bg-transparent"}`}
        >
          <Text
            className={`text-xs font-bold text-center ${active ? "text-white" : "text-gray-600"}`}
            numberOfLines={2}
          >
            {ROLE_LABELS[role] || role}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const FormField = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength,
  multiline,
  secureTextEntry,
  editable = true,
  helperText,
}) => (
  <View className="mb-3">
    <Text className="text-xs font-bold text-gray-700 mb-1.5">{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      placeholderTextColor="#9CA3AF"
      keyboardType={keyboardType || "default"}
      maxLength={maxLength}
      multiline={multiline}
      numberOfLines={multiline ? 3 : 1}
      textAlignVertical={multiline ? "top" : "center"}
      secureTextEntry={secureTextEntry}
      editable={editable}
      selectTextOnFocus={editable}
      className={`border rounded-xl px-3 text-sm ${editable ? "border-gray-300 bg-gray-50 text-gray-900" : "border-gray-200 bg-gray-100 text-gray-500"} ${multiline ? "py-3 min-h-20" : "min-h-12"}`}
    />
    {helperText ? <Text className="text-[10px] text-gray-500 mt-1">{helperText}</Text> : null}
  </View>
);

const PasswordField = ({ label, value, onChangeText, placeholder }) => {
  const [visible, setVisible] = useState(false);

  return (
    <View className="mb-3">
      <Text className="text-xs font-bold text-gray-700 mb-1.5">{label}</Text>
      <View className="border border-gray-300 bg-gray-50 rounded-xl px-3 min-h-12 flex-row items-center">
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder || "Enter password"}
          placeholderTextColor="#9CA3AF"
           secureTextEntry={!visible}
           autoComplete="new-password"
           textContentType="newPassword"
           autoCapitalize="none"
           autoCorrect={false}
           importantForAutofill="no"
           className="flex-1 text-sm text-gray-900"
        />
        <TouchableOpacity onPress={() => setVisible((current) => !current)} className="pl-3 py-2">
          <Icon name={visible ? "visibility-off" : "visibility"} size={19} color="#6B7280" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const UserCard = ({
  user,
  currentAdminId,
  onEdit,
  onToggleStatus,
  onDelete,
  qrSelectable = false,
  qrSelected = false,
  onToggleQrSelect,
  onPrintQr,
  qrExporting = false,
}) => {
  const image = profileUri(user?.profile);
  const active = Number(user?.status) === 1;
  const isCurrentAdmin = String(user?.transid) === String(currentAdminId);

  return (
    <View className="bg-white border border-gray-200 rounded-xl p-4 mb-3">
      <View className="flex-row items-start">
        {image ? (
          <Image source={{ uri: image }} cachePolicy="memory-disk" contentFit="cover" style={{ width: 56, height: 56, borderRadius: 28 }} />
        ) : (
          <View className="w-14 h-14 rounded-full bg-gray-100 border border-gray-200 items-center justify-center">
            <Icon name="person" size={26} color="#6B7280" />
          </View>
        )}

        <View className="flex-1 ml-3">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-2">
              <Text className="text-base font-bold text-gray-900">{user?.name || "Unnamed User"}</Text>
              <Text className="text-[11px] text-gray-500 mt-0.5" numberOfLines={1}>{user?.transid || "N/A"}</Text>
            </View>
            <View className="items-end">
              <View className={`px-2 py-1 rounded-full border ${active ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                <Text className={`text-[10px] font-bold ${active ? "text-green-700" : "text-red-700"}`}>{active ? "Active" : "Inactive"}</Text>
              </View>
              {qrSelectable ? (
                <TouchableOpacity
                  disabled={qrExporting}
                  onPress={() => onToggleQrSelect?.(user)}
                  className={`mt-2 w-8 h-8 rounded-lg border items-center justify-center ${qrSelected ? "bg-indigo-600 border-indigo-600" : "bg-white border-gray-300"}`}
                >
                  <Icon name={qrSelected ? "check" : "qr-code-2"} size={18} color={qrSelected ? "#FFFFFF" : "#4B5563"} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <View className="mt-2">
             <Text className="text-xs text-gray-700">Mobile: {user?.mobile || "N/A"}</Text>
             <Text className="text-xs text-gray-600 mt-1">Username: {user?.username || user?.mobile || "N/A"}</Text>
             <Text className="text-xs text-gray-500 mt-1">Password: Not displayed</Text>
             <Text className="text-xs text-gray-600 mt-1">DOB: {formatDate(user?.dob)}</Text>
            <Text className="text-xs text-gray-600 mt-1" numberOfLines={2}>Address: {user?.address || "Not provided"}</Text>
          </View>
        </View>
      </View>

      <View className="flex-row mt-4">
        <TouchableOpacity onPress={() => onEdit(user)} className="flex-1 min-h-10 rounded-lg bg-blue-50 border border-blue-200 flex-row items-center justify-center mr-1">
          <Icon name="edit" size={16} color="#2563EB" />
          <Text className="text-xs font-bold text-blue-700 ml-1">Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={isCurrentAdmin}
          onPress={() => onToggleStatus(user)}
          className={`flex-1 min-h-10 rounded-lg border flex-row items-center justify-center mx-1 ${isCurrentAdmin ? "bg-gray-100 border-gray-200" : active ? "bg-amber-50 border-amber-200" : "bg-green-50 border-green-200"}`}
        >
          <Icon name={active ? "lock" : "lock-open"} size={16} color={isCurrentAdmin ? "#9CA3AF" : active ? "#B45309" : "#15803D"} />
          <Text className={`text-xs font-bold ml-1 ${isCurrentAdmin ? "text-gray-400" : active ? "text-amber-700" : "text-green-700"}`}>{active ? "Disable" : "Enable"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={isCurrentAdmin}
          onPress={() => onDelete(user)}
          className={`flex-1 min-h-10 rounded-lg border flex-row items-center justify-center ml-1 ${isCurrentAdmin ? "bg-gray-100 border-gray-200" : "bg-red-50 border-red-200"}`}
        >
          <Icon name="delete-outline" size={17} color={isCurrentAdmin ? "#9CA3AF" : "#DC2626"} />
          <Text className={`text-xs font-bold ml-1 ${isCurrentAdmin ? "text-gray-400" : "text-red-700"}`}>Delete</Text>
        </TouchableOpacity>
      </View>
      {qrSelectable ? (
        <TouchableOpacity
          disabled={qrExporting}
          onPress={() => onPrintQr?.([user])}
          className={`mt-2 min-h-10 rounded-lg border flex-row items-center justify-center ${qrExporting ? "bg-gray-100 border-gray-200" : "bg-indigo-50 border-indigo-200"}`}
        >
          <Icon name="print" size={17} color={qrExporting ? "#9CA3AF" : "#4F46E5"} />
          <Text className={`text-xs font-bold ml-1 ${qrExporting ? "text-gray-400" : "text-indigo-700"}`}>Print QR</Text>
        </TouchableOpacity>
      ) : null}
      {isCurrentAdmin ? <Text className="text-[10px] text-gray-400 mt-2 text-center">Your currently logged-in admin account is protected.</Text> : null}
    </View>
  );
};

const UserList = ({
  users,
  role,
  refreshing,
  onRefresh,
  currentAdminId,
  onEdit,
  onToggleStatus,
  onDelete,
  selectedQrUserIds = [],
  onToggleQrSelect,
  onSelectAllQrUsers,
  onClearQrSelection,
  onPrintQr,
  qrExporting,
}) => {
  const filtered = users.filter((user) => !isDeletedAccount(user) && String(user?.usertype || "").toUpperCase() === role);
  const isUserRole = role === "USER";
  const selectedCount = isUserRole
    ? filtered.filter((user) => selectedQrUserIds.includes(String(user?.transid))).length
    : 0;

  return (
    <ScrollView
      className="flex-1 bg-gray-100 px-3 pt-3"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#2563EB"]} />}
      contentContainerStyle={{ paddingBottom: 28 }}
    >
      {isUserRole ? (
        <View className="bg-white border border-indigo-100 rounded-xl p-3 mb-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <Text className="text-sm font-bold text-gray-900">Customer QR Print</Text>
              <Text className="text-xs text-gray-500 mt-0.5">
                {selectedCount} selected. One A4 page will be created for each customer.
              </Text>
            </View>
            <TouchableOpacity
              disabled={!selectedCount || qrExporting}
              onPress={() => onPrintQr(filtered.filter((user) => selectedQrUserIds.includes(String(user?.transid))))}
              className={`min-h-10 px-3 rounded-lg flex-row items-center justify-center ${selectedCount && !qrExporting ? "bg-indigo-600" : "bg-gray-300"}`}
            >
              {qrExporting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="print" size={17} color="#FFFFFF" />}
              <Text className="text-xs font-bold text-white ml-1">{qrExporting ? "Preparing" : "Print"}</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row mt-3">
            <TouchableOpacity
              disabled={!filtered.length || qrExporting}
              onPress={() => onSelectAllQrUsers(filtered)}
              className="flex-1 min-h-9 rounded-lg bg-indigo-50 border border-indigo-200 flex-row items-center justify-center mr-1"
            >
              <Icon name="select-all" size={16} color="#4F46E5" />
              <Text className="text-xs font-bold text-indigo-700 ml-1">Select All</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!selectedCount || qrExporting}
              onPress={onClearQrSelection}
              className="flex-1 min-h-9 rounded-lg bg-gray-50 border border-gray-200 flex-row items-center justify-center ml-1"
            >
              <Icon name="clear" size={16} color="#4B5563" />
              <Text className="text-xs font-bold text-gray-700 ml-1">Clear</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {filtered.length ? filtered.map((user) => (
        <UserCard
          key={user?.transid}
          user={user}
          currentAdminId={currentAdminId}
          onEdit={onEdit}
          onToggleStatus={onToggleStatus}
          onDelete={onDelete}
          qrSelectable={isUserRole}
          qrSelected={selectedQrUserIds.includes(String(user?.transid))}
          onToggleQrSelect={onToggleQrSelect}
          onPrintQr={onPrintQr}
          qrExporting={qrExporting}
        />
      )) : (
        <View className="items-center py-20">
          <Icon name="person-off" size={44} color="#9CA3AF" />
          <Text className="text-gray-700 font-bold mt-4">No {(ROLE_LABELS[role] || role).toLowerCase()} accounts found</Text>
        </View>
      )}
    </ScrollView>
  );
};

export default function ManageUsersScreen() {
  const { setLoading } = useLoading();
  const [users, setUsers] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [currentAdminId, setCurrentAdminId] = useState("");
  const [editorVisible, setEditorVisible] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [selectedQrUserIds, setSelectedQrUserIds] = useState([]);
  const [qrExporting, setQrExporting] = useState(false);

  const fetchUsers = async ({ pullToRefresh = false } = {}) => {
    try {
      if (pullToRefresh) setRefreshing(true);
      else setLoading(true, "Fetching users...");
      let response = null;
      try {
        response = await API.GET("User/admin/accounts");
      } catch (error) {
        console.warn("Admin accounts endpoint unavailable, falling back to User:", error?.message || error);
        response = await API.GET("User");
      }
      const nextUsers = Array.isArray(response?.Response) ? response.Response : [];
      // Do not retain credentials even if an older/deployed endpoint still sends them.
      setUsers(nextUsers
        .map(({ password, passwordhash, password_hash, ...user }) => user)
        .filter((user) => !isDeletedAccount(user)));
    } catch (error) {
      console.error("Fetch users failed:", error);
      Alert.alert("Error", getUserFacingErrorMessage(error, "Failed to fetch users"));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    Storage.getData("DATA").then((data) => setCurrentAdminId(data?.transid || ""));
    fetchUsers();
  }, []);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => [user?.name, user?.mobile, user?.username, user?.transid, user?.address]
      .some((value) => String(value || "").toLowerCase().includes(query)));
  }, [search, users]);

  const buildLegacyQrPdfHtml = async (selectedUsers) => {
    const preparedUsers = await Promise.all(
      selectedUsers.map(async (user) => {
        const qrValue = normalize(user?.transid);
        const qrSvg = await QRCodeGenerator.toString(qrValue || "N/A", {
          type: "svg",
          width: 620,
          margin: 1,
          errorCorrectionLevel: "M",
          color: {
            dark: "#111827",
            light: "#FFFFFF",
          },
        });

        return { user, qrSvg };
      })
    );

    const pages = preparedUsers.map(({ user, qrSvg }) => `
      <section class="page">
        <div class="pills top">
          <span class="pill green"></span>
          <span class="pill pink"></span>
          <span class="pill yellow"></span>
        </div>
        <img class="logo" src="${DEAR_BASKET_QR_LOGO_DATA_URI}" alt="Dear Basket" />
        <div class="brand">
          <span class="brand-green">Dear</span>
          <span class="brand-pink">Basket</span>
          <span class="brand-yellow">Family</span>
        </div>
        <div class="qr-wrap">
          <div class="qr-code">${qrSvg}</div>
        </div>
        <div class="details">
          <div class="name">${escapeHtml(user?.name || "Unnamed User")}</div>
          <div class="row"><span>Customer ID</span><strong class="pink">${escapeHtml(user?.transid || "N/A")}</strong></div>
          <div class="row"><span>Phone Number</span><strong class="yellow">${escapeHtml(user?.mobile || "N/A")}</strong></div>
        </div>
        <div class="pills bottom">
          <span class="pill green"></span>
          <span class="pill pink"></span>
          <span class="pill yellow"></span>
        </div>
        <div class="footer">Scan this QR code to identify the customer.</div>
      </section>
    `).join("");

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            @page { size: A4; margin: 0; }
            * { box-sizing: border-box; }
            html, body {
              margin: 0;
              padding: 0;
              background: #FFFDF8;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            body {
              font-family: Arial, Helvetica, sans-serif;
              color: #111827;
            }
            .page {
              width: 210mm;
              height: 297mm;
              padding: 14mm 16mm;
              background: #FFFDF8;
              display: flex;
              flex-direction: column;
              align-items: center;
              page-break-after: always;
              overflow: hidden;
            }
            .page:last-child { page-break-after: auto; }
            .pills {
              display: flex;
              justify-content: center;
              gap: 5mm;
              width: 100%;
              flex: 0 0 auto;
            }
            .pills.top { margin-bottom: 7mm; }
            .pills.bottom { margin-top: 7mm; }
            .pill {
              width: 38mm;
              height: 6mm;
              border-radius: 3mm;
              display: block;
            }
            .pill.green { background: #21A346; }
            .pill.pink { background: #E81D62; }
            .pill.yellow { background: #F4C300; }
            .logo {
              width: 38mm;
              height: 38mm;
              display: block;
              flex: 0 0 auto;
            }
            .brand {
              margin-top: 3mm;
              font-size: 30pt;
              line-height: 1.05;
              font-weight: 800;
              letter-spacing: 0.3mm;
              text-align: center;
              white-space: nowrap;
              flex: 0 0 auto;
            }
            .brand-green { color: #21A346; }
            .brand-pink { color: #E81D62; }
            .brand-yellow { color: #F4C300; }
            .qr-wrap {
              width: 124mm;
              height: 120mm;
              margin-top: 4mm;
              border: 0.8mm solid #21A346;
              border-radius: 7mm;
              background: #FFFFFF;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 7mm;
              flex: 0 0 auto;
            }
            .qr-code {
              width: 106mm;
              height: 106mm;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .qr-code svg {
              width: 106mm;
              height: 106mm;
              display: block;
            }
            .details {
              width: 170mm;
              margin-top: 8mm;
              background: #F8F9FB;
              border: 0.3mm solid #E5E7EB;
              border-radius: 4mm;
              padding: 4mm 0 2mm;
              flex: 0 0 auto;
            }
            .name {
              text-align: center;
              color: #21A346;
              font-size: 18pt;
              font-weight: 800;
              line-height: 1.2;
              padding: 0 6mm 4mm;
              overflow-wrap: anywhere;
            }
            .row {
              display: flex;
              justify-content: space-between;
              gap: 6mm;
              padding: 2.2mm 8mm;
              font-size: 11pt;
              line-height: 1.3;
            }
            .row span {
              color: #111827;
              font-weight: 600;
            }
            .row strong {
              text-align: right;
              font-weight: 700;
              overflow-wrap: anywhere;
            }
            .row strong.pink { color: #E81D62; }
            .row strong.yellow { color: #F4C300; }
            .footer {
              margin-top: 3mm;
              text-align: center;
              color: #E81D62;
              font-size: 8pt;
              line-height: 1.2;
              flex: 0 0 auto;
            }
          </style>
        </head>
        <body>${pages}</body>
      </html>
    `;
  };

  const buildQrPdfHtml = async (selectedUsers) => {
    const preparedUsers = await Promise.all(
      selectedUsers.map(async (user) => {
        const qrValue = normalize(user?.transid);
        const qrSvg = await QRCodeGenerator.toString(qrValue || "N/A", {
          type: "svg",
          width: 700,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#111827", light: "#FFFFFF" },
        });
        return { user, qrSvg };
      })
    );

    const pages = preparedUsers.map(({ user, qrSvg }) => `
      <section class="page">
        <div class="qr-box"><div class="qr-code">${qrSvg}</div></div>
        <div class="customer-details">
          <div class="detail-row"><span>Name:</span><strong>${escapeHtml(user?.name || "Unnamed User")}</strong></div>
          <div class="detail-row"><span>Customer ID:</span><strong>${escapeHtml(user?.transid || "N/A")}</strong></div>
          <div class="detail-row"><span>Phone:</span><strong>${escapeHtml(user?.mobile || "N/A")}</strong></div>
        </div>
      </section>
    `).join("");

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            @page { size: A4; margin: 0; }
            * { box-sizing: border-box; }
            html, body {
              margin: 0;
              padding: 0;
              background: #ffffff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            body { font-family: Arial, Helvetica, sans-serif; }
            .page {
              position: relative;
              width: 210mm;
              height: 297mm;
              overflow: hidden;
              page-break-after: always;
              background: #ffffff url('${DEAR_BASKET_QR_TEMPLATE_DATA_URI}') no-repeat 0 0;
              background-size: 100% 100%;
            }
            .page:last-child { page-break-after: auto; }
            .qr-box {
              position: absolute;
              left: 30.48%;
              top: 31.56%;
              width: 39.15%;
              height: 22.42%;
              display: flex;
              align-items: center;
              justify-content: center;
              background: #ffffff;
              border: 0.8mm solid #16833a;
              border-radius: 7mm;
            }
            .qr-code {
              width: 82%;
              height: 92%;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .qr-code svg {
              width: 100%;
              height: 100%;
              display: block;
            }
            .customer-details {
              position: absolute;
              left: 4.69%;
              top: 81.88%;
              width: 90.62%;
              height: 14.53%;
              padding: 1.2% 3.4%;
              display: flex;
              flex-direction: column;
              justify-content: space-around;
              background: #ffffff;
              border: 0.8mm solid #16833a;
              border-radius: 6mm;
            }
            .detail-row {
              min-height: 30%;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8mm;
              border-bottom: 0.35mm solid #16833a;
              color: #071c85;
              font-size: 13pt;
              font-weight: 700;
              line-height: 1.15;
            }
            .detail-row:last-child { border-bottom: 0; }
            .detail-row span { flex: 0 0 32%; }
            .detail-row strong {
              flex: 1;
              text-align: right;
              overflow-wrap: anywhere;
            }
          </style>
        </head>
        <body>${pages}</body>
      </html>
    `;
  };

  const printQrForUsers = async (selectedUsers) => {
    const printableUsers = (selectedUsers || []).filter((user) => user?.transid);
    if (!printableUsers.length) {
      Alert.alert("Select Users", "Select at least one user to print QR.");
      return;
    }

    try {
      setQrExporting(true);
      setLoading(true, "Preparing customer QR PDF...");
      const html = await buildQrPdfHtml(printableUsers);
      const { uri } = await Print.printToFileAsync({ html, base64: false });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "Print Customer QR PDF",
          UTI: "com.adobe.pdf",
        });
      } else {
        Alert.alert("PDF Ready", uri);
      }
    } catch (error) {
      console.error("QR PDF export failed:", error);
      Alert.alert("Export Failed", getUserFacingErrorMessage(error, "Unable to create QR PDF"));
    } finally {
      setQrExporting(false);
      setLoading(false);
    }
  };

  const toggleQrSelect = (user) => {
    const userId = String(user?.transid || "");
    if (!userId) return;
    setSelectedQrUserIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  };

  const selectAllQrUsers = (nextUsers) => {
    setSelectedQrUserIds((nextUsers || []).map((user) => String(user?.transid || "")).filter(Boolean));
  };

  const openCreate = () => {
    setEditing(false);
    setForm(emptyForm);
    setEditorVisible(true);
  };

  const openEdit = (user) => {
    setEditing(true);
    setForm({
      transid: normalize(user?.transid),
      name: normalize(user?.name),
      mobile: normalize(user?.mobile),
      username: normalize(user?.username || user?.mobile),
      originalMobile: normalize(user?.mobile),
      originalUsername: normalize(user?.username || user?.mobile),
      dob: normalize(user?.dob).split("T")[0],
      address: normalize(user?.address),
      profile: normalize(user?.profile),
      usertype: String(user?.usertype || "USER").toUpperCase(),
      status: Number(user?.status) === 1 ? 1 : 0,
      // Never populate an editable password from account data. Apart from
      // being safer, this prevents the OS/password manager from treating an
      // edit form as a request to change a saved credential.
      password: "",
      confirmPassword: "",
    });
    setEditorVisible(true);
  };

  const pickProfileImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      setLoading(true, "Uploading profile image...");
      const uploadResult = await API.UPLOAD("FileUpload", {
        uri: asset.uri,
        name: asset.name || "profile-image.jpg",
        type: asset.mimeType || "image/jpeg",
      }, { path: "User Profile" });
      const profilePath = uploadResult?.virtualPath;
      if (!profilePath) throw new Error("The image upload did not return a saved path.");
      setField("profile", profilePath);
    } catch (error) {
      console.error("Profile image upload failed:", error);
      Alert.alert("Upload Failed", getUserFacingErrorMessage(error, "Unable to upload profile image."));
    } finally {
      setLoading(false);
    }
  };

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const handleMobileChange = (value) => {
    const mobile = value.replace(/\D/g, "").slice(0, 10);
    setForm((current) => ({
      ...current,
      mobile,
      // The Admin signup flow uses the mobile number as the login username.
      // Keep the two values synchronized instead of allowing keyboard
      // autofill or a second editable field to change the submitted identity.
      ...(editing ? {} : { username: mobile }),
    }));
  };
  const validate = () => {
    if (!form.name.trim()) return "Name is required.";
    if (!editing && !/^\d{10}$/.test(form.mobile.trim())) return "Mobile must contain 10 digits.";
    if (!editing && !form.username.trim()) return "Username is required.";
    if (!isValidDob(form.dob)) return "DOB must be a real date in YYYY-MM-DD format and cannot be in the future.";
    const password = form.password;
    const confirmPassword = form.confirmPassword;
    if (!editing && !password.trim()) return "Password is required when creating an account.";
    if (password && password.trim().length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
    if (password && !confirmPassword.trim()) return "Please confirm your password.";
    if (password && password !== confirmPassword) return "Passwords do not match.";
    return null;
  };

  const saveUser = async () => {
    const validationError = validate();
    if (validationError) return Alert.alert("Check Details", validationError);

    const actor = await Storage.getData("DATA");
    try {
      setSaving(true);
      const common = {
        fullname: form.name.trim(),
        name: form.name.trim(),
        mobile: editing ? form.originalMobile.trim() : form.mobile.trim(),
        username: editing ? form.originalUsername.trim() : form.username.trim(),
        dob: form.dob.trim() || null,
        address: form.address.trim(),
        profile: form.profile.trim() || "No File Uploaded",
        usertype: editing && String(form.transid) === String(currentAdminId) ? "ADMIN" : form.usertype,
        status: editing && String(form.transid) === String(currentAdminId) ? 1 : Number(form.status),
      };

      if (editing) {
        const payload = {
          ...common,
          transid: form.transid,
          luu: actor?.transid || actor?.name || "ADMIN",
          ...(form.password ? { password: form.password } : {}),
        };
        const response = await API.PUT("User/admin/accounts", payload);
        assertAccountResponse(response, "Unable to update this account.");
      } else {
        const response = await API.POST("UserSignUp", {
          ...common,
           password: form.password,
          rcu: actor?.transid || actor?.name || "ADMIN",
        });
        assertAccountResponse(response, "Unable to create this account.");
      }

      setEditorVisible(false);
      await fetchUsers();
      Alert.alert("Success", editing ? "Account updated successfully." : "Account created successfully.");
    } catch (error) {
      console.error("Save user failed:", error);
      Alert.alert("Save Failed", getUserFacingErrorMessage(error, "Unable to save this account"));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = (user) => {
    const nextStatus = Number(user?.status) === 1 ? 0 : 1;
    Alert.alert(
      nextStatus ? "Enable Account" : "Disable Account",
      `${nextStatus ? "Enable" : "Disable"} ${user?.name || "this account"}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setLoading(true, "Updating account status...");
              const payload = {
                transid: user.transid,
                fullname: user.name,
                mobile: user.mobile,
                username: user.username || user.mobile,
                dob: user.dob,
                address: user.address,
                profile: user.profile,
                usertype: user.usertype,
                status: nextStatus,
                luu: currentAdminId || "ADMIN",
              };
              const response = await API.PUT("User/admin/accounts", payload);
              assertAccountResponse(response, "Unable to update account status.");
              await fetchUsers();
            } catch (error) {
              Alert.alert("Update Failed", getUserFacingErrorMessage(error, "Unable to update account status"));
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const deleteUser = (user) => {
    Alert.alert(
      "Delete Account",
      `Permanently delete ${user?.name || "this account"}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true, "Deleting account...");
              const response = await API.DELETE("User/admin/accounts", { transid: user.transid, luu: currentAdminId || "ADMIN" });
              assertAccountResponse(response, "Unable to delete this account.");
              await fetchUsers();
              Alert.alert("Deleted", "Account deleted successfully.");
            } catch (error) {
              Alert.alert("Delete Failed", getUserFacingErrorMessage(error, "This account may have linked records and could not be deleted"));
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const renderRoleList = (role) => () => (
    <UserList
      users={visibleUsers}
      role={role}
      refreshing={refreshing}
      onRefresh={() => fetchUsers({ pullToRefresh: true })}
      currentAdminId={currentAdminId}
      onEdit={openEdit}
      onToggleStatus={toggleStatus}
      onDelete={deleteUser}
      selectedQrUserIds={selectedQrUserIds}
      onToggleQrSelect={toggleQrSelect}
      onSelectAllQrUsers={selectAllQrUsers}
      onClearQrSelection={() => setSelectedQrUserIds([])}
      onPrintQr={printQrForUsers}
      qrExporting={qrExporting}
    />
  );

  return (
    <View className="flex-1 bg-white">
      <View className="px-4 pt-4 pb-3 border-b border-gray-200 bg-white">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-xl font-bold text-gray-900">Manage Accounts</Text>
            <Text className="text-xs text-gray-500 mt-0.5">{visibleUsers.length} of {users.length} accounts</Text>
          </View>
          <TouchableOpacity onPress={openCreate} className="min-h-10 px-3 rounded-lg bg-blue-600 flex-row items-center justify-center">
            <Icon name="person-add" size={18} color="#FFFFFF" />
            <Text className="text-white text-xs font-bold ml-1.5">Add Account</Text>
          </TouchableOpacity>
        </View>
        <View className="mt-3 min-h-11 rounded-xl bg-gray-100 border border-gray-200 px-3 flex-row items-center">
          <Icon name="search" size={19} color="#6B7280" />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search name, mobile, username or ID" placeholderTextColor="#9CA3AF" className="flex-1 ml-2 text-sm text-gray-900" />
          {search ? <TouchableOpacity onPress={() => setSearch("")}><Icon name="close" size={18} color="#6B7280" /></TouchableOpacity> : null}
        </View>
      </View>

      <Tab.Navigator screenOptions={{ tabBarActiveTintColor: "#2563EB", tabBarInactiveTintColor: "#6B7280", tabBarIndicatorStyle: { backgroundColor: "#2563EB", height: 3 }, tabBarLabelStyle: { fontSize: 11, fontWeight: "700" }, tabBarScrollEnabled: true, tabBarItemStyle: { width: 118 } }}>
        <Tab.Screen name="Admins" component={renderRoleList("ADMIN")} />
        <Tab.Screen name="Partners" component={renderRoleList("PARTNER")} />
        <Tab.Screen name="Kitchens" component={renderRoleList("KITCHENPARTNER")} />
        <Tab.Screen name="Users" component={renderRoleList("USER")} />
      </Tab.Navigator>

      <Modal visible={editorVisible} animationType="slide" onRequestClose={() => !saving && setEditorVisible(false)}>
        <View className="flex-1 bg-gray-100">
          <View className="bg-white border-b border-gray-200 px-4 pt-4 pb-3 flex-row items-center">
            <TouchableOpacity disabled={saving} onPress={() => setEditorVisible(false)} className="w-10 h-10 rounded-lg bg-gray-100 items-center justify-center mr-3">
              <Icon name="arrow-back" size={21} color="#111827" />
            </TouchableOpacity>
            <View className="flex-1">
              <Text className="text-lg font-bold text-gray-900">{editing ? "Edit Account" : "Create Account"}</Text>
              <Text className="text-xs text-gray-500">Manage identity, role and account status</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <View className="bg-white border border-gray-200 rounded-xl p-4">
              {editing ? <View className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-3"><Text className="text-[10px] text-gray-500">ACCOUNT ID</Text><Text className="text-xs font-bold text-gray-900 mt-1">{form.transid}</Text></View> : null}
              <FormField label="Full Name" value={form.name} onChangeText={(value) => setField("name", value)} />
              <FormField
                label="Mobile"
                value={form.mobile}
                onChangeText={handleMobileChange}
                keyboardType="phone-pad"
                maxLength={10}
                editable={!editing}
                helperText={editing ? "Mobile number cannot be changed after account creation." : null}
              />
              <FormField
                label="Username"
                value={form.username}
                onChangeText={(value) => setField("username", value)}
                editable={false}
                helperText="Username is the mobile number and is set automatically."
              />
              <FormField label="Date of Birth" value={form.dob} onChangeText={(value) => setField("dob", value)} placeholder="YYYY-MM-DD" />
              <FormField label="Address" value={form.address} onChangeText={(value) => setField("address", value)} multiline />
              <View className="mb-3">
                <Text className="text-xs font-bold text-gray-700 mb-1.5">Profile Image</Text>
                <View className="border border-gray-300 bg-gray-50 rounded-xl p-3">
                  <TouchableOpacity
                    onPress={pickProfileImage}
                    className="min-h-11 rounded-lg bg-blue-600 items-center justify-center"
                  >
                    <Text className="text-white text-sm font-bold">
                      {form.profile && form.profile !== "No File Uploaded" ? "Replace Profile Image" : "Choose Profile Image"}
                    </Text>
                  </TouchableOpacity>
                  <Text className="text-[10px] text-gray-500 mt-2" numberOfLines={2}>
                    {form.profile && form.profile !== "No File Uploaded" ? "Image uploaded and ready to save." : "Optional JPG or PNG image."}
                  </Text>
                </View>
              </View>
              <PasswordField
                label={editing ? "Password" : "Password"}
                value={form.password}
                onChangeText={(value) => setField("password", value)}
                 placeholder={editing ? "Leave blank to keep current password" : "Enter password"}
              />
              <PasswordField
                label="Confirm Password"
                value={form.confirmPassword}
                onChangeText={(value) => setField("confirmPassword", value)}
                placeholder="Re-enter password"
              />

              <Text className="text-xs font-bold text-gray-700 mb-1.5">Account Role</Text>
              <RoleSelector
                value={form.usertype}
                disabled={editing && String(form.transid) === String(currentAdminId)}
                onChange={(value) => setField("usertype", value)}
              />

              <View className="flex-row items-center justify-between mt-4 bg-gray-50 border border-gray-200 rounded-xl p-3">
                <View><Text className="text-sm font-bold text-gray-900">Account Status</Text><Text className="text-xs text-gray-500 mt-0.5">Allow this account to sign in</Text></View>
                <TouchableOpacity
                  disabled={editing && String(form.transid) === String(currentAdminId)}
                  onPress={() => setField("status", Number(form.status) === 1 ? 0 : 1)}
                  className={`w-14 h-8 rounded-full p-1 ${Number(form.status) === 1 ? "bg-green-500" : "bg-gray-300"}`}
                >
                  <View className={`w-6 h-6 rounded-full bg-white ${Number(form.status) === 1 ? "self-end" : "self-start"}`} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity disabled={saving} onPress={saveUser} className={`mt-5 min-h-12 rounded-xl flex-row items-center justify-center ${saving ? "bg-blue-300" : "bg-blue-600"}`}>
                {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="save" size={19} color="#FFFFFF" />}
                <Text className="text-white font-bold ml-2">{saving ? "Saving..." : editing ? "Update Account" : "Create Account"}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
