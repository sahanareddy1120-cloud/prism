import { defineConfig } from "vite";
import { resolve } from "path";
import { fileURLToPath } from "url";

const rootDir = fileURLToPath(
  new URL(".", import.meta.url)
);

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,

    rollupOptions: {
      input: {
        background: resolve(
          rootDir,
          "src/background.ts"
        ),

        content: resolve(
          rootDir,
          "src/content.ts"
        ),

        popup: resolve(
          rootDir,
          "src/popup/popup.html"
        )
      },

      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "popup") {
            return "popup/popup.js";
          }

          return "[name].js";
        }
      }
    }
  }
});