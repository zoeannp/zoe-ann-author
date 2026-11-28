import "../css/style.css";
import "../css/components.css";

import { renderNavbar } from "../components/navbar.js";
import { renderFooter } from "../components/footer.js";
import { getPublishedBooks } from "../services/books.js";
import { renderGroupedCatalogue } from "../components/grouped-catalogue.js";

renderNavbar();
renderFooter();

const catalogue = document.getElementById("book-catalogue");

async function loadBooks() {
    try {
        const books = await getPublishedBooks();

        if (books.length === 0) {
            catalogue.textContent = "No published books yet.";
            return;
        }

        renderGroupedCatalogue(books, catalogue);
    } catch (error) {
        console.error("Unable to load catalogue:", error);
        catalogue.textContent = "Unable to load books. Please try again later.";
    }
}

loadBooks();
