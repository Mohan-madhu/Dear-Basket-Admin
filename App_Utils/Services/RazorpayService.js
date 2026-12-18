import { API, getUserFacingErrorMessage } from "./APIService";

const unwrap = (response) => response?.Response ?? response;

export class PaymentError extends Error {
  constructor(message, stage, cause) {
    super(message);
    this.name = "PaymentError";
    this.stage = stage; // "create" | "already-paid" | "checkout" | "verify"
    this.cause = cause;
  }
}

let RazorpayCheckoutModule = null;

const getRazorpayCheckout = () => {
  if (!RazorpayCheckoutModule) {
    try {
      // Lazy require so Expo Go / older builds can still open the rest of the app.
      // Online payments require a native rebuild with react-native-razorpay.
      RazorpayCheckoutModule =
        require("react-native-razorpay").default || require("react-native-razorpay");
    } catch (error) {
      throw new PaymentError(
        "Online payments need the latest app build. Please update the app and try again.",
        "create",
        error
      );
    }
  }

  return RazorpayCheckoutModule;
};

/**
 * Opens Razorpay Checkout for an existing Dear-Basket order and verifies the result.
 *
 * orderType: "GROCERY" | "DK"
 * orderId:   internal order id (productorderid or Dear Kitchen orderid)
 */
export async function payWithRazorpay({ orderType, orderId, userData, description, expectedAmount }) {
  let createdOrder;
  const isDailyMilkBalance = orderType === "DAILYMILK_BALANCE";
  const createOrderPath = isDailyMilkBalance
    ? "Payment/dailymilk-balance/create-order"
    : "Payment/create-order";
  const createOrderPayload = isDailyMilkBalance
    ? { bookingId: orderId, userId: userData?.transid || userData?.userid || userData?.id || null }
    : {
        orderType,
        orderId,
        userId: userData?.transid || userData?.userid || userData?.id || null,
      };

  try {
    const createResponse = await API.POST(createOrderPath, createOrderPayload);
    createdOrder = unwrap(createResponse);
  } catch (error) {
    const message = getUserFacingErrorMessage(
      error,
      "Unable to start the payment. Please try again."
    );
    const stage = /already paid/i.test(String(error?.message || ""))
      ? "already-paid"
      : "create";
    throw new PaymentError(message, stage, error);
  }

  if (expectedAmount != null && Number(createdOrder?.amount) !== Math.round(expectedAmount * 100)) {
    throw new PaymentError("The total changed. Review your cart before paying.", "create");
  }

  if (!createdOrder?.razorpayOrderId || !createdOrder?.keyId) {
    throw new PaymentError("Payment could not be started. Please try again.", "create");
  }

  const checkout = getRazorpayCheckout();
  let checkoutResult;

  try {
    checkoutResult = await checkout.open({
      key: createdOrder.keyId,
      amount: createdOrder.amount,
      currency: createdOrder.currency || "INR",
      name: orderType === "DK" ? "Dear Kitchen" : "Dear Basket",
      description: description || "Order payment",
      order_id: createdOrder.razorpayOrderId,
      prefill: {
        name: userData?.name || userData?.username || "",
        contact: String(userData?.mobile || userData?.mobileno || userData?.phone || ""),
        email: userData?.email || "",
      },
      theme: { color: "#f97316" },
      retry: { enabled: true, max_count: 3 },
    });
  } catch (error) {
    const message =
      error?.description ||
      error?.message ||
      "Payment was cancelled. Your order has not been charged.";
    throw new PaymentError(message, "checkout", error);
  }

  try {
    const verifyResponse = await API.POST(
      isDailyMilkBalance ? "Payment/dailymilk-balance/verify" : "Payment/verify",
      isDailyMilkBalance
        ? {
            bookingId: orderId,
            userId: userData?.transid || userData?.userid || userData?.id || null,
            razorpay_order_id: checkoutResult?.razorpay_order_id,
            razorpay_payment_id: checkoutResult?.razorpay_payment_id,
            razorpay_signature: checkoutResult?.razorpay_signature,
          }
        : {
            orderType,
            orderId,
            razorpay_order_id: checkoutResult?.razorpay_order_id,
            razorpay_payment_id: checkoutResult?.razorpay_payment_id,
            razorpay_signature: checkoutResult?.razorpay_signature,
          }
    );
    const verification = unwrap(verifyResponse);

    if (verification?.success !== true) {
      throw new Error(verification?.message || "Payment verification failed.");
    }

    return { checkout: checkoutResult, verification };
  } catch (error) {
    throw new PaymentError(
      "We couldn’t confirm your payment. Check My Orders and your payment history before paying again.",
      "verify",
      error
    );
  }
}

export async function payDailyMilkDeposit({ registration, userData }) {
  let createdOrder;
  try {
    const response = await API.POST("Payment/dailymilk-deposit/create-order", { registration });
    createdOrder = unwrap(response);
  } catch (error) {
    throw new PaymentError(
      getUserFacingErrorMessage(error, "Unable to start the security deposit payment."),
      "create",
      error
    );
  }
  if (!createdOrder?.depositId || !createdOrder?.razorpayOrderId || !createdOrder?.keyId) {
    throw new PaymentError("Security deposit payment could not be started.", "create");
  }

  let checkoutResult;
  try {
    checkoutResult = await getRazorpayCheckout().open({
      key: createdOrder.keyId,
      amount: createdOrder.amount,
      currency: createdOrder.currency || "INR",
      name: "Dear Basket",
      description: "Daily Milk refundable security deposit",
      order_id: createdOrder.razorpayOrderId,
      prefill: {
        name: registration?.name || userData?.name || "",
        contact: String(registration?.mobile || userData?.mobile || ""),
        email: userData?.email || "",
      },
      theme: { color: "#06b6d4" },
      retry: { enabled: true, max_count: 3 },
    });
  } catch (error) {
    throw new PaymentError(
      error?.description || error?.message || "Payment was cancelled. No registration was created.",
      "checkout",
      error
    );
  }

  try {
    const response = await API.POST("Payment/dailymilk-deposit/verify", {
      depositId: createdOrder.depositId,
      razorpay_order_id: checkoutResult?.razorpay_order_id,
      razorpay_payment_id: checkoutResult?.razorpay_payment_id,
      razorpay_signature: checkoutResult?.razorpay_signature,
    });
    const result = unwrap(response);
    if (result?.success !== true) throw new Error(result?.message || "Payment verification failed.");
    return result;
  } catch (error) {
    throw new PaymentError(
      "We couldn’t confirm your deposit. Refresh Daily Milk and check your payment history before paying again.",
      "verify",
      error
    );
  }
}
