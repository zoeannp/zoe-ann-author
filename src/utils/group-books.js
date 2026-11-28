export function getSeriesNumber(book) {
    const number = Number(book.seriesNumber);
    return Number.isFinite(number) && number > 0 ? number : null;
}

export function groupBooks(books) {
    const authors = new Map();
    for (const book of books) {
        const author = book.author?.trim() || "Unknown Author";
        const rawSeries = book.series?.trim() || "";
        const series = /^(standalone|standalone novels|none|n\/a)$/i.test(rawSeries)
            ? "" : rawSeries;

        if (!authors.has(author)) {
            authors.set(author, { author, standalones: [], series: new Map() });
        }
        const group = authors.get(author);
        if (!series) {
            group.standalones.push(book);
        } else {
            if (!group.series.has(series)) group.series.set(series, []);
            group.series.get(series).push(book);
        }
    }

    const byTitle = (a, b) => (a.title || "").localeCompare(b.title || "");
    return [...authors.values()]
        .sort((a, b) => a.author.localeCompare(b.author))
        .map(group => ({
            author: group.author,
            standalones: group.standalones.sort(byTitle),
            series: [...group.series.entries()]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([name, books]) => ({
                    name,
                    books: books.sort((a, b) =>
                        (getSeriesNumber(a) ?? Infinity) -
                        (getSeriesNumber(b) ?? Infinity) || byTitle(a, b))
                }))
        }));
}
