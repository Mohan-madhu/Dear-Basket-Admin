import { submitBooking } from '../../App_Utils/Utils/milkBookingRequest';
import React, { useState, useEffect, useRef } from "react";
import { getImageUrl } from "../../config";
import {
    View,
    Text,
    TouchableOpacity,
    Alert,
    ScrollView,
} from "react-native";
import { Image } from "expo-image";
// QA CHG-019: the year/month/day <Picker> dropdowns were replaced with the native
// calendar. The Android dialog picker crashed the app (native SIGABRT in
// RNCAndroidDialogPickerProps) when the pre-filled day was not in its item list.
import DateTimePicker from "@react-native-community/datetimepicker";
import Storage from "../../App_Utils/Services/StorageService";
import { API } from "../../App_Utils/Services/APIService";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";

import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";
import { CommonActions, useNavigation, useRoute } from "@react-navigation/native";

// ──────────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────────
const getDaysInMonth = (monthValue, yearValue) => {
    if (!monthValue || !yearValue) return [];
    const m = parseInt(monthValue, 10);
    const y = parseInt(yearValue, 10);
    if (isNaN(m) || isNaN(y)) return [];
    const date = new Date(y, m, 0);
    const numDays = date.getDate();
    return Array.from({ length: numDays }, (_, i) => i + 1);
};

const getProductMinimumQuantity = (product) => {
    const min = Number(product?.minimumquantity ?? product?.minimumqty ?? product?.minquantity);
    if (Number.isFinite(min) && min > 0) return min;
    const increment = Number(product?.increment);
    return Number.isFinite(increment) && increment > 0 ? increment : 0.5;
};

const getProductMinimumAmount = (product) =>
    getProductMinimumQuantity(product) * (Number(product?.price || 0) || 0);

const normalizeDailyMilkProduct = (product, index) => {
    if (!product || typeof product !== "object") return null;
    const transid = String(product.transid || product.productid || product.id || "").trim();
    if (!transid) return null;

    return {
        ...product,
        transid,
        name: String(product.name || product.productname || `Karava paal ${index + 1}`).trim(),
        price: Number(product.price || 0) || 0,
        increment: Number(product.increment || 0.5) || 0.5,
        minimumquantity: getProductMinimumQuantity(product),
        imageUrl: getImageUrl(product.image),
    };
};

const ProductImage = ({ uri, style, className }) => {
    if (!uri) {
        return (
            <View
                className={`items-center justify-center bg-gray-100 ${className || ""}`}
                style={style}
            >
                <Text className="text-gray-400 text-xs font-semibold">No Image</Text>
            </View>
        );
    }

    return (
        <Image
            source={{ uri }}
            className={className}
            style={style}
            contentFit="contain"
            cachePolicy="memory-disk"
        />
    );
};

const isValidDateValue = (value) => {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime());
};

// QA CHG-019: earliest allowed renewal start = the later of (day after the old
// booking's end date) and today. Old bookings that ended weeks ago (e.g. 30 Nov)
// used to pre-fill a start date in the past.
const getEarliestRenewalStart = (bookingEndDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endKey = String(bookingEndDate || "").split("T")[0];
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endKey);
    if (!match) return today;
    const dayAfterEnd = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1);
    return dayAfterEnd > today ? dayAfterEnd : today;
};

const DailyMilkBooking = ({ UserBooked: UserBookedProp, onBookingCompleted }) => {
    const { setLoading } = useLoading();
    const route = useRoute();
    const UserBooked = Array.isArray(UserBookedProp)
        ? UserBookedProp
        : (Array.isArray(route?.params?.UserBooked) ? route.params.UserBooked : []);
    console.log("UserBooked:", UserBooked);

    const navigation = useNavigation();
    const isSubmittingRef = useRef(false);
    const isMountedRef = useRef(true);

    // Product States
    const [products, setProducts] = useState([]);
    const [selectedProductId, setSelectedProductId] = useState(null);
    const [quantities, setQuantities] = useState({});
    const [productsLoading, setProductsLoading] = useState(false);

    // UI States
    const [timeSlot, setTimeSlot] = useState(null);
    const [USER, setUSER] = useState(null);

    // Date States
    const [month, setMonth] = useState(0);
    const [day, setDay] = useState("");
    const [year, setYear] = useState("");

    // ──────────────────────────────────────────────────────────
    // Renewal starts from the day after the previous booking ends. New bookings
    // use the separate evening cutoff in DailyMilkUserBooking30Days.
    // ──────────────────────────────────────────────────────────
    const TODAY = new Date();
    // Renewal dates are prefilled from the previous booking and are not forced
    // through the new-booking lead-time rule.
    const SAFE_DATE = new Date();

    const MIN_DAY = SAFE_DATE.getDate();
    const MIN_MONTH = SAFE_DATE.getMonth() + 1; // 1-12
    const MIN_YEAR = SAFE_DATE.getFullYear();

    const CURRENT_YEAR_STR = String(TODAY.getFullYear());

    const MONTHS = [
        { label: "Month", value: 0 },
        { label: "January", value: 1 }, { label: "February", value: 2 },
        { label: "March", value: 3 }, { label: "April", value: 4 },
        { label: "May", value: 5 }, { label: "June", value: 6 },
        { label: "July", value: 7 }, { label: "August", value: 8 },
        { label: "September", value: 9 }, { label: "October", value: 10 },
        { label: "November", value: 11 }, { label: "December", value: 12 },
    ];

    // ──────────────────────────────────────────────────────────
    // INITIALIZATION
    // ──────────────────────────────────────────────────────────
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const safeSetLoading = (flag, message) => {
        if (isMountedRef.current) {
            setLoading(flag, message);
        }
    };

    const getRole = async () => {
        try {
            const data = await Storage.getData("DATA");
            if (isMountedRef.current && data?.transid) {
                setUSER(data.transid);
            }
        } catch (error) {
            console.error("getRole error:", error);
        }
    };

    useEffect(() => {
        getRole();
    }, []);

    useEffect(() => {
        getDailyMilkProducts();
    }, [USER]);

    // ──────────────────────────────────────────────────────────
    // INITIALIZE FROM EXISTING BOOKING DATA (FOR RENEWAL)
    // ──────────────────────────────────────────────────────────
    useEffect(() => {
        try {
            if (!UserBooked || UserBooked.length === 0) return;

            const booking = UserBooked[0];
            // Pre-fill data from existing booking
            if (booking?.deliverytype) {
                setTimeSlot(booking.deliverytype);
            }
            // Set start date to the day after the previous booking ended
            if (booking?.bookingenddate) {
                const endDate = new Date(booking.bookingenddate);
                if (!isNaN(endDate.getTime())) {
                    // QA CHG-019: day after the old end date, but never in the past.
                    const renewalStartDate = getEarliestRenewalStart(booking.bookingenddate);
                    const yearStr = String(renewalStartDate.getFullYear());
                    const monthNum = renewalStartDate.getMonth() + 1;
                    const dayStr = String(renewalStartDate.getDate()).padStart(2, "0");

                    setYear(yearStr);
                    setMonth(monthNum);
                    setDay(dayStr);
                }
            }
            // Pre-fill quantity
            if (booking?.productid && booking?.quantity) {
                setSelectedProductId(booking.productid);
                setQuantities((prev) => ({
                    ...prev,
                    [booking.productid]: Number(booking.quantity || 0)
                }));
            }
        } catch (error) {
            console.error("Prefill booking data error:", error);
        }
    }, [UserBooked]);

    const getDailyMilkProducts = async () => {
        if (!USER) return;

        setProductsLoading(true);
        safeSetLoading(true, "Loading Products...");
        try {
            const { Response } = await API.GET_FRESH("DailyMilkProducts");
            if (!isMountedRef.current) return;
            const safeProducts = Array.isArray(Response)
                ? Response.map(normalizeDailyMilkProduct).filter(Boolean)
                : [];
            setProducts(safeProducts);
            setSelectedProductId((prev) =>
                safeProducts.some((prod) => prod?.transid === prev)
                    ? prev
                    : (safeProducts[0]?.transid || null)
            );
            const renewalBooking = UserBooked?.[0];
            const initialQtys = safeProducts.reduce((acc, prod) => {
                if (prod?.transid) {
                    const renewalQty = Number(renewalBooking?.quantity || 0);
                    acc[prod.transid] =
                        prod.transid === renewalBooking?.productid
                            ? Math.max(getProductMinimumQuantity(prod), renewalQty)
                            : 0;
                }
                return acc;
            }, {});
            setQuantities(initialQtys);
        } catch (err) {
            console.error("getDailyMilkProducts error:", err);
            if (!isMountedRef.current) return;
            setProducts([]);
            setQuantities({});
        } finally {
            if (isMountedRef.current) {
                setProductsLoading(false);
            }
            safeSetLoading(false);
        }
    };

    // ──────────────────────────────────────────────────────────
    // HANDLERS
    // ──────────────────────────────────────────────────────────
    const handleProductChange = (productId) => {
        try {
            if (!Array.isArray(products) || products.length === 0) return;
            if (!productId) return;

            setSelectedProductId(productId);
            const selectedProduct = products.find((prod) => prod?.transid === productId);
            const minQty = getProductMinimumQuantity(selectedProduct);
            // Reset quantities so only the selected product stays active
            const resetQtys = products.reduce((acc, prod) => {
                if (prod?.transid) {
                    acc[prod.transid] = prod.transid === productId ? minQty : 0;
                }
                return acc;
            }, {});
            setQuantities(resetQtys);
        } catch (error) {
            console.error("handleProductChange error:", error);
        }
    };

    const changeQuantity = (productId, increment) => {
        try {
            if (!productId || typeof increment !== "number") return;
            const product = products.find((prod) => prod?.transid === productId);
            const minQty = getProductMinimumQuantity(product);
            setQuantities((prev) => {
                const current = Number(prev?.[productId] || 0);
                const newQty = increment > 0 && current <= 0
                    ? minQty
                    : Math.max(minQty, current + increment);
                return { ...prev, [productId]: parseFloat(newQty.toFixed(2)) };
            });
        } catch (error) {
            console.error("changeQuantity error:", error);
        }
    };

    const [showStartPicker, setShowStartPicker] = useState(false);

    const getSelectedStartDate = () => {
        if (!year || !month || !day) return null;
        const d = new Date(Number(year), Number(month) - 1, Number(day));
        return isNaN(d.getTime()) ? null : d;
    };

    const setStartFromDate = (d) => {
        setYear(String(d.getFullYear()));
        setMonth(d.getMonth() + 1);
        setDay(String(d.getDate()).padStart(2, "0"));
    };

    const formatStartLabel = (d) =>
        d ? d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }) : "Select start date";

    const getMinStartDate = () =>
        getEarliestRenewalStart(UserBooked?.[0]?.bookingenddate);

    const getAvailableMonths = (selYear) => {
        if (!selYear) return MONTHS;
        const sYear = parseInt(selYear, 10);
        if (sYear === MIN_YEAR) {
            // Filter months to show only current month (if T+2 is in it) or future months
            return MONTHS.filter(m => m.value === "" || m.value >= MIN_MONTH);
        }
        return MONTHS;
    };

    const getAvailableDays = (selMonth, selYear) => {
        const days = getDaysInMonth(selMonth, selYear);
        if (!selMonth || !selYear) return days;

        const sMonth = parseInt(selMonth, 10);
        const sYear = parseInt(selYear, 10);

        // Filter days to start from the safe date when applicable.
        if (sYear === MIN_YEAR && sMonth === MIN_MONTH) {
            return days.filter(d => d >= MIN_DAY);
        }
        return days;
    };

    const safeNavigateAfterSubmit = () => {
        const refreshKey = Date.now();
        try {
            navigation.dispatch(
                CommonActions.reset({
                    index: 0,
                    routes: [
                        {
                            name: "Main",
                            params: {
                                screen: "Home",
                                params: { dailyMilkRefreshKey: refreshKey },
                            },
                        },
                    ],
                })
            );
        } catch (error) {
            console.error("safeNavigateAfterSubmit error:", error);
            navigation.navigate("Main", {
                screen: "Home",
                params: { dailyMilkRefreshKey: refreshKey },
            });
        }
    };

    const handleSubmit = async () => {
        if (isSubmittingRef.current) return;

        try {
            isSubmittingRef.current = true;
            const currentProd = products.find((prod) => prod?.transid === selectedProductId);
            if (!currentProd?.transid) {
                Alert.alert("Error", "Please select a product.");
                return;
            }

            const qty = Number(quantities?.[currentProd.transid] || 0);
            const minQty = getProductMinimumQuantity(currentProd);

            if (qty < minQty) {
                Alert.alert("Error", `Minimum quantity for ${currentProd.name} is ${minQty}.`);
                return;
            }
            if (!timeSlot) {
                Alert.alert("Error", "Please select Morning or Evening.");
                return;
            }
            if (!year || !month || !day) {
                Alert.alert("Error", "Please select a valid start date.");
                return;
            }

            const USERID = await Storage.getData("USERID");
            const bookingSource = Array.isArray(UserBooked)
                ? UserBooked.find((item) => item?.dailymilkregistrationid && isValidDateValue(item?.bookingenddate))
                : null;

            if (!bookingSource?.dailymilkregistrationid) {
                Alert.alert("Error", "Renewal data is missing. Please reopen the page.");
                return;
            }

            if (!USERID || !USER) {
                Alert.alert("Error", "User session is missing. Please login again.");
                return;
            }

            const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const startdate = new Date(Number(year), Number(month) - 1, Number(day));
            // Renewal bookings use the same 30-calendar-day inclusive window as
            // new bookings, rather than ending at the selected month's last day.
            const enddate = new Date(startdate);
            enddate.setDate(enddate.getDate() + 29);

            if (isNaN(startdate.getTime()) || isNaN(enddate.getTime())) {
                Alert.alert("Error", "Invalid booking date selected.");
                return;
            }

            // QA CHG-019: never create a renewal that starts in the past.
            if (startdate < getMinStartDate()) {
                Alert.alert("Error", `The renewal can start on ${formatStartLabel(getMinStartDate())} or later.`);
                return;
            }

            if (startdate > enddate) {
                Alert.alert("Error", "The renewal start date must be within the selected month.");
                return;
            }


            const bookingDays = Math.floor((enddate - startdate) / (24 * 60 * 60 * 1000)) + 1;
            const totalAmount = qty * currentProd.price * bookingDays;
            const endDateString = `${enddate.getFullYear()}-${String(enddate.getMonth() + 1).padStart(2, '0')}-${String(enddate.getDate()).padStart(2, '0')}`;

            setLoading(true, "Confirming Booking...");

            console.warn("Preparing booking data...", UserBooked);

            const input = {
                dailymilkregistrationid: bookingSource.dailymilkregistrationid,
                userid: USERID,
                productid: currentProd.transid,
                productname: currentProd.name,
                price: currentProd.price,
                quantity: qty,
                totalamount: parseFloat(totalAmount.toFixed(2)),
                deliverytype: timeSlot,
                bookingstartdate: dateString,
                bookingenddate: endDateString,
                rcu: USER,
                renewal: 1,
                status: 1,
                paid: null,
                paidamount: 0,
                payment_mode: null,
                payment_status: null,
                payment_time: null,
                pregnancy_status: 0,
            };

            const bookingdata = await submitBooking(Storage, API, uuidv4, input);

            safeSetLoading(false);
            isSubmittingRef.current = false;
            if (typeof onBookingCompleted === "function") {
                await onBookingCompleted({ bookingdata, dateString });
            } else {
                safeNavigateAfterSubmit();
            }
            return;

            // Alert.alert("Success", `Booking renewed for ${dateString}!`, [
            //     {
            //         text: "OK", onPress: () => {
            //             setTimeout(() => {
            //                 navigation.goBack();
            //             }, 500);
            //         }
            //     }
            // ]);
        } catch (err) {
            console.error("Submission error:", err);
            if (err?.mutationUncertain) Alert.alert("Booking unconfirmed", "Check your bookings before retrying. Keep the same dates and quantity to resume.");
            else Alert.alert("Failed", "Could not complete booking renewal.");
        } finally {
            isSubmittingRef.current = false;
            setLoading(false);
        }
    };

    const currentProduct = products.find((prod) => prod?.transid === selectedProductId) || null;

    return (
        <ScrollView
            className="flex-1 bg-gray-800"
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 48 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
        >
            <Text className="text-white text-center text-2xl my-2">
                Renew Karava paal Subscription
            </Text>
            {/* ──────────────── PRODUCT GRID ──────────────── */}
            <View className="mb-4">
                <Text className="text-white text-base font-bold mb-3">
                    Select Product
                </Text>

                <View className="flex-row flex-wrap justify-between">
                    {products.map((product, index) => {
                        const isSelected = product?.transid === selectedProductId;
                        return (
                            <TouchableOpacity
                                key={product.transid || `daily-milk-renewal-product-${index}`}
                                onPress={() => handleProductChange(product.transid)}
                                activeOpacity={0.9}
                                className={`w-[48%] rounded-2xl p-3 mb-3 border ${isSelected ? "bg-blue-50 border-blue-500" : "bg-white border-gray-200"}`}
                            >
                                <ProductImage
                                    uri={product.imageUrl}
                                    className="w-full h-[100px] rounded-xl bg-gray-50"
                                    style={{ width: "100%", height: 100, borderRadius: 12, backgroundColor: "#f9fafb" }}
                                />
                                <Text className={`mt-2 text-sm font-bold text-center ${isSelected ? "text-blue-700" : "text-gray-800"}`}>
                                    {product.name}
                                </Text>
                                <Text className="text-xs text-gray-500 text-center mt-1">
                                    ₹ {getProductMinimumAmount(product).toFixed(2)}
                                </Text>
                                {isSelected && (
                                    <Text className="text-[11px] text-blue-600 font-semibold text-center mt-2">
                                        Selected
                                    </Text>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {currentProduct && (
                <View className="rounded-3xl bg-white p-5 items-center shadow-2xl border border-gray-100 mb-4">
                    <ProductImage
                        uri={currentProduct.imageUrl}
                        className="w-[140px] h-[140px] rounded-xl"
                        style={{ width: 140, height: 140, borderRadius: 12 }}
                    />
                    <Text className="mt-3 text-lg font-bold text-gray-800 text-center">
                        {currentProduct.name}
                    </Text>
                    <Text className="text-sm text-gray-500 font-medium">
                        ₹ {getProductMinimumAmount(currentProduct).toFixed(2)}
                    </Text>
                    <Text className="mt-2 text-xs text-gray-500 text-center">
                        Minimum quantity: {getProductMinimumQuantity(currentProduct)}
                    </Text>

                    <View className="flex-row items-center mt-4">
                        <TouchableOpacity
                            className={`w-10 h-10 rounded-full justify-center items-center shadow-sm ${(quantities[currentProduct.transid] || 0) <= getProductMinimumQuantity(currentProduct) ? "bg-gray-300" : "bg-red-500"}`}
                            disabled={(quantities[currentProduct.transid] || 0) <= getProductMinimumQuantity(currentProduct)}
                            onPress={() => changeQuantity(currentProduct.transid, -Number(currentProduct.increment || 1))}
                        >
                            <Text className="text-white text-xl font-bold">−</Text>
                        </TouchableOpacity>
                        <Text className="w-12 text-center text-xl font-bold text-gray-900">
                            {(quantities[currentProduct.transid] || 0).toFixed(1)}
                        </Text>
                        <TouchableOpacity
                            className="w-10 h-10 rounded-full bg-green-500 justify-center items-center shadow-sm"
                            onPress={() => changeQuantity(currentProduct.transid, Number(currentProduct.increment || 1))}
                        >
                            <Text className="text-white text-xl font-bold">＋</Text>
                        </TouchableOpacity>
                    </View>
                    <Text className="mt-3 text-[12px] text-blue-600 font-black tracking-widest uppercase">
                        Per day: ₹ {((quantities[currentProduct.transid] || 0) * Number(currentProduct.price || 0)).toFixed(2)}
                    </Text>
                </View>
            )}

            {!currentProduct && !productsLoading && (
                <View className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
                    <Text className="text-gray-600 text-center">
                        No product available right now.
                    </Text>
                </View>
            )}

            {!currentProduct && productsLoading && (
                <View className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
                    <Text className="text-gray-600 text-center">
                        Loading Karava paal products...
                    </Text>
                </View>
            )}

            {/* ──────────────── SLOT SELECTION ──────────────── */}
            <View className="flex-row justify-center my-4">
                {["Morning", "Evening"].map((slot) => (
                    <TouchableOpacity
                        key={slot}
                        onPress={() => setTimeSlot(slot)}
                        className={`px-10 py-3 rounded-full border-2 mx-2 shadow-sm ${timeSlot === slot ? "bg-blue-500 border-blue-500" : "bg-white border-blue-500"}`}
                    >
                        <Text className={`font-black uppercase text-xs ${timeSlot === slot ? "text-white" : "text-blue-500"}`}>{slot}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* ──────────────── DATE SELECTION (T+2 RESTRICTED) ──────────────── */}
            <View className="p-5 rounded-3xl bg-gray-900 shadow-xl mb-6">
                <Text className="text-white text-base font-bold mb-4 tracking-tight">Renewal Booking Start Date </Text>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setShowStartPicker(true)}
                    className="bg-gray-800 rounded-xl border border-gray-700 px-4 py-4 flex-row items-center justify-between"
                >
                    <Text className={getSelectedStartDate() ? "text-white font-bold" : "text-gray-400"}>
                        {formatStartLabel(getSelectedStartDate())}
                    </Text>
                    <Text className="text-blue-300 text-xs font-bold">Change</Text>
                </TouchableOpacity>
                <Text className="text-gray-400 text-[11px] mt-2">
                    Earliest start: {formatStartLabel(getMinStartDate())}. The booking runs for 30 days.
                </Text>
                {showStartPicker ? (
                    <DateTimePicker
                        value={getSelectedStartDate() || getMinStartDate()}
                        mode="date"
                        minimumDate={getMinStartDate()}
                        onChange={(event, selected) => {
                            setShowStartPicker(false);
                            if (event?.type !== "dismissed" && selected) setStartFromDate(selected);
                        }}
                    />
                ) : null}
            </View>

            {/* ──────────────── SUBMIT ──────────────── */}
            <TouchableOpacity
                className="bg-blue-600 rounded-2xl py-5 items-center shadow-2xl active:bg-blue-700 mb-4"
                onPress={handleSubmit}
            >
                <Text className="text-white text-lg font-black uppercase tracking-widest">Confirm Booking</Text>
            </TouchableOpacity>
        </ScrollView>
    );
};

export default DailyMilkBooking;
