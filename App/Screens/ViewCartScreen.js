import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useDispatch, useSelector } from "react-redux";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
    incrementQuantity,
    decrementQuantity,
    clearNormalCart,
    removeFromCart,
    refreshGroceryVariants,
} from "../Redux/CartReducer";
import { FontAwesome } from "@expo/vector-icons";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import Toaster from "../../App_Utils/Services/ToastService";
import PaymentMethodSelector from "../Components_New/PaymentMethodSelector";
import { payWithRazorpay } from "../../App_Utils/Services/RazorpayService";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";
import {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { discountPercent, formatRupees } from "../../App_Utils/Utils/productPricing";
import { API, getUserFacingErrorMessage } from "../../App_Utils/Services/APIService";
import Storage from "../../App_Utils/Services/StorageService";
import * as Location from "expo-location";
import { Image } from 'expo-image';
import CartScreen from "../Components/CartItems";
import { v4 as uuidv4 } from "uuid";
import { createLogger } from "../../App_Utils/Utils/logger";
import { set } from "date-fns";
import { fi, ms } from "date-fns/locale";
import { Config } from "../../config";
import {
    FEATURE_KEYS,
    getFeatureSettings,
    isFeatureEnabled,
} from "../../App_Utils/Services/FeatureSettingsService";
import {
    getDailyMilkOrderDate,
    normalizeDeliveryType,
    pad2,
} from "../../App_Utils/Utils/dailyMilkDeliverySchedule";

// Add these imports
import Animated from "react-native-reanimated";
import { addToFavorites, removeFromFavorites } from "../Redux/FavouriteReducer";

const NORMAL_DELIVERY_CHARGE = Number(Config.NORMAL_DELIVERY_CHARGE || 0);
const NORMAL_DELIVERY_TAX_PERCENTAGE = Number(Config.NORMAL_DELIVERY_TAX_PERCENTAGE || 0);

const formatCurrency = (value) => {
    const number = Number(value) || 0;
    return number.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
};

const formatQuantity = (value) => {
    const number = Number(value) || 0;
    return number.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
};

const isEnabledValue = (value) =>
    value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";

const getPartnerLetter = (mappedpartnerid) => {
    if (!mappedpartnerid || typeof mappedpartnerid !== "string") return null;

    const parts = mappedpartnerid.split("-").filter(Boolean);
    return parts[1] || parts[0] || null;
};

const ViewCartScreen = () => {
    const route = useRoute();
    const navigation = useNavigation();
    const dispatch = useDispatch();
    const data = route.params;
    const log = createLogger("ViewCartScreen");

    const { favorites } = useSelector((state) => state.favorites);

    const toggleFavorite = (item) => {
        const isFavorite = favorites.some(fav => fav.variantid === item.variantid);

        if (!isFavorite) {
            const favoriteItem = {
                ...item,
                product: item.product || item
            };
            dispatch(addToFavorites(favoriteItem));
        } else {
            dispatch(removeFromFavorites({ variantid: item.variantid }));
        }
    };

    const CartItemWithFavorite = ({ item }) => {
        const dispatch = useDispatch();
        const heartScale = useSharedValue(1);
        const isFavorite = favorites.some(fav => fav.variantid === item.variantid);

        const heartStyle = useAnimatedStyle(() => ({
            transform: [{ scale: heartScale.value }],
        }));

        const toggleFavorite = () => {
            heartScale.value = withSpring(1.3, { damping: 2 }, () => {
                heartScale.value = withSpring(1, { damping: 10 });
            });

            if (!isFavorite) {
                const favoriteItem = {
                    ...item,
                    product: item.product || item
                };
                dispatch(addToFavorites(favoriteItem));
            } else {
                dispatch(removeFromFavorites({ variantid: item.variantid }));
            }
        };

        return (
            <View className="bg-white p-4 rounded-lg my-1 flex-row justify-between items-center">
                {/* Product Info */}
                <View className="flex-1">
                    <Text className="text-lg font-bold">{item.productname}</Text>
                    <Text className="text-sm text-gray-500">{item.variantname}</Text>
                    <Text className="text-lg font-bold mt-1">
                         ₹{formatCurrency(item.price)} x {formatCurrency(item.orderquantity)}
                    </Text>
                </View>

                {/* Favorite and Delete Buttons */}
                <View className="flex-row items-center">
                    {/* Favorite Heart Icon */}
                    <TouchableOpacity
                        onPress={toggleFavorite}
                        className="p-2 mr-2 bg-gray-50 rounded-full"
                    >
                        <Animated.View style={heartStyle}>
                            <Ionicons
                                name={isFavorite ? "heart" : "heart-outline"}
                                size={20}
                                color={isFavorite ? "#ef4444" : "#4b5563"}
                            />
                        </Animated.View>
                    </TouchableOpacity>

                    {/* Delete Button */}
                    <TouchableOpacity
                        onPress={() => dispatch(removeFromCart(item))}
                        className="p-2 bg-red-50 rounded-full"
                    >
                        <Ionicons name="trash-outline" size={20} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    // State variables
    const [isdailymilkuser, setisdailymilkuser] = useState(false);
    const [deliveryfee, setdeliveryfee] = useState(NORMAL_DELIVERY_CHARGE);
    const [taxpercentage, settaxpercentage] = useState(NORMAL_DELIVERY_TAX_PERCENTAGE);
    const [currentSection, setCurrentSection] = useState(1); // 1: Products, 2: Order Details, 3: Location
    const [deliveryOption, setDeliveryOption] = useState(1); // 1 for Fast Delivery, 2 for With Daily Milk
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const checkoutInProgress = useRef(false);
    const [paymentMethod, setPaymentMethod] = useState("ONLINE");
    const [featureSettings, setFeatureSettings] = useState(null);
    const allCart = useSelector((state) => state.cart.cart || []);
    const cart = useMemo(
        () => allCart.filter((item) => item?.source !== "dearkitchen"),
        [allCart]
    );
    const { setLoading } = useLoading();

    const total = Number(cart
        .map((item) => Number(item.price || 0) * Number(item.orderquantity || 0))
        .reduce((cur, prev) => cur + prev, 0)
        .toFixed(2));



    const [address, setAddress] = useState("");
    const [city, setCity] = useState("");
    const [state, setState] = useState("");
    const [postalcode, setPostalcode] = useState("");
    const [latitude, setLatitude] = useState(null);
    const [longitude, setLongitude] = useState(null);
    const locationRequestInFlight = useRef(false);

    const addressRef = useRef(null);
    const cityRef = useRef(null);
    const stateRef = useRef(null);
    const postalCodeRef = useRef(null);
    const checkedDailyMilkUserRef = useRef(null);
    const dailyMilkCheckInFlightRef = useRef(null);

    const [userData, setUserData] = useState(null);
    const [USERTYPE, SETUSERTYPE] = useState();
    const [dailyMilkEligibility, setDailyMilkEligibility] = useState("loading");
    const fastDeliveryEnabled = isFeatureEnabled(featureSettings, FEATURE_KEYS.FAST_DELIVERY);
    const dailyMilkGroceryEnabled = isFeatureEnabled(featureSettings, FEATURE_KEYS.DAILY_MILK_GROCERY);
    const canUseDailyMilkGrocery =
        dailyMilkEligibility === "eligible" && isdailymilkuser && dailyMilkGroceryEnabled;
    const authoritativeDeliveryCharge = deliveryOption === 2 && canUseDailyMilkGrocery
        ? 0
        : NORMAL_DELIVERY_CHARGE;
    const authoritativeTax = (taxpercentage * total) / 100;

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
        if (!fastDeliveryEnabled && canUseDailyMilkGrocery && deliveryOption !== 2) {
            setDeliveryOption(2);
            setdeliveryfee("FREE");
        } else if (fastDeliveryEnabled && deliveryOption !== 1 && !canUseDailyMilkGrocery) {
            setDeliveryOption(1);
            setdeliveryfee(NORMAL_DELIVERY_CHARGE);
        }
    }, [canUseDailyMilkGrocery, deliveryOption, fastDeliveryEnabled]);

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                console.log("Fetching user data from storage...");
                const userData = await Storage.getData("DATA");

                setUserData(userData);
                setAddress(userData?.deliveryaddress ?? "");
                setCity(userData?.deliverycity ?? "");
                setState(userData?.deliverystate ?? "");
                setPostalcode(userData?.deliverypincode ?? "");
                setLatitude(userData?.latitude ?? null);
                setLongitude(userData?.longitude ?? null);

                console.log("User data retrieved:", userData);
            } catch (error) {
                console.log("Error getting user data:", error);
            }
        };

        fetchUserData();
    }, []);


    // useEffect(() => {
    //     if (total === 0) {
    //         console.log("Cart is empty, navigating back...");
    //         navigation.navigate("Main");
    //     }
    // }, [total]);


    useEffect(() => {
        getLocation();
    }, []);

    const [location, setLocation] = useState(null);

    const getLocation = async () => {
        if (locationRequestInFlight.current) return false;
        locationRequestInFlight.current = true;

        try {
            const servicesEnabled = await Location.hasServicesEnabledAsync();
            if (!servicesEnabled) {
                Alert.alert(
                    "Location is turned off",
                    "Turn on Location/GPS and try again, or enter both coordinates manually before checkout.",
                    [
                        { text: "Continue manually", style: "cancel" },
                        { text: "Retry", onPress: () => { getLocation(); } },
                    ]
                );
                return false;
            }

            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== "granted") {
                Alert.alert(
                    "Location permission denied",
                    "Allow location access to fetch coordinates automatically, or enter both coordinates manually before checkout.",
                    [
                        { text: "Continue manually", style: "cancel" },
                        { text: "Retry", onPress: () => { getLocation(); } },
                    ]
                );
                return false;
            }

            const loc = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
                maximumAge: 10000,
            });
            if (!loc?.coords || !Number.isFinite(loc.coords.latitude) || !Number.isFinite(loc.coords.longitude)) {
                throw new Error("Location did not return valid coordinates");
            }
            setLocation(loc);
            setLatitude(loc.coords.latitude);
            setLongitude(loc.coords.longitude);
            Toaster.infotop("Location Updated Successfully...");
            return true;
        } catch (error) {
            console.log("Error fetching location:", error);
            Alert.alert(
                "Unable to fetch location",
                "Check that Location/GPS is enabled and try again. You can also enter both coordinates manually before checkout.",
                [
                    { text: "Continue manually", style: "cancel" },
                    { text: "Retry", onPress: () => { getLocation(); } },
                ]
            );
            return false;
        } finally {
            locationRequestInFlight.current = false;
        }
    };

    const ForceGetLocation = async () => {
        setLoading(true, "Fetching Current Location...");
        try {
            await getLocation();
        } finally {
            setLoading(false);
        }
    };

    // Function to handle Next button
    const handleNext = () => {
        if (currentSection < 3) {
            setCurrentSection(currentSection + 1);
        } else {
            if (total === 0) {
                Toaster.errortop("Your cart is empty. Please add items to proceed.");
                navigation.navigate("Main");
                return;
            }
            ProceeedToPay();
        }
    };

    // Function to handle Previous button
    const handlePrevious = () => {
        if (currentSection > 1) {
            setCurrentSection(currentSection - 1);
        }
    };

    const CheckAlreadyRegistered = async (userId) => {
        if (!userId) return;
        if (dailyMilkCheckInFlightRef.current === userId) return;

        dailyMilkCheckInFlightRef.current = userId;
        setDailyMilkEligibility("loading");
        setLoading(true, "Checking User Registration Status and Fetching Location…");

        try {
            // Booking status is time-sensitive. A cached result can retain an
            // active Daily Milk flag after a booking becomes inactive.
            const res = await API.GET_FRESH("user/dailymilk-active-check/" + userId);
            const registrations = Array.isArray(res?.Response)
                ? res.Response
                : Array.isArray(res)
                    ? res
                    : null;

            if (!registrations) {
                throw new Error("Karava paal status response was not a list");
            }

            const isEligible = registrations.some((registration) =>
                isEnabledValue(registration?.status)
            );
            setisdailymilkuser(isEligible);
            setDailyMilkEligibility(isEligible ? "eligible" : "ineligible");

            if (!isEligible) {
                setDeliveryOption(1);
                setdeliveryfee(NORMAL_DELIVERY_CHARGE);
            }
        } catch (error) {
            console.error("Daily Milk status check failed:", error);
            setDailyMilkEligibility("error");
            setisdailymilkuser(false);
            setDeliveryOption(1);
            setdeliveryfee(NORMAL_DELIVERY_CHARGE);
            Toaster.errortop("Unable to check Karava paal eligibility. Please try again.");
        } finally {
            if (dailyMilkCheckInFlightRef.current === userId) {
                dailyMilkCheckInFlightRef.current = null;
            }
            setLoading(false);
        }
    };

    useEffect(() => {
        const userId = userData?.transid;
        if (!userId || checkedDailyMilkUserRef.current === userId) return;

        checkedDailyMilkUserRef.current = userId;
        void CheckAlreadyRegistered(userId);
    }, [userData]);

    useEffect(() => {
        if (!isdailymilkuser && deliveryOption !== 1) {
            setDeliveryOption(1);
            setdeliveryfee(NORMAL_DELIVERY_CHARGE);
        }
    }, [isdailymilkuser, deliveryOption]);

    const validateCartStockBeforeOrder = async () => {
        const response = await API.GET_FRESH("ProductVariant");
        const variants = Array.isArray(response?.Response)
            ? response.Response
            : Array.isArray(response)
                ? response
                : [];
        const variantsById = new Map(
            variants
                .filter((variant) => variant?.variantid)
                .map((variant) => [String(variant.variantid).toLowerCase(), variant])
        );

        const updates = {};
        const changedPrices = [];
        const stockIssues = cart.reduce((issues, item) => {
            const variantid = String(item?.variantid || "").toLowerCase();

            const latestVariant = variantsById.get(variantid);
            const requestedQty = Number(item?.orderquantity || 0);
            const stock = Number(latestVariant?.stockquantity ?? 0);
            const limit = Number(latestVariant?.maxorderquantity);
            const availableQty = limit > 0 ? Math.min(stock, limit) : stock;
            const isActive = latestVariant ? latestVariant?.isactive == null || isEnabledValue(latestVariant?.isactive) : false;

            const price = Number(latestVariant?.sellingprice);
            if (isActive && latestVariant.sellingprice != null && Number.isFinite(price) && price >= 0) {
                const baseprice = Number(latestVariant.baseprice ?? price);
                updates[variantid] = { price, baseprice, discount: discountPercent(baseprice, price),
                    quantity: stock, stockquantity: availableQty };
                if (Math.round(price * 100) !== Math.round(Number(item.price) * 100)) {
                    changedPrices.push(item.productname + ": ₹" + formatCurrency(item.price) + " → ₹" + formatCurrency(price));
                }
            }
            if (!updates[variantid] || !Number.isSafeInteger(requestedQty) || requestedQty < 1 ||
                !Number.isFinite(availableQty) || requestedQty > availableQty) {
                issues.push({
                    name: [item?.productname, item?.variantname].filter(Boolean).join(" - ") || "Product",
                    requestedQty,
                    availableQty: latestVariant && isActive ? Math.max(availableQty, 0) : 0,
                });
            }

            return issues;
        }, []);

        dispatch(refreshGroceryVariants(updates));
        if (changedPrices.length) {
            return { isValid: false, title: "Prices changed",
                message: changedPrices.join("\n") + "\nReview your updated cart before paying." };
        }
        if (!stockIssues.length) {
            return { isValid: true, message: "", variantsById };
        }

        const lines = stockIssues
            .slice(0, 6)
            .map((item, index) =>
                `${index + 1}. ${item.name}\nRequested: ${formatQuantity(item.requestedQty)} | Available now: ${formatQuantity(item.availableQty)}`
            )
            .join("\n\n");
        const extraCount = stockIssues.length > 6 ? `\n\n+${stockIssues.length - 6} more items need changes.` : "";

        return {
            isValid: false,
            message: `Some items are no longer available in the selected quantity. Please reduce or remove them.\n\n${lines}${extraCount}`,
            variantsById,
        };
    };

    const ProceeedToPay = async () => {
        if (checkoutInProgress.current) {
            console.log("Already placing order, ignoring duplicate click");
            return;
        }

        if (paymentMethod !== "ONLINE") {
            Alert.alert("Online payment required", "Please use Razorpay. Cash on Delivery is coming soon.");
            return;
        }

        if (
            (!fastDeliveryEnabled && deliveryOption === 1) ||
            (!canUseDailyMilkGrocery && deliveryOption === 2)
        ) {
            Toaster.errortop("Selected delivery option is currently unavailable.");
            return;
        }

        try {
            checkoutInProgress.current = true;
            setIsPlacingOrder(true);
            log("Proceeding to Payment");

            if (!userData?.transid || !userData?.name) {
                Toaster.errortop("User details are still loading. Please try again.");
                return;
            }
            if (!address) {
                Toaster.errortop("Address is missing");
                return;
            }
            if (!city) {
                Toaster.errortop("City is missing");
                return;
            }
            if (!state) {
                Toaster.errortop("State is missing");
                return;
            }
            if (!postalcode) {
                Toaster.errortop("Postal Code is missing");
                return;
            }
            const latitudeText =
                latitude === null || latitude === undefined ? "" : String(latitude).trim();
            const longitudeText =
                longitude === null || longitude === undefined ? "" : String(longitude).trim();
            const latitudeNumber = Number(latitudeText);
            const longitudeNumber = Number(longitudeText);

            if (!latitudeText) {
                Toaster.errortop("Latitude is missing. Please enter it or fetch your current location.");
                return;
            }
            if (!Number.isFinite(latitudeNumber) || latitudeNumber < -90 || latitudeNumber > 90) {
                Toaster.errortop("Latitude must be a number between -90 and 90.");
                return;
            }
            if (!longitudeText) {
                Toaster.errortop("Longitude is missing. Please enter it or fetch your current location.");
                return;
            }
            if (!Number.isFinite(longitudeNumber) || longitudeNumber < -180 || longitudeNumber > 180) {
                Toaster.errortop("Longitude must be a number between -180 and 180.");
                return;
            }

            setLoading(true, "Checking latest stock availability...");
            const stockCheck = await validateCartStockBeforeOrder();
            if (!stockCheck.isValid) {
                setLoading(false);
                Alert.alert(
                    stockCheck.title || "Stock Changed",
                    stockCheck.message,
                    [{ text: "OK" }]
                );
                return;
            }

            log("All Requirements Met");

            const pendingOrderKey = `PENDING_CART_ORDER_${userData.transid}`;
            const cartFingerprint = JSON.stringify({
                address, city, state, postalcode, latitudeNumber, longitudeNumber,
                deliveryOption,
                paymentMethod,
                items: cart.map((item) => ({
                    variantid: item?.variantid,
                    price: Number(item.price),
                    orderquantity: item?.orderquantity,
                })),
            });
            const storedPendingOrder = await Storage.getData(pendingOrderKey);
            const canResumePendingOrder =
                storedPendingOrder?.productorderid &&
                storedPendingOrder?.cartFingerprint === cartFingerprint;
            let ProductOrderid = canResumePendingOrder ? storedPendingOrder.productorderid : uuidv4();
            let selectedDeliveryType = null;
            let selectedOrderDate = null;

            console.log("Delivery Option Selected:", deliveryOption === 1 ? "Fast Delivery" : "With Daily Milk");
            if (deliveryOption === 2 && !canResumePendingOrder) {
                console.log("Daily Milk User - Generating Order ID with Partner Letter...");

                const mappedpartnerid = userData?.mappedpartnerid;
                const partnerLetter = getPartnerLetter(mappedpartnerid);

                if (!mappedpartnerid || !partnerLetter) {
                    Toaster.errortop("Karava paal partner mapping is missing. Please contact support.");
                    log("Missing or invalid mappedpartnerid for Daily Milk order", "ERROR");
                    return;
                }

                selectedDeliveryType = normalizeDeliveryType(
                    userData?.milkdeliverytype || userData?.deliverytype
                );
                const { date, hour, orderdate, orderDateKey, schedule } = getDailyMilkOrderDate(selectedDeliveryType);
                selectedOrderDate = orderdate;
                console.log("Current Date (IST):", date);
                console.log("Current IST Hour:", pad2(hour));
                console.log(
                    "Karava paal Delivery Type:",
                    `${selectedDeliveryType} (${pad2(schedule.startHour)}:${pad2(schedule.startMinute || 0)}-${pad2(schedule.endHour)}:${pad2(schedule.endMinute || 0)}, cutoff ${pad2(schedule.cutoffHour)}:${pad2(schedule.cutoffMinute || 0)})`
                );

                const orderidnumberres = await API.POST(
                    "ProductOrder/get_orderid_partner_date",
                    { mappedpartnerid, orderdate, deliverytype: selectedDeliveryType }
                );

                const newOrderNumber = orderidnumberres?.Response?.[0]?.newordernumber;
                if (!newOrderNumber) {
                    Toaster.errortop("Unable to generate order number. Please try again.");
                    log("Missing newordernumber from get_orderid_partner_date", "ERROR");
                    return;
                }

                const formattedOrderNumber = String(newOrderNumber).padStart(2, "0");
                ProductOrderid = `369DO-${partnerLetter}-${orderDateKey}-${formattedOrderNumber}`;
            }

            console.log("Final Product Order ID:", ProductOrderid);

            const deliveryfeeValue = deliveryfee === "FREE" ? 0 : NORMAL_DELIVERY_CHARGE;
            const data = {
                "productorderid": ProductOrderid,
                "userid": userData?.transid,
                "name": userData?.name,
                "isdailymilkuser": deliveryOption === 2 ? 1 : 0,
                "mappedpartnerid": deliveryOption === 2 ? userData?.mappedpartnerid : null,
                "deliverytype": selectedDeliveryType,
                "orderdate": selectedOrderDate,
                "itemtotal": total,
                "deliverycharge": deliveryfeeValue,
                "tax": (taxpercentage * total) / 100,
                "deliveryaddress": address,
                "deliverycity": city,
                "deliverystate": state || "TAMIL NADU",
                "deliverypincode": postalcode,
                "latitude": latitudeNumber.toString(),
                "longitude": longitudeNumber.toString(),
                "orderstatus": "Order Placed by " + userData.name,
                "orderplaced": 1,
                "orderplacedby": userData.name,
                "rcu": userData.name,
                "orderdata": JSON.stringify(cart),
                "paymentmode": paymentMethod === "ONLINE" ? "Razorpay" : "COD",
                "paymentstatus": "Pending"
            }

            // Keep the same line IDs even when the server saved a line but its reply was lost.
            const lineIds = cart.map((_, index) =>
                (canResumePendingOrder && storedPendingOrder.lineIds?.[index]) || uuidv4()
            );
            await Storage.storeRequired(pendingOrderKey, {
                productorderid: ProductOrderid,
                cartFingerprint,
                lineIds,
                createdAt: new Date().toISOString(),
            });

            log("Creating Order ...")
            const orderRes = await API.POST("ProductOrder", data);
            const orderMsg = orderRes.message || orderRes.Response;
            log("Product Order Response :", orderMsg);

            if (orderMsg !== "Product order created successfully." && !orderRes?.idempotent) {
                Toaster.infotop(orderMsg);
                log(orderMsg, "ERROR");
                return;
            }

            setLoading(true, "Adding up the Cart Items to an Order...");
            log("Adding up the Cart Items to an Order...");

            for (let index = 0; index < cart.length; index++) {
                const cartitem = cart[index];
                setLoading(true, `Adding ${index + 1}. ${cartitem.productname + "(" + cartitem?.variantname + ")"} of ${cart.length} items to order...`);

                const orderdetailsdata = {
                    productorderdetailsid: lineIds[index],
                    productorderid: ProductOrderid,
                    productid: cartitem?.productid,
                    productname: cartitem?.productname,
                    productcode: cartitem?.productcode,
                    shortdescription: cartitem?.shortdescription,
                    fulldescription: cartitem?.fulldescription,
                    isfeatured: cartitem?.isfeatured,
                    isactive: cartitem?.isactive,
                    typename: cartitem?.typename,
                    typeid: cartitem?.typeid,
                    categoryname: cartitem?.categoryname,
                    categoryid: cartitem?.categoryid,
                    sectionname: cartitem?.sectionname,
                    sectionid: cartitem?.sectionid,
                    menuname: cartitem?.menuname,
                    menuid: cartitem?.menuid,
                    imageurl: cartitem?.imageurl,
                    variantid: cartitem?.variantid,
                    variantname: cartitem?.variantname,
                    price: cartitem?.price,
                    baseprice: cartitem?.baseprice,
                    discount: cartitem?.discount,
                    quantity: cartitem?.quantity,
                    orderquantity: cartitem?.orderquantity,
                    rcu: userData.name
                }

                const res = await API.POST("ProductOrderDetails", orderdetailsdata);
                var msg = res.message || res.Response;
                log("Product Order Details Response :", msg);
            }

            let paymentResult = null;
            if (paymentMethod === "ONLINE") {
                setLoading(false);
                try {
                    paymentResult = await payWithRazorpay({
                        orderType: "GROCERY",
                        expectedAmount: total + data.tax + deliveryfeeValue,
                        orderId: ProductOrderid,
                        userData,
                        description: `Dear Basket order ${ProductOrderid}`,
                    });
                } catch (paymentError) {
                    log(paymentError.message, "ERROR");

                    if (paymentError.stage === "already-paid") {
                        await Storage.removeData(pendingOrderKey);
                        Toaster.successtop("Payment already completed for this order.");
                        dispatch(clearNormalCart());
                        navigation.navigate("MyOrdersScreen");
                        return;
                    }

                    if (paymentError.stage === "checkout" && Number(paymentError.cause?.code) === 2) {
                        try {
                            await API.PUT("ProductOrder/cancel", {
                                productorderid: ProductOrderid,
                                ordercalcelledby: userData.name,
                                ordercancelledreason: "Online payment not completed",
                                luu: userData.name,
                            });
                        } catch (cancelError) {
                            Alert.alert("Order status unconfirmed", "Check My Orders before paying again.");
                            return;
                        }

                        await Storage.removeData(pendingOrderKey);

                        Alert.alert("Checkout closed", paymentError.message || "Check My Orders before paying again.");
                        return;
                    }

                    Alert.alert(paymentError.stage === "create" ? "Payment unavailable" : "Payment unconfirmed",
                        paymentError.stage === "create" ? paymentError.message : "Check My Orders before paying again.", [
                        { text: "Check My Orders", onPress: () => navigation.navigate("MyOrdersScreen") },
                    ]);
                    return;
                }
            }

            const stockWarning = paymentResult?.verification?.warning;
            if (stockWarning) {
                await Storage.removeData(pendingOrderKey);
                Toaster.infotop(
                    stockWarning.message ||
                        "Payment received. Our team will contact you about stock availability."
                );
                dispatch(clearNormalCart());
                navigation.navigate("MyOrdersScreen");
                return;
            }

            Toaster.successtop(
                paymentMethod === "ONLINE" ? "Payment successful. Order placed!" : "Order Created Successfully"
            );
            await Storage.removeData(pendingOrderKey);
            dispatch(clearNormalCart());
            navigation.navigate("MyOrdersScreen");
        } catch (error) {
            log(error.message, "ERROR");
            Toaster.errortop(getUserFacingErrorMessage(error, "Error creating order"));
        } finally {
            setLoading(false);
            checkoutInProgress.current = false;
            setIsPlacingOrder(false);

        }
    };

    // Progress Indicator Component
    const ProgressIndicator = () => (
        <View className="flex-row items-center justify-center mb-6 px-4">
            <View className="flex-1 items-center">
                <View className={`w-8 h-8 rounded-full flex items-center justify-center ${currentSection >= 1 ? 'bg-blue-600' : 'bg-gray-300'}`}>
                    <Text className={`font-bold ${currentSection >= 1 ? 'text-white' : 'text-gray-600'}`}>1</Text>
                </View>
                <Text className="mt-2 text-xs font-medium">Products</Text>
            </View>

            <View className="flex-1 h-1 mx-2">
                <View className={`h-1 ${currentSection >= 2 ? 'bg-blue-600' : 'bg-gray-300'}`}></View>
            </View>

            <View className="flex-1 items-center">
                <View className={`w-8 h-8 rounded-full flex items-center justify-center ${currentSection >= 2 ? 'bg-blue-600' : 'bg-gray-300'}`}>
                    <Text className={`font-bold ${currentSection >= 2 ? 'text-white' : 'text-gray-600'}`}>2</Text>
                </View>
                <Text className="mt-2 text-xs font-medium">Order Details</Text>
            </View>

            <View className="flex-1 h-1 mx-2">
                <View className={`h-1 ${currentSection >= 3 ? 'bg-blue-600' : 'bg-gray-300'}`}></View>
            </View>

            <View className="flex-1 items-center">
                <View className={`w-8 h-8 rounded-full flex items-center justify-center ${currentSection >= 3 ? 'bg-blue-600' : 'bg-gray-300'}`}>
                    <Text className={`font-bold ${currentSection >= 3 ? 'text-white' : 'text-gray-600'}`}>3</Text>
                </View>
                <Text className="mt-2 text-xs font-medium">Location</Text>
            </View>
        </View>
    );

    return (
        <>
            {/* Progress Bar */}


            {/* Section 1: Ordered Product Details */}
            {( currentSection === 1) && (
                <ScrollView className="flex-1">
                    <View className="p-3 flex-row items-center">
                        <Ionicons
                            onPress={() => navigation.goBack()}
                            name="arrow-back"
                            size={30}
                            color="black"
                        />
                        <Text className="text-lg font-semibold ml-1">
                            Review Your Order
                        </Text>
                    </View>

                    <View className="mt-4 px-3">
                        <Text className="text-lg font-bold">Ordered Products</Text>
                        <View className="mt-3">
                            <CartScreen
                                cart={cart}
                                favorites={favorites}
                                onToggleFavorite={toggleFavorite}
                            />
                        </View>
                    </View>

                    <View className="h-20"></View>
                </ScrollView>
            )}

            {/* Section 2: Order Details with Delivery Options */}
            {currentSection === 2 && (
                <ScrollView className="flex-1">
                    <View className="p-3 flex-row items-center">
                        <Ionicons
                            onPress={() => setCurrentSection(1)}
                            name="arrow-back"
                            size={30}
                            color="black"
                        />
                        <Text className="text-lg font-semibold ml-1">
                            Order Summary
                        </Text>
                    </View>

                    <View className="mt-5 mx-3">
                        <Text className="text-lg font-bold">Order Summary</Text>
                        <View className="bg-white rounded-lg p-3 mt-4">
                            <View className="flex-row items-center justify-between">
                                <Text className="text-base font-normal">
                                    Item Total
                                </Text>
                                <Text className="text-base font-normal">
                                     {formatRupees(total)}
                                </Text>
                            </View>

                            <View className="flex-row items-center justify-between mt-3">
                                <Text className="text-base font-normal">
                                    Delivery Fee
                                </Text>
                                <Text className="text-base font-bold text-orange-500">
                                     {authoritativeDeliveryCharge === 0 ? "FREE" : formatRupees(authoritativeDeliveryCharge)}
                                </Text>
                            </View>

                            <View className="flex-row items-center justify-between mt-3">
                                <Text className="text-base font-normal">
                                    Taxes & Charges
                                </Text>
                                <Text className="text-base font-bold text-orange-500">
                                     {`${formatCurrency(taxpercentage)}% - ${formatRupees(authoritativeTax)}`}
                                </Text>
                            </View>

                            <View className="border-t border-gray-300 h-px mt-3"></View>

                            <View className="flex-row items-center justify-between mt-2">
                                <Text className="text-lg font-bold text-black">
                                    To Pay
                                </Text>
                                <Text className="text-lg font-bold">
                                     {formatRupees(total + authoritativeTax + authoritativeDeliveryCharge)}
                                </Text>
                            </View>

                            {/* Delivery Options Section */}
                            <View className="mt-6">
                                <PaymentMethodSelector
                                    value={paymentMethod}
                                    onChange={setPaymentMethod}
                                    accent="blue"
                                />
                            </View>

                            <View className="mt-6">
                                <Text className="text-lg font-bold mb-1">
                                    Select Delivery Option
                                </Text>
                                <Text className="text-xs text-gray-500 mb-3">
                                    Choose how this cart should reach you.
                                </Text>

                                <View className="mb-3">
                                    {!fastDeliveryEnabled && !canUseDailyMilkGrocery ? (
                                        <View className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                                            <Text className="text-sm font-bold text-amber-800">
                                                Delivery options are currently unavailable.
                                            </Text>
                                            <Text className="text-xs text-amber-700 mt-1">
                                                Please try again later or contact support.
                                            </Text>
                                        </View>
                                    ) : deliveryOption === 1 && fastDeliveryEnabled ? (
                                            <>
                                                <TouchableOpacity
                                                    className="rounded-xl p-4 mb-3 border-2 bg-blue-50 border-blue-500"
                                                    activeOpacity={0.88}
                                                    onPress={() => {
                                                        setDeliveryOption(1);
                                                        setdeliveryfee(NORMAL_DELIVERY_CHARGE);
                                                    }}
                                                >
                                                    <View className="flex-row items-center">
                                                        <View className="w-12 h-12 rounded-full items-center justify-center mr-3 bg-blue-600">
                                                            <Ionicons name="flash-outline" size={24} color="#ffffff" />
                                                        </View>

                                                        <View className="flex-1">
                                                            <View className="flex-row items-center justify-between">
                                                                <Text className="text-base font-bold text-gray-900">
                                                                    Fast Delivery
                                                                </Text>
                                                                <Text className="text-sm font-bold text-blue-600">
                                                                     {formatRupees(NORMAL_DELIVERY_CHARGE)}
                                                                </Text>
                                                            </View>
                                                            <Text className="text-xs text-gray-500 mt-1">
                                                                Send this order separately with faster delivery.
                                                            </Text>
                                                        </View>

                                                        <View className="w-6 h-6 rounded-full ml-3 items-center justify-center border bg-blue-600 border-blue-600">
                                                            <Ionicons name="checkmark" size={15} color="#ffffff" />
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>

                                                {canUseDailyMilkGrocery && (
                                                    <TouchableOpacity
                                                        className="rounded-xl px-4 py-3 border border-green-200 bg-green-50 flex-row items-center justify-between"
                                                        activeOpacity={0.88}
                                                        onPress={() => {
                                                            setDeliveryOption(2);
                                                            setdeliveryfee("FREE");
                                                        }}
                                                    >
                                                        <View className="flex-row items-center flex-1">
                                                            <View className="w-9 h-9 rounded-full items-center justify-center mr-3 bg-green-100">
                                                                <Ionicons name="leaf-outline" size={20} color="#16a34a" />
                                                            </View>
                                                            <View className="flex-1">
                                                                <Text className="text-sm font-bold text-gray-900">
                                                                    Show Karava paal Option
                                                                </Text>
                                                                <Text className="text-xs text-green-700 mt-0.5">
                                                                    Combine with Karava paal delivery for FREE
                                                                </Text>
                                                            </View>
                                                        </View>
                                                        <Ionicons name="chevron-forward" size={18} color="#16a34a" />
                                                    </TouchableOpacity>
                                                )}
                                            </>
                                        ) : canUseDailyMilkGrocery ? (
                                            <>
                                                <TouchableOpacity
                                                    className="rounded-xl p-4 mb-3 border-2 bg-green-50 border-green-500"
                                                    activeOpacity={0.88}
                                                    onPress={() => {
                                                        setDeliveryOption(2);
                                                        setdeliveryfee("FREE");
                                                    }}
                                                >
                                                    <View className="flex-row items-center">
                                                        <View className="w-12 h-12 rounded-full items-center justify-center mr-3 bg-green-600">
                                                            <Ionicons name="leaf-outline" size={24} color="#ffffff" />
                                                        </View>

                                                        <View className="flex-1">
                                                            <View className="flex-row items-center justify-between">
                                                                <Text className="text-base font-bold text-gray-900">
                                                                    With Karava paal
                                                                </Text>
                                                                <Text className="text-sm font-bold text-green-600">
                                                                    FREE
                                                                </Text>
                                                            </View>
                                                            <Text className="text-xs text-gray-500 mt-1">
                                                                Combine this order with your Karava paal delivery route.
                                                            </Text>
                                                        </View>

                                                        <View className="w-6 h-6 rounded-full ml-3 items-center justify-center border bg-green-600 border-green-600">
                                                            <Ionicons name="checkmark" size={15} color="#ffffff" />
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>

                                                {fastDeliveryEnabled ? (
                                                    <TouchableOpacity
                                                        className="rounded-xl px-4 py-3 border border-blue-200 bg-blue-50 flex-row items-center justify-between"
                                                        activeOpacity={0.88}
                                                        onPress={() => {
                                                            setDeliveryOption(1);
                                                            setdeliveryfee(NORMAL_DELIVERY_CHARGE);
                                                        }}
                                                    >
                                                        <View className="flex-row items-center flex-1">
                                                            <View className="w-9 h-9 rounded-full items-center justify-center mr-3 bg-blue-100">
                                                                <Ionicons name="flash-outline" size={20} color="#2563eb" />
                                                            </View>
                                                            <View className="flex-1">
                                                                <Text className="text-sm font-bold text-gray-900">
                                                                    Switch to Fast Delivery
                                                                </Text>
                                                                <Text className="text-xs text-blue-700 mt-0.5">
                                                                     Send separately for {formatRupees(NORMAL_DELIVERY_CHARGE)}
                                                                </Text>
                                                            </View>
                                                        </View>
                                                        <Ionicons name="chevron-forward" size={18} color="#2563eb" />
                                                    </TouchableOpacity>
                                                ) : null}
                                            </>
                                        ) : null}
                                </View>
                            </View>
                        </View>
                    </View>

                    <View className="h-20"></View>
                </ScrollView>
            )}

            {/* Section 3: Location Details */}
            {currentSection === 3 && (
                <ScrollView className="flex-1">
                    <View className="p-3 flex-row items-center">
                        <Ionicons
                            onPress={() => setCurrentSection(2)}
                            name="arrow-back"
                            size={30}
                            color="black"
                        />
                        <Text className="text-lg font-semibold ml-1">
                            Delivery Details
                        </Text>
                    </View>

                    <View className="mt-5 mx-3">
                        <Text className="text-lg font-bold">
                            Delivery Information
                        </Text>
                        <View className="bg-white rounded-lg p-3 mt-4">
                            {/* Address */}
                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">Address</Text>
                                <TextInput
                                    ref={addressRef}
                                    value={address}
                                    onChangeText={setAddress}
                                    placeholder="Enter your address"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                    returnKeyType="next"
                                    onSubmitEditing={() => cityRef.current?.focus()}
                                />
                            </View>

                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">City</Text>
                                <TextInput
                                    ref={cityRef}
                                    value={city}
                                    onChangeText={setCity}
                                    placeholder="Enter your city"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                    returnKeyType="next"
                                    onSubmitEditing={() => stateRef.current?.focus()}
                                />
                            </View>

                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">State</Text>
                                <TextInput
                                    ref={stateRef}
                                    value={state}
                                    onChangeText={setState}
                                    placeholder="Enter your state"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                    returnKeyType="next"
                                    onSubmitEditing={() => postalCodeRef.current?.focus()}
                                />
                            </View>

                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">
                                    Postal Code
                                </Text>
                                <TextInput
                                    ref={postalCodeRef}
                                    value={postalcode}
                                    onChangeText={setPostalcode}
                                    placeholder="Enter your postal code"
                                    keyboardType="number-pad"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                    returnKeyType="next"
                                />
                            </View>

                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">
                                    Latitude
                                </Text>
                                <TextInput
                                    value={latitude !== null && latitude !== undefined ? latitude.toString() : ""}
                                    onChangeText={setLatitude}
                                    placeholder="Enter or paste your Latitude"
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                />
                            </View>

                            <View className="mb-4">
                                <Text className="font-semibold text-gray-700">
                                    Longitude
                                </Text>
                                <TextInput
                                    value={longitude !== null && longitude !== undefined ? longitude.toString() : ""}
                                    onChangeText={setLongitude}
                                    placeholder="Enter or paste your Longitude"
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                />
                            </View>

                            <View className="mb-6">
                                <TouchableOpacity
                                    onPress={ForceGetLocation}
                                    className="bg-orange-400 py-3 rounded-lg"
                                >
                                    <Text className="text-white text-center text-xl font-semibold">
                                        Fetch Current Location
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>

                    <View className="h-20"></View>
                </ScrollView>
            )}

            {/* Bottom Navigation Buttons */}
            <View className="flex-row items-center justify-between bg-white p-5 border-t border-gray-200">
                {currentSection > 1 && (
                    <TouchableOpacity
                        onPress={handlePrevious}
                        className="border border-gray-300 rounded-lg px-6 py-3"
                    >
                        <Text className="text-gray-600 font-medium">Previous</Text>
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    onPress={handleNext}
                    disabled={isPlacingOrder}
                    className={`flex-1 ml-4 py-3 rounded-lg ${currentSection === 3 ? 'bg-green-600' : 'bg-blue-600'}`}
                >
                    <Text className="text-white text-center font-medium text-lg">


                        {isPlacingOrder
                            ? "Placing Order..."
                            : currentSection === 3
                                ? "Place Order"
                                : "Next"}
                    </Text>
                </TouchableOpacity>
            </View>
        </>
    );
};

export default ViewCartScreen;

const styles = StyleSheet.create({});
