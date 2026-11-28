import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
    build: {
        rollupOptions: {
            input: Object.fromEntries(
                ["index", "books", "book", "about", "contact"].map(name => [
                    name, fileURLToPath(new URL(`./${name}.html`, import.meta.url))
                ])
            )
        }
    }
});
