import { createRoot } from "react-dom/client";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";
import { initHotelTracker } from "./tracking/hotel-tracker";
import { getAdminToken, purgeLegacyAdminToken } from "./lib/adminSession";

// Initialize privacy-first hotel visitor tracking
initHotelTracker();

// Immediately clear any legacy localStorage admin token from older sessions
purgeLegacyAdminToken();

// Configure API base URL
const isDev = import.meta.env.DEV;
setBaseUrl(isDev ? (import.meta.env.VITE_API_URL || "http://localhost:8080") : "");

// Configure Admin Authentication Token (strictly tab-scoped sessionStorage + expiry check)
setAuthTokenGetter(() => getAdminToken());

createRoot(document.getElementById("root")!).render(<App />);
