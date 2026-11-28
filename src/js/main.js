import '../css/style.css';
import '../css/components.css';

import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { getPublishedBooks } from '../services/books.js';
import { renderHero } from '../components/hero.js';

import { renderBookGrid } from "../components/book-grid.js";

renderNavbar();
renderFooter();

getPublishedBooks()
    .then(books => {
        renderHero(books);
        const grid = document.getElementById("home-book-grid");
        const preview = [...books].sort((a, b) =>
            Number(b.featured === true) - Number(a.featured === true) ||
            (a.title || "").localeCompare(b.title || "")).slice(0, 3);
        if (preview.length) renderBookGrid(preview, grid, { headingLevel: 3 });
        else grid.textContent = "No published books yet.";
    })
    .catch(error => {
        console.error("Firestore error:", error);
        const grid = document.getElementById("home-book-grid");
        if (grid) grid.textContent = "Unable to load books.";

        const hero = document.getElementById("featured-book");

        if (hero) {
            hero.textContent = "Unable to load latest release.";
        }
    });