import { db } from "../services/firebase.js";
import { collection, getDocsFromServer, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { getImportHistory, getReportSummary } from "../services/kdp.js";
let generation=0;
export function clearFinance(){generation++;document.getElementById("finance-view").replaceChildren();}
function el(tag,text,parent){const n=document.createElement(tag);if(text!==null)n.textContent=text;parent.append(n);return n;}
function table(root,headers,rows){const t=el("table",null,root);t.className="report-summary-table";const h=t.createTHead().insertRow();for(const v of headers){const th=el("th",v,h);th.scope="col";}const b=t.createTBody();for(const row of rows){const r=b.insertRow();for(const v of row)el("td",String(v??""),r);}}
function field(form,label,type,required=true){const l=el("label",label+" ",form);const i=el("input",null,l);i.type=type;i.required=required;return i;}
export async function showFinance(view,active){
 clearFinance();const token=generation;const valid=()=>active()&&token===generation;
 const root=document.getElementById("finance-view");
 const status=el("p","Loading...",root);status.setAttribute("role","status");
 try{
 if(view==="statements"){
 const reports=await getImportHistory();
 const groups=new Map();
 for(const report of reports){const rows=await getReportSummary(report.id);if(!valid())return;for(const row of rows){if(!groups.has(row.key))groups.set(row.key,[]);groups.get(row.key).push({row,report});}}
 if(!valid())return;
 status.textContent="Estimated monthly ledger — not official Amazon statements. Select one snapshot per month; never add overlapping exports. Check that the selected export covers the whole month.";
 if(!groups.size){el("p","No imported estimates.",root);return;}
 const choices=[];
 for(const [month,options] of [...groups].sort((a,b)=>a[0].localeCompare(b[0]))){
 const label=el("label",month+" ",root);const select=el("select",null,label);
 options.forEach((o,i)=>{const opt=el("option",o.report.filename+" · "+(o.report.importedAt?.toDate().toLocaleString()||"Pending"),select);opt.value=String(i);});
 choices.push({select,options});el("div",null,root);
 }
 const rates=el("div",null,root);rates.className="bookshelf-controls";
 const currencies=[...new Set([...groups.values()].flatMap(opts=>opts.flatMap(o=>Object.keys(o.row.royalties))))];
 const inputs={};
 el("p","Optional NZD estimate: enter NZD per 1 unit of each currency. Rates are session-only and are not historical or bank settlement rates.",root);
 for(const c of currencies){if(c==="NZD")continue;const l=el("label",c+" → NZD ",rates);const i=el("input",null,l);i.type="number";i.min="0";i.step="any";inputs[c]=i;}
 const output=el("div",null,root);
 function render(){output.replaceChildren();const totals={};const rows=choices.map(({select,options})=>options[Number(select.value)].row);
 for(const r of rows)for(const [c,v] of Object.entries(r.royalties))totals[c]=(totals[c]||0)+v;
 const fmt=o=>Object.entries(o).filter(([,v])=>v!==0).map(([c,v])=>c+" "+v.toFixed(2)).join(" · ")||"0";
 table(output,["Month","Units","KENP","Estimated royalties"],rows.map(r=>[r.label,r.units,r.pages,fmt(r.royalties)]));
 el("p","Selected totals: "+rows.reduce((n,r)=>n+r.units,0)+" units · "+rows.reduce((n,r)=>n+r.pages,0)+" KENP · "+fmt(totals),output);
 let nzd=0,missing=[];for(const [c,v] of Object.entries(totals)){if(!v)continue;const rate=c==="NZD"?1:Number(inputs[c]?.value);if(!Number.isFinite(rate)||rate<=0)missing.push(c);else nzd+=v*rate;}
 el("p",missing.length?"NZD estimate unavailable — enter rates for "+missing.join(", "):"Illustrative NZD estimate: NZD "+nzd.toFixed(2),output);
 }
 for(const {select} of choices)select.addEventListener("change",render);for(const i of Object.values(inputs))i.addEventListener("input",render);render();
 }else{
 status.textContent="Manually recorded confirmed payments. Do not enter estimated royalties here.";
 const form=el("form",null,root);form.className="bookshelf-controls";
 const reference=field(form,"Payment reference","text"),date=field(form,"Received date","date"),currency=field(form,"Currency (ISO code)","text"),amount=field(form,"Amount received","number");amount.min="0.01";amount.step="any";currency.value="NZD";
 const button=el("button","Record payment",form);button.className="portal-action";button.type="submit";
 const feedback=el("p","",root);feedback.setAttribute("role","status");const output=el("div",null,root);
 async function refresh(){const snap=await getDocsFromServer(collection(db,"kdpReports","manual-payments","entries"));if(!valid())return;output.replaceChildren();const rows=snap.docs.map(d=>d.data()).sort((a,b)=>b.date.localeCompare(a.date));if(!rows.length)el("p","No confirmed payments recorded.",output);else table(output,["Reference","Received","Currency","Amount"],rows.map(r=>[r.reference,r.date,r.currency,r.amount.toFixed(2)]));}
 form.addEventListener("submit",async e=>{e.preventDefault();if(!valid()||button.disabled)return;const ref=reference.value.trim(),c=currency.value.trim().toUpperCase(),v=Number(amount.value);if(!ref||!date.value||! /^[A-Z]{3}$/.test(c)||!Number.isFinite(v)||v<=0){feedback.textContent="Check payment fields.";return;}button.disabled=true;try{const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ref.toLowerCase()));const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");const target=doc(db,"kdpReports","manual-payments","entries",id);await runTransaction(db,async tx=>{if((await tx.get(target)).exists())throw new Error("Payment reference already recorded.");tx.set(target,{reference:ref,date:date.value,currency:c,amount:v,createdAt:serverTimestamp()});});if(valid()){form.reset();currency.value="NZD";feedback.textContent="Payment recorded.";await refresh();}}catch(error){if(valid())feedback.textContent=error.message;}finally{button.disabled=false;}});
 await refresh();
 }
 }catch(error){if(valid())status.textContent=error.message;}
}
