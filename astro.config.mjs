// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";
import node from "@astrojs/node";

// https://astro.build/config
export default defineConfig({
    site: "https://ddatechnologies.com.mx",
    // Necesario para el endpoint del formulario (src/pages/api/contacto.ts)
    adapter: node({ mode: "standalone" }),
    vite: {
        plugins: [tailwindcss()],
    },
    server: {
      allowedHosts: [".trycloudflare.com"],
    }
});
