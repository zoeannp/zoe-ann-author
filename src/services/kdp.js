import ExcelJS from "exceljs";
import { db } from "./firebase.js";
import { doc, collection, getDocs, runTransaction, serverTimestamp } from "firebase/firestore";

const required = {
    Summary: ["Date","Paid Units Sold (eBook)","Net Units Sold (Paperback)","Net Units Sold (Hardcover)","Kindle Edition Normalized Page (KENP) Read"],
    "Combined Sales": ["Royalty Date","Title","Royalty","Currency"],
    "eBook Royalty": ["Royalty Date","ASIN","Royalty","Currency"],
    "Paperback Royalty": ["Royalty Date","ISBN","Royalty","Currency"],
    "Hardcover Royalty": ["Royalty Date","ISBN","Royalty","Currency"],
    "Orders Processed": ["Date","ASIN","Paid Units","Free Units"],
    "eBook Orders Placed": ["Date","ASIN","Paid Units","Free Units"],
    KENP: ["Date","eBook ASIN","Kindle+ Pages Read","Kindle+ Pages Listened"]
};
export async function parseReport(file) {
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 5*1024*1024) throw new Error("Choose an XLSX file under 5 MB.");
    const bytes = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const sheets = {};
    for (const [name, columns] of Object.entries(required)) {
        const sheet = workbook.getWorksheet(name);
        if (!sheet) throw new Error("Missing worksheet: " + name);
        const headers = sheet.getRow(1).values.slice(1).map(v => String(v ?? "").trim());
        if (columns.some(c => !headers.includes(c)) || new Set(headers).size !== headers.length) throw new Error("Unexpected headings in " + name);
        const rows = [];
        sheet.eachRow((row, index) => {
            if(index === 1) return;
            const values = headers.map((_,i) => {
                const v = row.getCell(i+1).value;
                if(v instanceof Date) return v.toISOString().slice(0,10);
                if(v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
                throw new Error("Unsupported cell in " + name + ", row " + index);
            });
            if(values.some(v => v !== null && v !== "")) rows.push(values);
        });
        sheets[name] = {headers, rows: rows.map(values => ({values}))};
    }
    const digest = await crypto.subtle.digest("SHA-256",bytes);
    const id = Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,"0")).join("");
    const payload = JSON.stringify(sheets);
    if(new TextEncoder().encode(payload).length > 700000) throw new Error("Report too large for this importer. Export a shorter date range.");
    return {id, filename:file.name, sheets, payload};
}
export async function importReport(report) {
    const history = doc(db,"kdpImports",report.id);
    const data = doc(db,"kdpReports",report.id);
    await runTransaction(db,async tx=>{
        if((await tx.get(history)).exists()) throw new Error("This exact file has already been imported.");
        tx.set(data,{payload:report.payload, schemaVersion:1});
        tx.set(history,{filename:report.filename, importedAt:serverTimestamp(), rowCount:Object.values(report.sheets).reduce((n,s)=>n+s.rows.length,0)});
    });
}
export async function getImportHistory(){
    const snapshot = await getDocs(collection(db,"kdpImports"));
    return snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.importedAt?.seconds||0)-(a.importedAt?.seconds||0));
}

export async function getDashboardReports() {
    return getImportHistory();
}

export async function getReportSummary(id) {
    const { getDocFromServer } = await import("firebase/firestore");
    const snapshot = await getDocFromServer(doc(db,"kdpReports",id));
    if (!snapshot.exists()) throw new Error("Report data is missing.");
    const sheet = JSON.parse(snapshot.data().payload).Summary;
    const index = name => {
        const i = sheet.headers.indexOf(name);
        if (i < 0) throw new Error("Missing summary column: " + name);
        return i;
    };
    const currencies = sheet.headers.filter(h => /^Royalty \([A-Z]{3}\)$/.test(h));
    if (!currencies.length) throw new Error("No royalty currency columns.");
    const number = (row,name) => {
        const value = row.values[index(name)];
        if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid summary value: " + name);
        return value;
    };
    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    const seen = new Set();
    return sheet.rows.map(row => {
        const label = row.values[index("Date")];
        const match = /^([A-Za-z]+) (\d{4})$/.exec(label);
        if (!match || !months.includes(match[1]) || seen.has(label)) throw new Error("Unexpected or duplicate summary period.");
        seen.add(label);
        return {
            label, key: match[2]+"-"+String(months.indexOf(match[1])+1).padStart(2,"0"),
            units: ["Paid Units Sold (eBook)","Net Units Sold (Paperback)","Net Units Sold (Hardcover)"].reduce((n,h)=>n+number(row,h),0),
            pages: number(row,"Kindle Edition Normalized Page (KENP) Read"),
            royalties: Object.fromEntries(currencies.map(h=>[h.slice(9,-1),number(row,h)]))
        };
    }).sort((a,b)=>a.key.localeCompare(b.key));
}
