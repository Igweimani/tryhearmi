import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    // Deduplicate packages that must only have a single instance.
    // @react-three/fiber bundles its own copies; this forces the app's versions.
    dedupe: ["react", "react-dom", "react-router-dom"],
  },
  optimizeDeps: {
    // Force Vite to pre-bundle these together, preventing split-chunk mismatches
    include: ["react", "react-dom", "react-router-dom"],
  },
}));
