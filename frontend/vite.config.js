import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Allow JSX syntax inside .js files under src/ so the project uses .js only
export default defineConfig({
  plugins: [react()],
  esbuild: {
    loader: "jsx",
    include: /src\/.*\.js$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        ".js": "jsx",
      },
    },
  },
});
