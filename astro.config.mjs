// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";
import node from "@astrojs/node";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
    site: "https://ddatechnologies.com.mx",
    // Necesario para el endpoint del formulario (src/pages/api/contacto.ts)
    adapter: node({ mode: "standalone" }),
    // /montacargas/ solo redirige a /equipos-de-elevacion/
    integrations: [sitemap({ filter: (page) => !page.endsWith("/montacargas/") })],
    vite: {
        plugins: [tailwindcss()],
    },
    server: {
      allowedHosts: [".trycloudflare.com"],
    }
});
