import { sitePath } from "../utils/paths.js";
export function renderHero(books) {
    const hero = document.getElementById("featured-book");

    if (!hero) return;

    const featuredBook = books.find(
        book => book.featured === true
    );

    if (!featuredBook) {
        hero.hidden = true;
        return;
    }

    const cover = document.createElement("img");
    cover.src = sitePath(featuredBook.coverUrl || "");
    cover.alt = `${featuredBook.title} book cover`;
    cover.className = "hero-cover";

    const title = document.createElement("h1");
    title.textContent = featuredBook.title;

    const button = document.createElement("a");
    button.href = `${sitePath("book.html")}?slug=${encodeURIComponent(featuredBook.slug)}`;
    button.textContent = "Discover the Book";
    button.className = "btn btn-primary";

    const content = document.createElement("div");
    content.className = "hero-content";
    const label = document.createElement("p");
    label.className = "hero-label";
    label.textContent = "Featured Book";
    content.append(label, title);

    const synopsis = featuredBook.tagline || featuredBook.description || featuredBook.Description || "";
    const firstParagraph = synopsis.trim().split(/\n\s*\n/)[0];
    if (firstParagraph) {
        const teaser = document.createElement("p");
        teaser.className = "hero-teaser";
        teaser.textContent = firstParagraph.length > 280
            ? firstParagraph.slice(0, 277).trimEnd() + "…"
            : firstParagraph;
        content.append(teaser);
    }
    content.append(button);

    const container = document.createElement("div");
    container.className = "container hero-container";

    container.append(cover, content);

    hero.replaceChildren(container);
}