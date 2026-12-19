// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
    site: "https://ddatechnologies.com.mx",
    // /montacargas/ solo redirige a /equipos-de-elevacion/
    integrations: [sitemap({ filter: (page) => !page.endsWith("/montacargas/") })],
    vite: {
        plugins: [tailwindcss()],
    },
    server: {
      allowedHosts: [".trycloudflare.com"],
    }
});
