import { sitePath } from "../utils/paths.js";
export function renderBookDetails(book, section) {
    const container = document.createElement("div");
    container.className = "container book-details-container";

    const cover = document.createElement("img");
    cover.src = sitePath(book.coverUrl || "");
    cover.alt = `${book.title} book cover`;
    cover.className = "book-details-cover hero-cover";

    const content = document.createElement("div");
    content.className = "book-details-content";

    const title = document.createElement("h1");
    title.textContent = book.title;

    const author = document.createElement("p");
    author.textContent = book.author ? `By ${book.author}` : "";

    const genre = document.createElement("p");
    genre.textContent = book.genre ?? "";

    const description = document.createElement("div");
    description.className = "book-description";
    const synopsis = book.description ?? book.Description ?? "";
    for (const paragraph of synopsis.split(/\n\s*\n/)) {
        if (!paragraph.trim()) continue;
        const p = document.createElement("p");
        p.textContent = paragraph;
        description.append(p);
    }

    content.append(title, author, genre, description);

    if (book.amazonUrl) {
        try {
            const url = new URL(book.amazonUrl);
            if (url.protocol === "https:") {
                const button = document.createElement("a");
                button.href = url.href;
                button.textContent = "Buy on Amazon";
                button.className = "btn btn-primary";
                button.target = "_blank";
                button.rel = "noopener noreferrer";
                content.append(button);
            }
        } catch {
            // Do not render invalid purchase links.
        }
    }

    container.append(cover, content);
    section.replaceChildren(container);
    document.title = `${book.title} | Zoe Ann`;
}
