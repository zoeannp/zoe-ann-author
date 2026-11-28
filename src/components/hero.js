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
    cover.src = featuredBook.coverUrl;
    cover.alt = `${featuredBook.title} book cover`;
    cover.className = "hero-cover";

    const title = document.createElement("h1");
    title.textContent = featuredBook.title;

    const container = document.createElement("div");
    container.className = "container hero-container";

    container.append(cover, title);

    hero.replaceChildren(container);
}