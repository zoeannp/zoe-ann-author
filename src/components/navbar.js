import {shopEnabled,cart} from "../services/shop.js";
import { sitePath } from "../utils/paths.js";
export function renderNavbar() {
    const navbar = document.getElementById('navbar');

    if (!navbar) return;

    navbar.innerHTML = `
        <nav class="navbar" aria-label="Main navigation">
            <div class="container nav-container">

            <a href="${sitePath('')}" class="nav-brand">
                Zoe Ann
            </a>

            <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="main-nav-links">Menu</button>
            <ul class="nav-links" id="main-nav-links">
                <li><a href="${sitePath('')}">Home</a></li>
                <li><a href="${sitePath('books.html')}">Books</a></li>
                <li><a href="${sitePath('about.html')}">About</a></li>
                <li><a href="${sitePath('contact.html')}">Contact</a></li>
            </ul>

        </div>
        </nav>
    `;
    shopEnabled().then(enabled=>{if(!enabled)return;const links=navbar.querySelector(".nav-links");for(const [label,path] of [["Shop","shop.html"],["Cart","shop.html?cart=1"]]){const li=document.createElement("li"),a=document.createElement("a");a.href=sitePath(path);a.textContent=label;li.append(a);links.append(li);if(label==="Cart"){const update=()=>a.textContent="Cart ("+cart().reduce((n,r)=>n+r.qty,0)+")";update();window.addEventListener("cart-change",update);window.addEventListener("storage",update);}}});
    const toggle = navbar.querySelector(".nav-toggle");
    const links = navbar.querySelector(".nav-links");
    toggle.addEventListener("click", () => {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(open));
        links.classList.toggle("is-open", open);
    });
    const path = window.location.pathname;
    for (const link of links.querySelectorAll("a")) {
        const target = new URL(link.href).pathname;
        if (target === path || (target === sitePath() && path === sitePath("index.html"))) {
            link.setAttribute("aria-current", "page");
        }
    }
}