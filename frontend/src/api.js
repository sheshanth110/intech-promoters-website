import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV
    ? `http://${window.location.hostname}:4000/api`
    : `${window.location.origin}/api`);

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

export function getErrorMessage(error) {
  if (error.response?.data?.error) return error.response.data.error;
  if (error.code === "ECONNABORTED") return "The request timed out. Please try again.";
  if (error.request) return "The service could not be reached. Check the API URL and your connection.";
  return error.message || "Something went wrong. Please try again.";
}
