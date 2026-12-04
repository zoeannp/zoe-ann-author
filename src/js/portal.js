import "../css/style.css";
import "../css/portal.css";
import { getAdminBooks, saveAdminBook } from "../services/books.js";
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
    if (editor.open) editor.close();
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
        const edit = document.createElement('button');
        edit.className = 'portal-action';
        edit.textContent = 'Edit book';
        edit.addEventListener('click', () => openEditor(book));
        details.append(title, author, series, state, edit);
        card.append(details);
        grid.append(card);
    }
}


const editor = document.getElementById("book-editor");
const form = document.getElementById("book-form");
const editorStatus = document.getElementById("editor-status");
const saveButton = document.getElementById("save-book");
const cancelButton = document.getElementById("cancel-book");
const releaseView = document.getElementById("releases-view");
let editingId = null;
let saving = false;
let loaded = false;
const fields = ["title","author","slug","genre","series","seriesNumber","asin","amazonUrl","coverUrl","releaseDate","description"];

function dateValue(value) {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    if (value && typeof value.toDate === "function") return value.toDate().toISOString().slice(0,10);
    return "";
}
function openEditor(book = null) {
    if (!authorised || saving || !loaded) return;
    editingId = book?.id ?? null;
    form.reset();
    for (const key of fields) {
        form.elements.namedItem(key).value = key === "releaseDate" ? dateValue(book?.releaseDate) : (book?.[key] ?? (key === "description" ? book?.Description : "") ?? "");
    }
    form.elements.published.checked = book?.published === true;
    form.elements.featured.checked = book?.featured === true;
    document.getElementById("editor-title").textContent = book ? "Edit book" : "Add book";
    editorStatus.textContent = "";
    editor.showModal();
}
form.elements.title.addEventListener("input", () => {
    if (!editingId) form.elements.slug.value = form.elements.title.value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
});
cancelButton.addEventListener("click", () => { if (!saving) editor.close(); });
editor.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
document.getElementById("add-book").addEventListener("click", () => openEditor());
document.getElementById("add-release").addEventListener("click", () => openEditor());
form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!authorised || saving) return;
    const data = Object.fromEntries(fields.map(key => [key, form.elements.namedItem(key).value.trim()]));
    data.published = form.elements.published.checked;
    data.featured = form.elements.featured.checked;
    data.seriesNumber = data.seriesNumber ? Number(data.seriesNumber) : null;
    data.releaseDate = data.releaseDate || null;
    if (!data.title || !data.author || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.slug)
        || (data.seriesNumber !== null && (!Number.isSafeInteger(data.seriesNumber) || data.seriesNumber < 1))
        || (data.amazonUrl && !/^https:\/\//i.test(data.amazonUrl))
        || (data.coverUrl && !/^(https:\/\/|\/?images\/)/i.test(data.coverUrl))
        || (data.featured && !data.published)) {
        editorStatus.textContent = "Check required fields, slug, HTTPS links and series number. Featured books must be visible.";
        return;
    }
    if (editingId && catalogue.find(book => book.id === editingId)?.slug !== data.slug && !confirm("Changing the slug may break existing book links. Continue?")) return;
    if (data.published && !confirm("Save this book to the public website catalogue?")) return;
    saving = true;
    saveButton.disabled = cancelButton.disabled = true;
    editorStatus.textContent = "Saving...";
    try {
        await saveAdminBook(editingId, data);
        editor.close();
        await showView();
    } catch (error) {
        console.error("Save failed:", error);
        editorStatus.textContent = error.message || "Unable to save.";
    } finally {
        saving = false;
        saveButton.disabled = cancelButton.disabled = false;
    }
});
function renderReleases() {
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
    const releases = catalogue.filter(book => {
        const date = dateValue(book.releaseDate);
        return date ? date >= today : book.published !== true;
    }).sort((a,b) => (dateValue(a.releaseDate)||"9999").localeCompare(dateValue(b.releaseDate)||"9999"));
    const releaseGrid = document.getElementById("releases-grid");
    releaseGrid.replaceChildren();
    document.getElementById("releases-status").textContent = releases.length ? "" : "No upcoming or undated hidden titles.";
    const overview = document.getElementById("dashboard-releases");
    overview.replaceChildren();
    for (const book of releases) {
        const card = document.createElement("article");
        card.className = "bookshelf-card";
        const details = document.createElement("div");
        const title = document.createElement("h4");
        title.textContent = book.title || "Untitled";
        const date = document.createElement("p");
        date.textContent = dateValue(book.releaseDate) || "Date to be confirmed";
        const edit = document.createElement("button");
        edit.className = "portal-action";
        edit.textContent = "Edit release";
        edit.addEventListener("click", () => openEditor(book));
        details.append(title,date,edit);
        card.append(details);
        releaseGrid.append(card);
    }
    const summary = document.createElement("p");
    summary.textContent = releases.length ? releases.slice(0,3).map(book => (book.title || "Untitled") + " · " + (dateValue(book.releaseDate)||"TBC")).join(" | ") : "No upcoming releases planned.";
    overview.append(summary);
}
async function showView() {
    if (!authorised) return;
    const view = ["#bookshelf","#releases"].includes(location.hash) ? location.hash.slice(1) : "dashboard";
    dashboardView.hidden = view !== "dashboard";
    bookshelfView.hidden = view !== "bookshelf";
    releaseView.hidden = view !== "releases";
    document.querySelector(".portal-header h2").textContent = {dashboard:"Dashboard",bookshelf:"Bookshelf",releases:"Upcoming Releases"}[view];
    for (const name of ["dashboard","bookshelf","releases"]) {
        const link = document.getElementById(name+"-nav");
        link.classList.toggle("active",name===view);
        if(name===view) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current");
    }
    const version = ++requestVersion;
    loaded = false;
    catalogue = [];
    grid.replaceChildren();
    document.getElementById("releases-grid").replaceChildren();
    count.textContent = "";
    status.textContent = "Loading catalogue...";
    document.getElementById("releases-status").textContent = "Loading schedule...";
    document.getElementById("dashboard-releases").textContent = "Loading schedule...";
    try {
        const books = await getAdminBooks();
        if (!authorised || version !== requestVersion) return;
        catalogue = books.sort((a,b) => String(a.title ?? "").localeCompare(String(b.title ?? "")));
        loaded = true;
        renderCatalogue();
        renderReleases();
    } catch (error) {
        if (!authorised || version !== requestVersion) return;
        console.error("Catalogue error:",error);
        status.textContent = "Unable to load catalogue.";
        document.getElementById("releases-status").textContent = "Unable to load schedule.";
        document.getElementById("dashboard-releases").textContent = "Unable to load schedule.";
    }
}
window.addEventListener("hashchange", showView);
search.addEventListener("input", () => { if(loaded) renderCatalogue(); });
filter.addEventListener("change", () => { if(loaded) renderCatalogue(); });
