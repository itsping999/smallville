import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const EMOJI_PATTERN = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;

function stripEmojiFromBundle(): Plugin {
  return {
    name: "strip-emoji-from-bundle",
    renderChunk(code) {
      const stripped = code.replace(EMOJI_PATTERN, "");
      return stripped === code ? null : { code: stripped, map: null };
    },
  };
}

export default defineConfig({
  plugins: [react(), stripEmojiFromBundle()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/static": "http://127.0.0.1:8000",
    },
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ["phaser"],
          "react-vendor": ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
