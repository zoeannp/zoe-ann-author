import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
    base: '/zoe-ann-author/',
    build: {
        rollupOptions: {
            input: Object.fromEntries(
                ["index", "books", "book", "shop", "checkout", "about", "contact", "privacy", "accessibility", "portal/index", "portal/login"].map(name => [
                    name, fileURLToPath(new URL(`./${name}.html`, import.meta.url))
                ])
            )
        }
    }
});
