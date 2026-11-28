import "../css/style.css";
import "../css/components.css";

import { renderNavbar } from "../components/navbar.js";
import { renderFooter } from "../components/footer.js";
import { getPublishedBookBySlug } from "../services/books.js";
import { renderBookDetails } from "../components/book-details.js";

renderNavbar();
renderFooter();

const section = document.getElementById("book-details");
const slug = new URLSearchParams(window.location.search).get("slug");

function showMessage(message) {
    const container = document.createElement("div");
    container.className = "container";
    const text = document.createElement("p");
    text.textContent = message;
    container.append(text);
    section.replaceChildren(container);
}

async function loadBook() {
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        showMessage("No valid book selected.");
        return;
    }

    try {
        const book = await getPublishedBookBySlug(slug);
        if (!book) {
            showMessage("Book not found.");
            return;
        }
        renderBookDetails(book, section);
    } catch (error) {
        console.error("Unable to load book:", error);
        showMessage("Unable to load book details. Please try again later.");
    }
}

loadBook();
