import "../css/style.css";
import {showSettings,clearSettings} from "./settings.js";
import {showBusiness,clearBusiness,directTotal} from "./business.js";
import {showFinance,clearFinance} from "./finance.js";
import {showAnalytics,clearAnalytics} from "./analytics.js";
import {parseReport, importReport, getImportHistory, getReportSummary} from "../services/kdp.js";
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
const portalMenuToggle = document.getElementById("portal-menu-toggle");
const portalSidebar = document.getElementById("portal-sidebar");
const portalMenuBackdrop = document.getElementById("portal-menu-backdrop");
const mobileMenuQuery = window.matchMedia("(max-width: 768px)");

function setPortalMenu(open) {
    const shouldOpen = mobileMenuQuery.matches && open;
    portalSidebar.classList.toggle("is-open", shouldOpen);
    portalMenuToggle.setAttribute("aria-expanded", String(shouldOpen));
    portalMenuBackdrop.hidden = !shouldOpen;
    document.body.classList.toggle("portal-menu-open", shouldOpen);
}

portalMenuToggle.addEventListener("click", () => {
    setPortalMenu(portalMenuToggle.getAttribute("aria-expanded") !== "true");
});

portalMenuBackdrop.addEventListener("click", () => setPortalMenu(false));

portalSidebar.querySelector(".portal-nav").addEventListener("click", event => {
    if (event.target.closest("a")) setPortalMenu(false);
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && portalMenuToggle.getAttribute("aria-expanded") === "true") {
        setPortalMenu(false);
        portalMenuToggle.focus();
    }
});

mobileMenuQuery.addEventListener("change", () => setPortalMenu(false));

let authorised = false;
let catalogue = [];
let requestVersion = 0;

watchAuthState(async (user) => {
    authorised = false;
    clearReportDashboard();
    clearAnalytics();
    clearFinance();
    clearBusiness();
    clearSettings();
    document.getElementById("stat-direct").textContent = "—";
    if (editor.open) editor.close();
    pendingReport = null;
    importGeneration++;
    document.getElementById("kdp-file").value = "";
    document.getElementById("kdp-preview").replaceChildren();
    document.getElementById("kdp-history").replaceChildren();
    document.getElementById("kdp-status").textContent = "";
    document.getElementById("kdp-save").disabled = true;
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
        edit.setAttribute('aria-label','Edit book: '+(book.title||'Untitled'));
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
        edit.setAttribute("aria-label","Edit release: "+(book.title||"Untitled"));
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
    setPortalMenu(false);
    const view = ["#bookshelf","#releases","#imports","#sales","#pages","#royalties","#payments","#statements","#inventory","#orders","#expenses","#customers","#website-settings","#account-settings"].includes(location.hash) ? location.hash.slice(1) : "dashboard";
    const settings = ["website-settings","account-settings"].includes(view);
    clearSettings();
    document.getElementById("settings-view").hidden = !settings;
    const business = ["inventory","orders","expenses","customers"].includes(view);
    document.getElementById("business-view").hidden = !business;
    const finance = ["payments","statements"].includes(view);
    document.getElementById("finance-view").hidden = !finance;
    const analytics = ["sales","pages","royalties"].includes(view);
    clearAnalytics();
    document.getElementById("analytics-view").hidden = !analytics;
    document.getElementById("imports-view").hidden = view !== "imports";
    dashboardView.hidden = view !== "dashboard";
    bookshelfView.hidden = view !== "bookshelf";
    releaseView.hidden = view !== "releases";
    document.querySelector(".portal-header h1").textContent = {dashboard:"Dashboard",bookshelf:"Bookshelf",releases:"Upcoming Releases",imports:"Import Reports",sales:"Sales Analytics",pages:"Pages Read",royalties:"Royalties",payments:"Payments",statements:"Monthly Statements",inventory:"Inventory",orders:"Direct Orders",expenses:"Expenses",customers:"Customers","website-settings":"Website Settings","account-settings":"Account Settings"}[view];
    for (const name of ["dashboard","bookshelf","releases","imports","sales","pages","royalties","payments","statements","inventory","orders","expenses","customers","website-settings","account-settings"]) {
        const link = document.getElementById(name+"-nav");
        link.classList.toggle("active",name===view);
        if(name===view) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current");
    }
    document.title = document.querySelector(".portal-header h1").textContent + " | Zoe Ann Author";
    if (document.activeElement?.closest(".portal-nav")) document.getElementById("main-content").focus({preventScroll:true});
    const version = ++requestVersion;
    loaded = false;
    if(settings){ await showSettings(view,()=>authorised && version===requestVersion); return; }
    if(business){ await showBusiness(view,()=>authorised && version===requestVersion); return; }
    if(finance){ await showFinance(view,()=>authorised && version===requestVersion); return; }
    if(analytics){ await showAnalytics(view,()=>authorised && version===requestVersion); return; }
    if(view === "dashboard"){ loadDashboardReports(version); directTotal().then(total=>{if(authorised && version===requestVersion) document.getElementById("stat-direct").textContent = "NZ$"+(total/100).toFixed(2);}).catch(error=>console.error("Direct sales unavailable",error)); }
    if(view === "imports"){ await refreshImports(version); return; }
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

let pendingReport = null;
let importGeneration = 0;
const kdpFile = document.getElementById("kdp-file");
const kdpSave = document.getElementById("kdp-save");
const kdpStatus = document.getElementById("kdp-status");
const kdpPreview = document.getElementById("kdp-preview");
async function refreshImports(version = requestVersion){
    const history = document.getElementById("kdp-history");
    history.textContent = "Loading...";
    try {
        const records = await getImportHistory();
        if(!authorised || version !== requestVersion) return;
        history.replaceChildren();
        if(!records.length) history.textContent = "No reports imported yet.";
        for(const record of records){
            const p = document.createElement("p");
            p.textContent = record.filename + " · " + record.rowCount + " rows · " + (record.importedAt?.toDate().toLocaleString() || "Pending timestamp");
            history.append(p);
        }
    } catch(error){ if(authorised && version === requestVersion) history.textContent = "Unable to load import history: " + error.message; }
}
kdpFile.addEventListener("change",async()=>{
    const generation = ++importGeneration;
    pendingReport = null;
    kdpSave.disabled = true;
    kdpPreview.replaceChildren();
    if(!authorised || !kdpFile.files.length) return;
    kdpStatus.textContent = "Validating workbook...";
    try {
        const report = await parseReport(kdpFile.files[0]);
        if(!authorised || generation !== importGeneration) return;
        pendingReport = report;
        for(const [name,sheet] of Object.entries(report.sheets)){
            const p = document.createElement("p");
            p.textContent = name + ": " + sheet.rows.length + " rows";
            kdpPreview.append(p);
        }
        kdpStatus.textContent = "Workbook validated. Review worksheet counts before importing.";
        kdpSave.disabled = false;
    } catch(error){ if(generation === importGeneration) kdpStatus.textContent = error.message; }
});
kdpSave.addEventListener("click",async()=>{
    if(!authorised || !pendingReport) return;
    const report = pendingReport;
    const generation = importGeneration;
    kdpSave.disabled = kdpFile.disabled = true;
    kdpStatus.textContent = "Importing...";
    try {
        await importReport(report);
        if(!authorised || generation !== importGeneration) return;
        pendingReport = null;
        kdpFile.value = "";
        kdpPreview.replaceChildren();
        kdpStatus.textContent = "Report imported successfully.";
        await refreshImports();
    } catch(error){ if(authorised && generation === importGeneration) { kdpStatus.textContent = error.message; kdpSave.disabled = false; } }
    finally { kdpFile.disabled = false; }
});

const reportSelect = document.getElementById("dashboard-report");
const reportStatus = document.getElementById("dashboard-report-status");
const performance = document.getElementById("report-performance");
let reportGeneration = 0;
function clearReportDashboard(){
    reportGeneration++;
    for(const id of ["royalties","units","pages"]) document.getElementById("stat-"+id).textContent = "—";
    document.getElementById("report-note").textContent = "Awaiting data";
    performance.textContent = "No report selected.";
    reportStatus.textContent = "";
    reportSelect.replaceChildren();
    reportSelect.disabled = true;
}
async function loadDashboardReports(version){
    clearReportDashboard();
    reportStatus.textContent = "Loading reporting snapshots...";
    try {
        const reports = await getImportHistory();
        if(!authorised || version !== requestVersion) return;
        for(const report of reports){
            const option = document.createElement("option");
            option.value = report.id;
            option.textContent = report.filename + " · " + (report.importedAt?.toDate().toLocaleString() || "Pending");
            reportSelect.append(option);
        }
        if(!reports.length){ reportStatus.textContent = "No reports imported yet."; return; }
        reportSelect.disabled = false;
        await displayReport(version);
    } catch(error){ if(authorised && version === requestVersion) reportStatus.textContent = error.message; }
}
const money = (currency,value) => new Intl.NumberFormat("en-NZ",{style:"currency",currency,currencyDisplay:"code"}).format(value);
function formatRoyalties(values){
    const entries = Object.entries(values).filter(([,v])=>Math.abs(v)>0.00000001);
    return entries.length ? entries.map(([c,v])=>money(c,v)).join(" · ") : "0 (reported currencies)";
}
async function displayReport(version = requestVersion){
    const generation = ++reportGeneration;
    for(const id of ["royalties","units","pages"]) document.getElementById("stat-"+id).textContent = "—";
    performance.textContent = "Loading report...";
    reportStatus.textContent = "Loading summary...";
    document.getElementById("report-note").textContent = "Loading";
    try {
        const rows = await getReportSummary(reportSelect.value);
        if(!authorised || version !== requestVersion || generation !== reportGeneration) return;
        if(!rows.length){ reportStatus.textContent = "No summary rows."; performance.textContent = "No data."; return; }
        const totals = {};
        for(const row of rows) for(const [c,v] of Object.entries(row.royalties)) totals[c]=(totals[c]||0)+v;
        document.getElementById("stat-royalties").textContent = formatRoyalties(totals);
        document.getElementById("stat-units").textContent = rows.reduce((n,r)=>n+r.units,0).toLocaleString();
        document.getElementById("stat-pages").textContent = rows.reduce((n,r)=>n+r.pages,0).toLocaleString();
        document.getElementById("report-note").textContent = "Selected report";
        reportStatus.textContent = rows[0].label + " – " + rows.at(-1).label + " · Selected export only; months may be partial.";
        performance.replaceChildren();
        const table = document.createElement("table");
        table.className = "report-summary-table";
        const head = table.createTHead().insertRow();
        for(const label of ["Month","Units","KENP","Estimated royalties"]){
            const th = document.createElement("th"); th.scope="col"; th.textContent=label; head.append(th);
        }
        const body = table.createTBody();
        for(const row of rows){
            const tr = body.insertRow();
            for(const value of [row.label,row.units.toLocaleString(),row.pages.toLocaleString(),formatRoyalties(row.royalties)]) tr.insertCell().textContent=value;
        }
        performance.append(table);
    } catch(error){
        if(authorised && version === requestVersion && generation === reportGeneration){
            reportStatus.textContent = "Unable to read summary: " + error.message;
            performance.textContent = "Summary unavailable.";
            document.getElementById("report-note").textContent = "Unavailable";
        }
    }
}
reportSelect.addEventListener("change",()=>{ if(authorised) displayReport(); });
