import { createBookCard } from "./book-card.js";

export function renderBookGrid(books, container) {
    const grid = document.createElement("div");
    grid.className = "book-grid";

    books.forEach(book => {
        grid.append(createBookCard(book));
    });

    container.replaceChildren(grid);
}
