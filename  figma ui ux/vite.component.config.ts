import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "propertyiq-document",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => html
          .replace("<!-- figma:lang -->", "en")
          .replace("<!-- figma:title -->", "PropertyIQ")
          .replace("<!-- figma:head-end -->", '<link rel="icon" href="./favicon.png">'),
      },
    },
  ],
  build: {
    outDir: "../frontend/component_dist",
    emptyOutDir: true,
  },
});
