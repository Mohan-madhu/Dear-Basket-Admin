import { navigationRef } from "./AuthNavigationService";
import { Config } from "../../config";
import AsyncStorage from "@react-native-async-storage/async-storage";

var BASE_URL = Config.API_URL;
var DEAR_KITCHEN_BASE_URL = Config.DEAR_KITCHEN_API_URL;
 //BASE_URL = "http://192.168.73.97/API/DEARBASKET";
//BASE_URL = "http://192.168.1.4rrrr/API/DEARBASKET";

const BASE_HEADERS = {
  Accept: "application/json",
};
const AUTH_TOKEN_KEY = "ACCESS_TOKEN";
const SAFE_READ_RETRY_ATTEMPTS = 2;
const RETRY_DELAYS_MS = [350, 900];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A request which may have reached the server must never be replayed for a
// mutation.  Only idempotent reads are eligible for transport recovery.
const isRecoverableTransportError = (error) => {
  const status = Number(error?.status || error?.response?.status);
  if (status === 408 || status === 429 || status >= 500) return true;
  return !status && /network|fetch|timed out|timeout|abort|offline|connect/i.test(
    String(error?.message || error || "")
  );
};

export const isRecoverableRequestError = (error) =>
  Boolean(error?.recoverable || error?.retryable);

const readAccessToken = async () => {
  const raw = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return raw;
  }
};

const buildHeaders = async () => {
  const token = await readAccessToken();
  return {
    ...BASE_HEADERS,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const API_CACHE_PREFIX = "api_get_cache:";
const API_CACHE_INDEX_KEY = "api_get_cache:index";
const MAX_CACHE_BYTES = 250 * 1024;
const CACHE_BYPASS_PATTERNS = [
  /ProductOrder\/pending_orders_with_dailymilk/i,
  /ProductOrder\/all-combined/i,
  /DailyMilkProducts/i,
  /DailyMilkStatus\/Dashboard/i,
  /DailyMilkStatus\/DailyMilkAccountsDashboard/i,
  /DailyMilkRegistration\/CheckUserForRegistration/i,
  /DailyMilkRegistration\/cancellation-/i,
  /DailyMilkBooking\/UserBookings/i,
  /DearKitchen\/Orders/i,
];
const cacheListeners = new Set();

export const getUserFacingErrorMessage = (
  error,
  fallback = "Unable to complete the request. Please try again."
) => {
  const rawMessage = String(
    typeof error === "string" ? error : error?.message || ""
  ).trim();

  if (!rawMessage) return fallback;

  if (
    /server returned non-json response/i.test(rawMessage) ||
    /api error \(\d+\) for\s+(get|post|put|delete|patch)/i.test(rawMessage) ||
    /<!doctype html|<html|cannot\s+(get|post|put|delete|patch)\s+\//i.test(rawMessage) ||
    /\b(get|post|put|delete|patch)\s+\/(?:backend\/)?api\//i.test(rawMessage)
  ) {
    return fallback;
  }

  const withoutApiPrefix = rawMessage.replace(
    /^(?:dearkitchen\s+)?api\s+(?:get|post|put|delete|patch)\s+https?:\/\/\S+\s+failed:\s*/i,
    ""
  );
  const withoutUrls = withoutApiPrefix
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\/(?:backend\/)?api\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return withoutUrls || fallback;
};

const normalizeEndpoint = (endpoint) => String(endpoint || "").replace(/^\/+/, "");

const buildCacheKey = (baseUrl, endpoint) =>
  `${API_CACHE_PREFIX}${baseUrl}/${normalizeEndpoint(endpoint)}`;

const shouldBypassGetCache = (endpoint) => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  return CACHE_BYPASS_PATTERNS.some((pattern) => pattern.test(normalizedEndpoint));
};

const isStorageFullError = (error) =>
  /SQLITE_FULL|database or disk is full|quota/i.test(String(error?.message || error || ""));

const notifyCacheListeners = (event) => {
  cacheListeners.forEach((listener) => {
    try {
      listener(event);
    } catch (error) {
      console.error("API cache listener error:", error);
    }
  });
};

export const subscribeApiCache = (listener) => {
  cacheListeners.add(listener);
  return () => cacheListeners.delete(listener);
};

const readCachedGet = async (cacheKey) => {
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    return cached ? JSON.parse(cached)?.data ?? null : null;
  } catch (error) {
    console.error("API cache read error:", error);
    return null;
  }
};

const rememberCacheKey = async (cacheKey) => {
  try {
    const raw = await AsyncStorage.getItem(API_CACHE_INDEX_KEY);
    const keys = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(keys) || keys.includes(cacheKey)) return;
    const nextKeys = [...keys, cacheKey].slice(-80);
    await AsyncStorage.setItem(API_CACHE_INDEX_KEY, JSON.stringify(nextKeys));
  } catch (error) {
    console.error("API cache index error:", error);
  }
};

const forgetCacheKey = async (cacheKey) => {
  try {
    await AsyncStorage.removeItem(cacheKey);
    const raw = await AsyncStorage.getItem(API_CACHE_INDEX_KEY);
    const keys = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(keys)) return;
    await AsyncStorage.setItem(
      API_CACHE_INDEX_KEY,
      JSON.stringify(keys.filter((key) => key !== cacheKey))
    );
  } catch (error) {
    console.error("API cache forget error:", error);
  }
};

const writeCachedGet = async ({ cacheKey, baseUrl, endpoint, data }) => {
  try {
    const payload = JSON.stringify({
      data,
      baseUrl,
      endpoint: normalizeEndpoint(endpoint),
      cachedAt: new Date().toISOString(),
    });

    if (payload.length > MAX_CACHE_BYTES) {
      return;
    }

    await AsyncStorage.setItem(
      cacheKey,
      payload
    );
    await rememberCacheKey(cacheKey);
    notifyCacheListeners({ cacheKey, baseUrl, endpoint: normalizeEndpoint(endpoint), data });
  } catch (error) {
    if (isStorageFullError(error)) {
      await clearApiGetCache();
      console.warn("API GET cache cleared because device cache storage was full.");
      return;
    }
    console.error("API cache write error:", error);
  }
};

export const clearApiGetCache = async () => {
  try {
    const raw = await AsyncStorage.getItem(API_CACHE_INDEX_KEY);
    const keys = raw ? JSON.parse(raw) : [];
    if (Array.isArray(keys) && keys.length > 0) {
      await AsyncStorage.multiRemove(keys);
    }
    await AsyncStorage.removeItem(API_CACHE_INDEX_KEY);
  } catch (error) {
    console.error("API cache clear error:", error);
  }
};

const fetchWithTimeout = async (url, options, timeout = 60000) => {
  const method = String(options?.method || "GET").toUpperCase();
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const requestOptions = {
    ...options,
    headers: { ...(options?.headers || {}) },
    ...(controller ? { signal: controller.signal } : {}),
  };
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller?.abort();
      const error = new Error("Request timed out");
      error.code = "ETIMEDOUT";
      reject(error);
    }, timeout);
  });

  try {
    const { response, raw } = await Promise.race([
      (async () => {
        const response = await fetch(url, requestOptions);
        if (response.status === 401 && options.headers?.Authorization) {
          const token = await readAccessToken();
          if (token && options.headers.Authorization === `Bearer ${token}`) {
            await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, "USER", "USERID", "ROLE", "DATA"]);
            await clearApiGetCache();
            if (navigationRef.isReady()) {
              navigationRef.resetRoot({ index: 0, routes: [{ name: "Login" }] });
            }
          }
          const error = new Error("Your session expired. Please sign in again.");
          error.status = 401;
          throw error;
        }
        return { response, raw: await response.text() };
      })(),
      timeoutPromise,
    ]);
    const contentType = response.headers?.get?.("content-type") || "";
    const isJsonLike =
      contentType.toLowerCase().includes("application/json") ||
      raw.trim().startsWith("{") ||
      raw.trim().startsWith("[");

    let data = null;
    if (isJsonLike) {
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        try {
          // Some responses contain illegal control chars (U+0000..U+001F) inside strings.
          // Strip them as a recovery fallback so clients don't crash on otherwise-valid payloads.
          const sanitized = (raw || "").replace(/[\u0000-\u0019]/g, "");
          data = sanitized ? JSON.parse(sanitized) : {};
        } catch {
          throw new Error("Invalid JSON response from server.");
        }
      }
    } else {
      const snippet = (raw || "").replace(/\s+/g, " ").slice(0, 160);
      throw new Error(
        `Server returned non-JSON response (${response.status}) for ${options?.method || "GET"} ${url}. ${snippet || "No response body"}`
      );
    }

    if (!response.ok) {
      const error = new Error(
        data.Message ||
          data.message ||
          data.error ||
          `API Error (${response.status}) for ${options?.method || "GET"} ${url}`
      );
      error.status = response.status;
      throw error;
    }

    return data;
  } catch (error) {
    console.log("API request failed:", {
      method: options?.method || "GET",
      url,
      message: error?.message || "Unknown error",
    });
    const mutationUncertain = method !== "GET" && isRecoverableTransportError(error);
    const safeError = new Error(
      mutationUncertain
        ? "Connection lost while saving. Refresh to verify the result before trying again."
        : getUserFacingErrorMessage(error)
    );
    safeError.status = error?.status;
    safeError.mutationUncertain = mutationUncertain;
    safeError.recoverable = isRecoverableTransportError(error);
    throw safeError;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const apiRequest = async (endpoint, method = "GET", body = null) => {
  const options = { method, headers: await buildHeaders() };

  if (body) {
    options.body = JSON.stringify(body);
    options.headers = { ...options.headers, "Content-Type": "application/json" };
  }

  try {
    // Never log request options: POST bodies can contain passwords, tokens,
    // addresses, or payment data.
    if (__DEV__) console.log("Endpoint : ", `${BASE_URL}/${endpoint}`, method);
    const milkReport = method === "GET" && [
      "DailyMilkBooking", "DailyMilkStatus/DailyMilkAccountsDashboard",
    ].includes(normalizeEndpoint(endpoint));
    const attempts = method === "GET" ? (milkReport ? 2 : SAFE_READ_RETRY_ATTEMPTS + 1) : 1;
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await fetchWithTimeout(`${BASE_URL}/${endpoint}`, options, milkReport ? 30000 : 15000);
      } catch (error) {
        lastError = error;
        if (attempt >= attempts - 1 || !isRecoverableTransportError(error)) break;
        await wait(milkReport ? 750 : RETRY_DELAYS_MS[attempt] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
        const headers = await buildHeaders();
        if (headers.Authorization !== options.headers.Authorization) throw error;
      }
    }
    throw lastError;

  } catch (error) {
    console.log("API request details:", {
      method,
      endpoint,
      message: error?.message || "Unknown error",
    });
    const mutationUncertain = Boolean(error?.mutationUncertain);
    const safeError = new Error(getUserFacingErrorMessage(error));
    Object.assign(safeError, {
      status: error?.status,
      recoverable: Boolean(error?.recoverable),
      // Consumers may offer a Retry button for reads. Mutations intentionally
      // expose no retry callback because the server may already have applied it.
      mutationUncertain,
    });
    throw safeError;
  }
};

const cachedApiGetRequest = async (baseUrl, endpoint, requestFn) => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  if (shouldBypassGetCache(normalizedEndpoint)) {
    await forgetCacheKey(buildCacheKey(baseUrl, normalizedEndpoint));
    return requestFn(normalizedEndpoint);
  }

  const cacheKey = buildCacheKey(baseUrl, normalizedEndpoint);
  const cached = await readCachedGet(cacheKey);

  if (cached) {
    requestFn(normalizedEndpoint)
      .then((fresh) =>
        writeCachedGet({
          cacheKey,
          baseUrl,
          endpoint: normalizedEndpoint,
          data: fresh,
        })
      )
      .catch((error) => {
        console.warn(
          `Background refresh failed for ${baseUrl}/${normalizedEndpoint}:`,
          error?.message || error
        );
      });

    return cached;
  }

  const fresh = await requestFn(normalizedEndpoint);
  await writeCachedGet({ cacheKey, baseUrl, endpoint: normalizedEndpoint, data: fresh });
  return fresh;
};

const freshApiGetRequest = async (baseUrl, endpoint, requestFn) => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  if (shouldBypassGetCache(normalizedEndpoint)) {
    await forgetCacheKey(buildCacheKey(baseUrl, normalizedEndpoint));
    return requestFn(normalizedEndpoint);
  }

  const cacheKey = buildCacheKey(baseUrl, normalizedEndpoint);
  const fresh = await requestFn(normalizedEndpoint);
  await writeCachedGet({ cacheKey, baseUrl, endpoint: normalizedEndpoint, data: fresh });
  return fresh;
};

const kitchenApiRequest = async (endpoint, method = "GET", body = null) => {
  const options = { method, headers: await buildHeaders() };

  if (body) {
    options.body = JSON.stringify(body);
    options.headers = { ...options.headers, "Content-Type": "application/json" };
  }

  try {
    //console.log("DearKitchen Endpoint : ", `${DEAR_KITCHEN_BASE_URL}/${endpoint}`, options);
    const attempts = method === "GET" ? SAFE_READ_RETRY_ATTEMPTS + 1 : 1;
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await fetchWithTimeout(`${DEAR_KITCHEN_BASE_URL}/${endpoint}`, options, 15000);
      } catch (error) {
        lastError = error;
        if (attempt >= attempts - 1 || !isRecoverableTransportError(error)) break;
        await wait(RETRY_DELAYS_MS[attempt] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
      }
    }
    throw lastError;
  } catch (error) {
    console.log("DearKitchen API request details:", {
      method,
      endpoint,
      message: error?.message || "Unknown error",
    });
    const mutationUncertain = method !== "GET" && isRecoverableTransportError(error);
    const safeError = new Error(
      mutationUncertain
        ? "Connection lost while saving. Refresh to verify the result before trying again."
        : getUserFacingErrorMessage(error)
    );
    Object.assign(safeError, {
      status: error?.status,
      recoverable: Boolean(error?.recoverable),
      mutationUncertain,
    });
    throw safeError;
  }
};

const writeApiRequest = async (endpoint, method, body, requestFn) => {
  const result = await requestFn(endpoint, method, body);
  await clearApiGetCache();
  return result;
};

// ✅ Function to handle file uploads using FormData
const uploadFile = async (endpoint, file, extraData = {}) => {
  const formData = new FormData();

   Object.keys(extraData).forEach((key) => {
    formData.append(key, extraData[key]);
  });
  // Append file
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  });

  // Append additional data (e.g., folder path)
 

  const options = {
    method: "POST",
    body: formData,
    headers: {
      ...(await buildHeaders()),
      // ⚠️ Do NOT set "Content-Type" manually; let the client set the multipart boundary.
    },
  };

  try {
    const result = await fetchWithTimeout(`${BASE_URL}/${endpoint}`, options, 20000); // Increased timeout for file upload
    await clearApiGetCache();
    return result;
  } catch (error) {
    console.log("File upload failed:", error?.message || error);
    const safeError = new Error(
      isRecoverableTransportError(error)
        ? "Connection lost while uploading. Refresh to verify the upload before trying again."
        : getUserFacingErrorMessage(error, "File upload failed. Please try again.")
    );
    safeError.status = error?.status;
    safeError.mutationUncertain = isRecoverableTransportError(error);
    throw safeError;
  }
};

// Exporting individual methods for direct usage
export const API = {
  GET: (endpoint) => cachedApiGetRequest(BASE_URL, endpoint, (nextEndpoint) => apiRequest(nextEndpoint, "GET")),
  GET_FRESH: (endpoint) => freshApiGetRequest(BASE_URL, endpoint, (nextEndpoint) => apiRequest(nextEndpoint, "GET")),
  GETBYID: (endpoint, id) => cachedApiGetRequest(BASE_URL, `${endpoint}/${id}`, (nextEndpoint) => apiRequest(nextEndpoint, "GET")),
  POST: (endpoint, body) => writeApiRequest(endpoint, "POST", body, apiRequest),
  PUT: (endpoint, body) => writeApiRequest(endpoint, "PUT", body, apiRequest),
  DELETE: (endpoint, body) => writeApiRequest(endpoint, "DELETE", body, apiRequest),
  UPLOAD: (endpoint, file, extraData) => uploadFile(endpoint, file, extraData), // 📌 Added Upload API
  CLEAR_CACHE: clearApiGetCache,
};

export const DearKitchenAPI = {
  GET: (endpoint) => cachedApiGetRequest(DEAR_KITCHEN_BASE_URL, endpoint, (nextEndpoint) => kitchenApiRequest(nextEndpoint, "GET")),
  GET_FRESH: (endpoint) => freshApiGetRequest(DEAR_KITCHEN_BASE_URL, endpoint, (nextEndpoint) => kitchenApiRequest(nextEndpoint, "GET")),
  POST: (endpoint, body) => writeApiRequest(endpoint, "POST", body, kitchenApiRequest),
  PUT: (endpoint, body) => writeApiRequest(endpoint, "PUT", body, kitchenApiRequest),
  DELETE: (endpoint, body) => writeApiRequest(endpoint, "DELETE", body, kitchenApiRequest),
  CLEAR_CACHE: clearApiGetCache,
};
