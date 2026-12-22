import { submitBooking } from '../../App_Utils/Utils/milkBookingRequest';
import React, { useState, useEffect, useRef } from "react";
import { getImageUrl } from "../../config";
import {
    View,
    Text,
    TouchableOpacity,
    Alert,
    AppState,
} from "react-native";
import { Image } from "expo-image";
import { Picker } from "@react-native-picker/picker";
import Storage from "../../App_Utils/Services/StorageService";
import { API } from "../../App_Utils/Services/APIService";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";

import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";
import { useNavigation } from "@react-navigation/native";
import { firstMilkDate } from "../../App_Utils/Utils/dailyMilkFirstDate";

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

const DailyMilkBooking = ({ DailyMilkRegistrationID, setupd, CheckAlreadyRegistered, isrenewal, onBookingCompleted }) => {
    const { setLoading } = useLoading();
    const isSubmittingRef = useRef(false);
    const isMountedRef = useRef(false);

    // Product States
    const [products, setProducts] = useState([]);
    const [selectedProductId, setSelectedProductId] = useState(null);
    const [quantities, setQuantities] = useState({});
    const [productsLoading, setProductsLoading] = useState(false);

    // UI States
    const [timeSlot, setTimeSlot] = useState(null);
    const [USER, setUSER] = useState(null);

    // Date States
    const [month, setMonth] = useState("");
    const [day, setDay] = useState("");
    const [year, setYear] = useState("");
    const [isConfirmButtonVisible, setisConfirmButtonVisible] = useState(true);
    const navigation = useNavigation();
    const [minimum, setMinimum] = useState(() => firstMilkDate());
    const today = new Date();
    const [MIN_YEAR, MIN_MONTH, MIN_DAY] = isrenewal
        ? [today.getFullYear(), today.getMonth() + 1, today.getDate()]
        : minimum.split("-").map(Number);
    const CURRENT_YEAR_STR = String(MIN_YEAR);

    const MONTHS = [
        { label: "Month", value: "" },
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
                const slot = String(data.milkdeliverytype || "").trim().toLowerCase();
                setTimeSlot(slot === "evening" || isrenewal ? "Evening" : "Morning");
            }
        } catch (error) {
            console.error("getRole error:", error);
        }
    };

    useEffect(() => {
        getRole();
    }, []);

    useEffect(() => {
        if (isrenewal) return;
        const refresh = () => setMinimum(firstMilkDate());
        const timer = setInterval(refresh, 30000);
        const subscription = AppState.addEventListener("change", state => {
            if (state === "active") refresh();
        });
        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, [isrenewal]);

    useEffect(() => {
        // Preserve later choices and require confirmation if the cutoff passes.
        if (year && month && day) {
            const selected = `${year}-${String(month).padStart(2, "0")}-${day}`;
            if (selected >= minimum) return;
            Alert.alert("Start date updated", `The earliest available start date is now ${minimum}. Please review it before booking.`);
        }
        setYear(String(MIN_YEAR));
        setMonth(MIN_MONTH);
        setDay(String(MIN_DAY).padStart(2, "0"));
    }, [minimum]);

    useEffect(() => {
        getDailyMilkProducts();
    }, [USER]);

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
            setSelectedProductId(safeProducts[0]?.transid || null);
            const initialQtys = safeProducts.reduce((acc, prod) => {
                if (prod?.transid) {
                    acc[prod.transid] = prod.transid === safeProducts[0]?.transid
                        ? getProductMinimumQuantity(prod)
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

    const safePostSubmitRefresh = async () => {
        try {
            if (typeof CheckAlreadyRegistered === "function") {
                await CheckAlreadyRegistered();
            }
        } catch (error) {
            console.error("CheckAlreadyRegistered callback error:", error);
        }
    };

    const safeNavigateAfterSubmit = () => {
        try {
            if (navigation?.canGoBack?.()) {
                navigation.goBack();
                return;
            }

            const navState = navigation?.getState?.();
            const currentRouteName = navState?.routes?.[navState.index]?.name;
            if (currentRouteName !== "Main") {
                navigation.navigate("Main");
            }
        } catch (error) {
            console.error("safeNavigateAfterSubmit error:", error);
        }
    };

    const getAvailableMonths = (selYear) => {
        if (!selYear) return MONTHS;
        const sYear = parseInt(selYear, 10);
        if (sYear === MIN_YEAR) {
            // Filter months to show only the month containing the safe date or later.
            return MONTHS.filter(m => m.value === "" || parseInt(m.value, 10) >= MIN_MONTH);
        }
        return MONTHS;
    };

    const getAvailableDays = (selMonth, selYear) => {
        const days = getDaysInMonth(selMonth, selYear);
        if (!selMonth || !selYear) return days;

        const sMonth = parseInt(selMonth, 10);
        const sYear = parseInt(selYear, 10);

        // Filter days to start from the safe date when the selected month/year match it.
        if (sYear === MIN_YEAR && sMonth === MIN_MONTH) {
            return days.filter(d => d >= MIN_DAY);
        }
        return days;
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
            if (!DailyMilkRegistrationID) {
                Alert.alert("Error", "Registration ID missing. Please reopen this page.");
                return;
            }

            const USERID = await Storage.getData("USERID");
            const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const earliest = firstMilkDate();
            if (!isrenewal && dateString < earliest) {
                setMinimum(earliest);
                if (minimum === earliest) Alert.alert("Select a later date", `Choose ${earliest} or later.`);
                return;
            }
            const startdate = new Date(Number(year), Number(month) - 1, Number(day));
            // A 30-day booking is exactly 30 calendar days inclusive.
            const enddate = new Date(startdate);
            enddate.setDate(enddate.getDate() + 29);
            if (isNaN(startdate.getTime()) || isNaN(enddate.getTime())) {
                Alert.alert("Error", "Invalid booking date selected.");
                return;
            }
            const endDateString = `${enddate.getFullYear()}-${String(enddate.getMonth() + 1).padStart(2, '0')}-${String(enddate.getDate()).padStart(2, '0')}`;


            safeSetLoading(true, "Confirming Booking...");

            const input = {
                dailymilkregistrationid: DailyMilkRegistrationID,
                userid: USERID,
                productid: currentProd.transid,
                productname: currentProd.name,
                price: currentProd.price,
                quantity: qty,
                deliverytype: timeSlot,
                bookingstartdate: dateString,
                bookingenddate: endDateString,
                rcu: USER,
                renewal: isrenewal ? 1 : 0,
            };
            const bookingdata = await submitBooking(Storage, API, uuidv4, input);

            Alert.alert("Success", isrenewal ? `Booking confirmed for ${dateString}!` : `Booking requested for ${dateString}. Awaiting approval.`);
            setisConfirmButtonVisible(false);
            if (typeof onBookingCompleted === "function") {
                await onBookingCompleted({ bookingdata, dateString });
            } else {
                await safePostSubmitRefresh();
                safeNavigateAfterSubmit();
            }
        } catch (err) {
            console.error("Submission error:", err);
            if (err?.mutationUncertain) Alert.alert("Booking unconfirmed", "Check your bookings before retrying. Keep the same dates and quantity to resume.");
            else Alert.alert("Failed", /^Earliest (Daily Milk|Karava paal) start date/i.test(err.message) ? err.message : "Could not complete booking.");
            setisConfirmButtonVisible(true);
        } finally {
            isSubmittingRef.current = false;
            safeSetLoading(false);
        }
    };

    const currentProduct = products.find((prod) => prod?.transid === selectedProductId) || null;





    return (
        <View className="flex-1 px-4 py-5 pt-10">
            {/* ──────────────── PRODUCT GRID ──────────────── */}
            <View className="mb-4">
                <Text className="text-base font-bold text-gray-900 mb-3">
                    Select Product
                </Text>

                <View className="flex-row flex-wrap justify-between">
                    {products.map((product, index) => {
                        const isSelected = product?.transid === selectedProductId;
                        return (
                            <TouchableOpacity
                                key={product.transid || `daily-milk-product-${index}`}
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
                    <Text className="mt-3 text-[15px] text-blue-600 font-black tracking-widest uppercase">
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

            {/* Start date for the assigned delivery shift */}
            <View className="p-5 rounded-3xl bg-gray-900 shadow-xl mb-6">
                <Text className="text-white text-base font-bold mb-2 tracking-tight">Booking Start Date (Earliest: {MIN_DAY}/{MIN_MONTH}/{MIN_YEAR})</Text>
                {!isrenewal && (
                    <Text className="text-gray-300 mb-4">
                        Book before 7:30 PM IST to request delivery from tomorrow. At or after 7:30 PM, the earliest start is the day after tomorrow. Delivery requires approval.
                    </Text>
                )}

                <View className="bg-gray-800 rounded-xl mb-3 border border-gray-700">
                    <Picker
                        selectedValue={year}
                        onValueChange={(val) => { setYear(val); setMonth(""); setDay(""); }}
                        dropdownIconColor="#fff"
                        style={{ color: "#fff" }}
                    >
                        <Picker.Item label="Select Year" value="" />
                        <Picker.Item label={CURRENT_YEAR_STR} value={CURRENT_YEAR_STR} />
                        <Picker.Item label={String(parseInt(CURRENT_YEAR_STR) + 1)} value={String(parseInt(CURRENT_YEAR_STR) + 1)} />
                    </Picker>
                </View>

                <View className="flex-row">
                    <View className="flex-1 bg-gray-800 rounded-xl mr-2 border border-gray-700">
                        <Picker
                            selectedValue={month}
                            onValueChange={(val) => { setMonth(val); setDay(""); }}
                            dropdownIconColor="#fff"
                            style={{ color: "#fff" }}
                        >
                            {getAvailableMonths(year).map((m) => (
                                <Picker.Item key={m.value} label={m.label} value={m.value} />
                            ))}
                        </Picker>
                    </View>
                    <View className="flex-1 bg-gray-800 rounded-xl border border-gray-700">
                        <Picker
                            selectedValue={day}
                            onValueChange={(val) => setDay(val)}
                            dropdownIconColor="#fff"
                            style={{ color: "#fff" }}
                        >
                            <Picker.Item label="Day" value="" />
                            {getAvailableDays(month, year).map((d) => (
                                <Picker.Item key={d} label={d.toString().padStart(2, "0")} value={d.toString().padStart(2, "0")} />
                            ))}
                        </Picker>
                    </View>
                </View>
            </View>

            {/* ──────────────── SUBMIT ──────────────── */}
            {isConfirmButtonVisible && (
                <TouchableOpacity
                    className="bg-blue-600 rounded-2xl py-5 items-center shadow-2xl active:bg-blue-700"
                    onPress={handleSubmit}
                >
                    <Text className="text-white text-lg font-black uppercase tracking-widest">Confirm Booking</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

export default DailyMilkBooking;
