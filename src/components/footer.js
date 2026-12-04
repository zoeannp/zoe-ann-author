import { sitePath } from "../utils/paths.js";
import { shopEnabled } from "../services/shop.js";

export function renderFooter() {
    const footer = document.getElementById("footer");
    if (!footer) return;

    const year = new Date().getFullYear();
    footer.innerHTML = `
        <div class="site-footer">
            <div class="container footer-container">
                <div class="footer-brand">
                    <h2>Zoe Ann</h2>
                    <p>Romance Author</p>
                </div>
                <div class="footer-links">
                    <a href="${sitePath("")}">Home</a>
                    <a href="${sitePath("books.html")}">Books</a>
                    <a href="${sitePath("about.html")}">About</a>
                    <a href="${sitePath("contact.html")}">Contact</a>
                </div>
                <div class="footer-copyright">
                    <p>&copy; ${year} Zoe Ann. All rights reserved.</p>
                </div>
            </div>
        </div>
    `;

    shopEnabled().then(enabled=>{
        if(!enabled)return;
        const links=footer.querySelector(".footer-links");
        const shop=document.createElement("a");
        shop.href=sitePath("shop.html");
        shop.textContent="Shop";
        links.append(shop);
    });
}