import "../css/style.css";
import "../css/portal.css";
import { getAdminBooks } from "../services/books.js";
import { sitePath } from "../utils/paths.js";

import { 
    watchAuthState,
    getAdminProfile,
    logout
} from "../services/auth.js";

const authStatus = document.getElementById("auth-status");
const portalContent = document.getElementById("portal-content");
const welcomeMessage = document.getElementById("welcome-message");
const logoutButton = document.getElementById("logout-button");

let authorised = false;
let catalogue = [];
let requestVersion = 0;

watchAuthState(async (user) => {
    authorised = false;
    catalogue = [];
    requestVersion++;
    document.getElementById("bookshelf-grid").replaceChildren();
    portalContent.hidden = true;

    if (!user) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const adminProfile = await getAdminProfile(user);

        if (!adminProfile) {
            await logout();
            window.location.replace("./login.html");
            return;
        }

        authorised = true;
        authStatus.hidden = true;
        portalContent.hidden = false;

        const preferredName = typeof adminProfile.displayName === "string"
            ? adminProfile.displayName.trim()
            : "";

        welcomeMessage.textContent =
            `Welcome back, ${preferredName || "Administrator"}!`;
        showView();
    } catch (error) {
        console.error("Authorisation error:", error);
        authStatus.hidden = false;
        authStatus.textContent = "Unable to verify administration access.";
    }
});

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
        await logout();
        window.location.replace("./login.html");
    } catch (error) {
        console.error("Logout error:", error);
        logoutButton.disabled = false;
        alert("Haha! You can't log out. Just kidding, something went wrong. Please try again.");
    }
});

const dashboardView = document.getElementById("dashboard-view");
const bookshelfView = document.getElementById("bookshelf-view");
const search = document.getElementById("bookshelf-search");
const filter = document.getElementById("bookshelf-filter");
const grid = document.getElementById("bookshelf-grid");
const status = document.getElementById("bookshelf-status");
const count = document.getElementById("bookshelf-count");

function renderCatalogue() {
    if (!authorised) return;
    const term = search.value.trim().toLowerCase();
    const visible = catalogue.filter(book => {
        const matches = [book.title, book.author, book.series].some(value =>
            String(value ?? "").toLowerCase().includes(term));
        return matches && (filter.value === "all"
            || (filter.value === "published" && book.published === true)
            || (filter.value === "hidden" && book.published !== true)
            || (filter.value === "featured" && book.featured === true));
    });
    grid.replaceChildren();
    count.textContent = visible.length + " of " + catalogue.length + " books";
    status.textContent = visible.length ? "" : "No matching books.";
    for (const book of visible) {
        const card = document.createElement("article");
        card.className = "bookshelf-card";
        if (typeof book.coverUrl === "string" && (/^https:\/\//i.test(book.coverUrl) || /^\/?images\//i.test(book.coverUrl))) {
            const cover = document.createElement("img");
            cover.src = sitePath(book.coverUrl);
            cover.alt = "";
            cover.loading = "lazy";
            cover.addEventListener("error", () => cover.remove());
            card.append(cover);
        }
        const details = document.createElement("div");
        const title = document.createElement("h4");
        title.textContent = book.title || "Untitled";
        const author = document.createElement("p");
        author.textContent = book.author || "Unknown author";
        const series = document.createElement("p");
        series.textContent = book.series || "Standalone";
        const state = document.createElement("p");
        state.className = "bookshelf-state";
        state.textContent = (book.published === true ? "Visible on website" : "Hidden from website") + (book.featured === true ? " · Featured" : "");
        details.append(title, author, series, state);
        card.append(details);
        grid.append(card);
    }
}

async function showView() {
    if (!authorised) return;
    const bookshelf = location.hash === "#bookshelf";
    dashboardView.hidden = bookshelf;
    bookshelfView.hidden = !bookshelf;
    document.querySelector(".portal-header h2").textContent = bookshelf ? "Bookshelf" : "Dashboard";
    for (const [id, active] of [["dashboard-nav", !bookshelf], ["bookshelf-nav", bookshelf]]) {
        const link = document.getElementById(id);
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
    if (!bookshelf) return;
    const version = ++requestVersion;
    grid.replaceChildren();
    count.textContent = "";
    status.textContent = "Loading catalogue...";
    try {
        const books = await getAdminBooks();
        if (!authorised || version !== requestVersion) return;
        catalogue = books.sort((a,b) => String(a.title ?? "").localeCompare(String(b.title ?? "")));
        renderCatalogue();
    } catch (error) {
        if (!authorised || version !== requestVersion) return;
        catalogue = [];
        console.error("Catalogue error:", error);
        status.textContent = "Unable to load catalogue. Check administrator read permissions and try again.";
    }
}

window.addEventListener("hashchange", showView);
search.addEventListener("input", renderCatalogue);
filter.addEventListener("change", renderCatalogue);
