import { groupBooks } from "../utils/group-books.js";
import { renderBookGrid } from "./book-grid.js";

export function renderGroupedCatalogue(books, container) {
    const fragment = document.createDocumentFragment();

    function addGroup(parent, name, books, showSeriesNumber = false) {
        if (!books.length) return;
        const section = document.createElement("section");
        section.className = "catalogue-group";
        const heading = document.createElement("h3");
        heading.textContent = name;
        const grid = document.createElement("div");
        renderBookGrid(books, grid, { headingLevel: 4, showSeriesNumber });
        section.append(heading, grid);
        parent.append(section);
    }

    for (const group of groupBooks(books)) {
        const section = document.createElement("section");
        section.className = "catalogue-author";
        const heading = document.createElement("h2");
        heading.textContent = group.author;
        section.append(heading);

        addGroup(section, "Standalone Novels", group.standalones);
        for (const series of group.series) {
            addGroup(section, series.name, series.books, true);
        }
        fragment.append(section);
    }

    container.replaceChildren(fragment);
}
