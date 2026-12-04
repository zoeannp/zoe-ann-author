import {shopEnabled,addCart} from "../services/shop.js";
import { sitePath } from "../utils/paths.js";
export async function renderBookDetails(book, section) {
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

    const editions = {"paperback":"Paperback","signed-paperback":"Signed paperback","hardcover":"Hardcover","signed-hardcover":"Signed hardcover"};
    const offers = Object.entries(editions).filter(([key]) => {
        const offer = book.directOffers?.[key];
        return offer?.available === true && Number.isSafeInteger(offer.priceCents) && offer.priceCents > 0;
    });
    if (offers.length && await shopEnabled()) {
        const shop = document.createElement("section");
        shop.className = "book-description";
        shop.style.marginTop = "1.5rem";
        const heading = document.createElement("h2");
        heading.textContent = "Buy direct";
        shop.append(heading);
        const note = document.createElement("p");
        note.textContent = "Available editions · NZD · Shipping not included. Online checkout is coming soon.";
        shop.append(note);
        for (const [key,label] of offers) {
            const offer = book.directOffers[key];
            const row = document.createElement("p");
            const name = document.createElement("strong");
            name.textContent = label + " — " + new Intl.NumberFormat("en-NZ",{style:"currency",currency:"NZD",currencyDisplay:"code"}).format(offer.priceCents/100);
            row.append(name,document.createTextNode(" · In stock"));
            const add = document.createElement("button");
            add.type="button"; add.className="btn btn-primary"; add.textContent="Add to cart"; add.setAttribute("aria-label",`Add ${book.title} — ${label} to cart`);
            add.onclick=()=>{try{addCart(book.id,key);add.textContent="Added — add another";}catch(e){alert(e.message);}};
            row.append(document.createTextNode(" "),add);
            shop.append(row);
        }
        const contact = document.createElement("a");
        contact.className = "btn btn-primary";
        contact.href = sitePath("shop.html")+"?cart=1";
        contact.textContent = "View cart";
        shop.append(contact);
        content.append(shop);
    }
    container.append(cover, content);
    section.replaceChildren(container);
    document.title = `${book.title} | Zoe Ann`;
}
