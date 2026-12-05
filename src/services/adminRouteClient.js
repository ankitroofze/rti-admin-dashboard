import { addApiConsoleLogging } from "./apiConsoleLogger";
import axios from "axios";
import { clearAuthSession, getAuthToken } from "./authSession";

const ADMIN_ROUTE_BASE_URL = import.meta.env.DEV
  ? "/rti-admin"
  : new URL("/rti-admin", import.meta.env.VITE_API_BASE_URL || "https://demo.bhartiyamahitiadhikar.com/api").href;

const adminRouteClient = axios.create({
  baseURL: ADMIN_ROUTE_BASE_URL,
  timeout: 12000,
  headers: {
    Accept: "application/json",
  },
});

addApiConsoleLogging(adminRouteClient);

adminRouteClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data && !(config.data instanceof FormData) && !config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

adminRouteClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if ([401, 419].includes(error.response?.status)) {
      clearAuthSession();
      if (window.location.pathname !== "/") {
        window.location.replace("/");
      }
    }
    return Promise.reject(error);
  }
);

export default adminRouteClient;
