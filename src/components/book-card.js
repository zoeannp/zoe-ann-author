import { sitePath } from "../utils/paths.js";
import { getSeriesNumber } from "../utils/group-books.js";

export function createBookCard(book, { headingLevel = 2, showSeriesNumber = false } = {}) {
    const card = document.createElement("article");
    card.className = "book-card";

    const link = document.createElement("a");
    link.href = `${sitePath("book.html")}?slug=${encodeURIComponent(book.slug)}`;

    const cover = document.createElement("img");
    cover.src = sitePath(book.coverUrl || "");
    cover.alt = `${book.title} book cover`;
    cover.className = "book-card-cover";
    cover.loading = "lazy";

    const title = document.createElement(`h${headingLevel}`);
    title.textContent = book.title;

    const author = document.createElement("p");
    author.textContent = book.author;
    author.className = "book-card-author";

    title.className = "book-card-title";
    link.append(cover);
    const number = getSeriesNumber(book);
    if (showSeriesNumber && number !== null) {
        const label = document.createElement("p");
        label.className = "book-card-series-number";
        label.textContent = `Book ${number}`;
        link.append(label);
    }
    link.append(title);
    card.append(link, author);

    return card;
}
