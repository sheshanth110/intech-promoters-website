import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV
    ? `http://${window.location.hostname}:4000/api`
    : "https://intech-promoters-api.onrender.com/api");

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.response.use((response) => {
  const contentType = response.headers["content-type"];
  if (typeof contentType === "string" && contentType.includes("text/html")) {
    const error = new Error("The API URL returned the website page instead of API data.");
    error.response = response;
    throw error;
  }
  return response;
});

export function getErrorMessage(error) {
  if (error.response?.headers?.["content-type"]?.includes("text/html")) {
    return "The API URL returned the website instead of the backend. Set VITE_API_URL to your Render API URL.";
  }
  if (error.response?.data?.error) return error.response.data.error;
  if (error.code === "ECONNABORTED") return "The request timed out. Please try again.";
  if (error.request) return "The service could not be reached. Check the API URL and your connection.";
  return error.message || "Something went wrong. Please try again.";
}
