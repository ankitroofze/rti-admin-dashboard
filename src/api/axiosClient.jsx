import { addApiConsoleLogging } from "../services/apiConsoleLogger";
import axios from "axios";
import { clearAuthSession, getAuthToken } from "../services/authSession";

const API_BASE_URL = import.meta.env.DEV
  ? "/api/rti-admin"
  : `${(import.meta.env.VITE_API_BASE_URL || "https://demo.bhartiyamahitiadhikar.com/api").replace(/\/+$/, "")}/rti-admin`;

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

addApiConsoleLogging(axiosClient);

axiosClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    if (!config.headers["Content-Type"]) {
      delete config.headers["Content-Type"];
    }
  } else if (config.data && !config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if ([401, 419].includes(error.response?.status)) {
      clearAuthSession();
      if (window.location.pathname !== "/") {
        window.location.replace("/");
      }
    }
    if (error.response?.status === 409 && !error.response.data?.message) {
      error.response.data = {
        ...error.response.data,
        message: "This record already exists or conflicts with existing data.",
      };
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
