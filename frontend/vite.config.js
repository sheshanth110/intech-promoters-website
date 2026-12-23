import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: "0.0.0.0", port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return undefined;
          const packageName = id.split("/node_modules/").pop()?.split("/")[0];
          if (["react", "react-dom", "scheduler"].includes(packageName)) return "react-vendor";
          if (["react-router", "react-router-dom"].includes(packageName)) return "routing";
          if (["react-hook-form", "@hookform", "zod"].includes(packageName)) return "forms";
          if (packageName === "framer-motion") return "motion";
          if (packageName === "lucide-react") return "icons";
          if (["recharts", "d3-array", "d3-scale", "d3-shape", "d3-color", "d3-format", "d3-time", "d3-time-format", "victory-vendor"].includes(packageName)) return "charts";
          return undefined;
        },
      },
    },
  },
});
