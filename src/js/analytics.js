import { db } from "../services/firebase.js";
import { doc,getDocFromServer } from "firebase/firestore";
import { getImportHistory,getReportSummary } from "../services/kdp.js";

let generation=0;
export function clearAnalytics(){
    generation++;
    document.getElementById("analytics-view").replaceChildren();
}
function el(tag,value,parent){
    const node=document.createElement(tag);
    if(value!==null) node.textContent=value;
    if(parent) parent.append(node);
    return node;
}
function select(parent,label,values){
    const wrap=el("label",label+" ",parent);
    const input=el("select",null,wrap);
    for(const [value,name] of values){const option=el("option",name,input);option.value=value;}
    return input;
}
function records(sheet){
    if(!sheet) throw new Error("Missing report worksheet.");
    return sheet.rows.map(row=>Object.fromEntries(sheet.headers.map((h,i)=>[h,row.values[i]])));
}
function num(value){
    if(typeof value!=="number" || !Number.isFinite(value)) throw new Error("Invalid numeric report field.");
    return value;
}
function table(parent,headers,rows){
    const t=el("table",null,parent);t.className="report-summary-table";
    const h=t.createTHead().insertRow();
    for(const name of headers){const th=el("th",name,h);th.scope="col";}
    const body=t.createTBody();
    for(const row of rows){const tr=body.insertRow();for(const value of row) el("td",String(value??""),tr);}
}
function bars(parent,entries){
    const max=Math.max(1,...entries.map(([,v])=>Math.abs(v)));
    for(const [label,value] of entries){
        const row=el("div",null,parent);row.className="analytics-bar-row";
        el("span",label,row);
        const track=el("div",null,row);track.className="analytics-track";
        const bar=el("div",null,track);bar.className="analytics-bar";bar.style.width=(Math.abs(value)/max*100)+"%";
        el("span",value.toLocaleString("en-NZ",{maximumFractionDigits:2}),row);
    }
}
function grouped(rows,key,metric){
    const map=new Map();
    for(const row of rows){const k=key(row);map.set(k,(map.get(k)||0)+num(row[metric]));}
    return [...map].sort((a,b)=>a[0].localeCompare(b[0]));
}
export async function showAnalytics(view,active){
    clearAnalytics();
    const token=generation;
    const valid=()=>token===generation&&active();
    const root=document.getElementById("analytics-view");
    const heading=el("h2",{sales:"Processed orders",pages:"Kindle+ reading",royalties:"Estimated royalties"}[view],root);
    const status=el("p","Loading reports...",root);status.setAttribute("role","status");
    try{
        const reports=await getImportHistory();
        if(!valid())return;
        if(!reports.length){status.textContent="Import a report first.";return;}
        const picker=select(root,"Reporting snapshot",reports.map(r=>[r.id,r.filename+" · "+(r.importedAt?.toDate().toLocaleString()||"Pending")]));
        const output=el("div",null,root);
        let request=0;
        async function load(){
            const current=++request;
            output.replaceChildren();status.textContent="Loading snapshot...";
            try{
                const id=picker.value;
                const snap=await getDocFromServer(doc(db,"kdpReports",id));
                if(!snap.exists())throw new Error("Report missing.");
                const sheets=JSON.parse(snap.data().payload);
                const summary=view==="royalties"?await getReportSummary(id):null;
                if(!valid()||current!==request)return;
                status.textContent="Selected export only; periods may be partial.";
                const source=view==="sales"?"Orders Processed":view==="pages"?"KENP":"Combined Sales";
                const rows=records(sheets[source]);
                if(summary){
                    const totals=new Map();
                    for(const r of summary)for(const [c,v] of Object.entries(r.royalties))totals.set(c,(totals.get(c)||0)+v);
                    el("h4","All estimated royalties (unfiltered summary)",output);
                    table(output,["Currency","Estimate"],[...totals].filter(([,v])=>v!==0).map(([c,v])=>[c,v.toFixed(2)]));
                    const currencies=[...totals.keys()].filter(c=>summary.some(r=>r.royalties[c]!==0));
                    for(const c of currencies){el("h4","Monthly estimates · "+c,output);bars(output,summary.map(r=>[r.label,r.royalties[c]]));}
                    el("p","Detailed sales royalties below exclude reading estimates not itemised in Combined Sales.",output);
                }
                const controls=el("div",null,output);controls.className="bookshelf-controls";
                const choices=key=>[["","All"],...[...new Set(rows.map(r=>String(r[key]??"Unknown")))].sort().map(v=>[v,v])];
                const title=select(controls,"Book",choices("Title"));
                const market=select(controls,"Marketplace",choices("Marketplace"));
                const author=select(controls,"Pen name",choices("Author Name"));
                const detail=el("div",null,output);
                function render(){
                    detail.replaceChildren();
                    const filtered=rows.filter(r=>(!title.value||r.Title===title.value)&&(!market.value||r.Marketplace===market.value)&&(!author.value||r["Author Name"]===author.value));
                    if(!filtered.length){el("p","No matching detail rows.",detail);return;}
                    if(view==="royalties"){
                        for(const currency of [...new Set(filtered.map(r=>r.Currency))]){
                            const subset=filtered.filter(r=>r.Currency===currency);
                            el("h4","Sales royalties · "+currency,detail);
                            bars(detail,grouped(subset,r=>String(r.Title),"Royalty"));
                        }
                        table(detail,["Date","Book","Marketplace","Format / transaction","Currency","Royalty"],filtered.map(r=>[r["Royalty Date"],r.Title,r.Marketplace,r["Transaction Type"],r.Currency,num(r.Royalty).toFixed(2)]));
                    }else{
                        const metric=view==="sales"?"Paid Units":"Kindle+ Pages Read";
                        el("h4",metric+": "+filtered.reduce((n,r)=>n+num(r[metric]),0).toLocaleString(),detail);
                        bars(detail,grouped(filtered,r=>String(r.Date).slice(0,7),metric));
                        el("h4","By title",detail);
                        bars(detail,grouped(filtered,r=>String(r.Title),metric));
                        table(detail,["Date","Book","Marketplace",metric,view==="sales"?"Free units":"Pages listened"],filtered.map(r=>[r.Date,r.Title,r.Marketplace,num(r[metric]),num(r[view==="sales"?"Free Units":"Kindle+ Pages Listened"])]));
                    }
                }
                for(const control of [title,market,author])control.addEventListener("change",()=>{try{render();}catch(e){detail.textContent=e.message;}});
                render();
            }catch(error){if(valid()&&current===request){output.replaceChildren();status.textContent=error.message;}}
        }
        picker.addEventListener("change",load);await load();
    }catch(error){if(valid())status.textContent=error.message;}
}
