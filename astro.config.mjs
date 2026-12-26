// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://doticrosst.com",
  integrations: [react(), sitemap({ filter: (page) => !page.includes("/crm/") })],
  vite: {
    plugins: [tailwindcss()],
  },
});
