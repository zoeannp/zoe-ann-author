export function createBookCard(book) {
    const card = document.createElement("article");
    card.className = "book-card";

    const link = document.createElement("a");
    link.href = `/book.html?slug=${encodeURIComponent(book.slug)}`;

    const cover = document.createElement("img");
    cover.src = book.coverUrl;
    cover.alt = `${book.title} book cover`;
    cover.className = "book-card-cover";
    cover.loading = "lazy";

    const title = document.createElement("h2");
    title.textContent = book.title;

    const author = document.createElement("p");
    author.textContent = book.author;
    author.className = "book-card-author";

    link.append(cover, title);
    card.append(link, author);

    return card;
}
