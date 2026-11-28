import { createBookCard } from "./book-card.js";

export function renderBookGrid(books, container, options = {}) {
    const grid = document.createElement("div");
    grid.className = "book-grid";

    books.forEach(book => {
        grid.append(createBookCard(book, options));
    });

    container.replaceChildren(grid);
}
