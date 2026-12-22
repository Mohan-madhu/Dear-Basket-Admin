// Global Configuration
// To change the backend URL, modify only this file

// API selection is explicit so a QA build cannot accidentally use localhost.
// Put overrides in .env.local (ignored by git), never in this file. Expo exposes
// EXPO_PUBLIC_* values at bundle time; these values must not contain secrets.
const DEFAULT_BACKEND_BASE_URL = "https://git-pipeline.metatronhost.in/node";
const DEFAULT_API_BASE_URL = `${DEFAULT_BACKEND_BASE_URL}/API/DEARBASKET`;
const LOCAL_API_BASE =
  process.env.EXPO_PUBLIC_LOCAL_API_BASE_URL ||
  "http://localhost:15000/API/DEARBASKET";
const CONFIGURED_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const USE_LOCAL_API =
  __DEV__ && process.env.EXPO_PUBLIC_USE_LOCAL_API === "true";
const API_BASE_URL = USE_LOCAL_API
  ? LOCAL_API_BASE
  : CONFIGURED_API_BASE_URL || DEFAULT_API_BASE_URL;

export const Config = {
  // Backend API base URL (used for uploaded images)
   BASE_URL:
     process.env.EXPO_PUBLIC_BACKEND_BASE_URL?.trim() ||
     DEFAULT_BACKEND_BASE_URL,
   
  // API endpoint
  API_URL: API_BASE_URL,
  DEAR_KITCHEN_API_URL: USE_LOCAL_API
    ? `${LOCAL_API_BASE}/DearKitchen`
    : `${API_BASE_URL}/DearKitchen`,
   FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER: 50,
   NORMAL_DELIVERY_CHARGE: 20,
   NORMAL_DELIVERY_TAX_PERCENTAGE: 0,
   DEAR_KITCHEN_DELIVERY_CHARGE: 20,
   DEAR_KITCHEN_TAX_PERCENTAGE: 0,
   DAILY_MILK_DELIVERY_PROMISE: {
     Morning: {
       startHour: 7,
       startMinute: 0,
       endHour: 9,
       endMinute: 0,
        cutoffHour: 19,
       cutoffMinute: 30,
       deliveryOffsetBeforeCutoff: 1,
       deliveryOffsetAfterCutoff: 2,
     },
     Evening: {
       startHour: 18,
       startMinute: 0,
       endHour: 19,
       endMinute: 0,
       cutoffHour: 16,
       cutoffMinute: 30,
       deliveryOffsetBeforeCutoff: 0,
       deliveryOffsetAfterCutoff: 1,
     },
   },
};

// Helper function to build image URLs
export const getImageUrl = (imagePath) => {
  if (!imagePath) return null;
  if (imagePath.startsWith("http")) return imagePath;
  



  // Remove leading slashes and handle different path formats
  const cleanPath = imagePath.replace(/^\/+/, "")  //.replace("~/", "");
  
  // If path starts with ~/ or ./, slice first 2 characters
  const finalPath = imagePath.startsWith("~/") || imagePath.startsWith("./") 
    ? cleanPath.slice(2) 
    : cleanPath;
  
 
  return `${Config.BASE_URL}/${finalPath}`;
};
