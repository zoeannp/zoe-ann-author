import {db} from "../services/firebase.js";
import {collection,doc,getDocsFromServer,runTransaction,serverTimestamp} from "firebase/firestore";
import {getAdminBooks} from "../services/books.js";
const col=name=>collection(db,"business","private",name);
let generation=0;
export function clearBusiness(){generation++;document.getElementById("business-view").replaceChildren();}
const el=(tag,value,parent)=>{const n=document.createElement(tag);if(value!==null)n.textContent=value;parent.append(n);return n;};
const money=c=>"NZ$"+(c/100).toFixed(2);
function cents(v){if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error("Enter a valid NZD amount.");const n=Math.round(Number(v)*100);if(!Number.isSafeInteger(n)||n<0||n>100000000)throw Error("Amount out of range.");return n;}
function integer(v){const n=Number(v);if(!v||!Number.isSafeInteger(n)||n<0||n>100000)throw Error("Invalid quantity.");return n;}
function input(f,label,type="text"){const l=el("label",label,f);const i=el("input",null,l);i.type=type;i.required=true;return i;}
function select(f,label,options){const l=el("label",label,f);const s=el("select",null,l);s.required=true;for(const [id,name] of options){const o=el("option",name,s);o.value=id;}return s;}
async function list(name){const s=await getDocsFromServer(col(name));return s.docs.map(d=>({...d.data(),id:d.id}));}
function table(root,headers,rows){const t=el("table",null,root);t.className="report-summary-table";const h=t.createTHead().insertRow();for(const v of headers)el("th",v,h);for(const row of rows){const r=t.insertRow();for(const v of row)el("td",String(v??""),r);}}
export async function directTotal(){return (await list("orders")).reduce((n,r)=>n+r.totalCents,0);}
export async function showBusiness(view,active){
 clearBusiness();const token=generation,valid=()=>active()&&token===generation;
 const root=document.getElementById("business-view"),status=el("p","Loading...",root);status.setAttribute("role","status");
 try{
 const books=await getAdminBooks(),stock=await list("stock");
 if(!valid())return;
 const form=el("form",null,root);form.className="editor-fields";
 const output=el("div",null,root);
 let save,render;
 if(view==="inventory"){
 status.textContent="Physical stock per title and edition. Adjustments set the current on-hand count.";
 const book=select(form,"Book",books.map(b=>[b.id,b.title]));
 const edition=select(form,"Edition",[["paperback","Paperback"],["signed-paperback","Signed paperback"],["hardcover","Hardcover"],["signed-hardcover","Signed hardcover"]]);
 const qty=input(form,"On hand","number");qty.min=0;qty.step=1;
 const threshold=input(form,"Low-stock threshold","number");threshold.min=0;threshold.step=1;
 const price=input(form,"Selling price (NZD)","number");price.min=0;price.step=".01";
 const cost=input(form,"Unit cost (NZD)","number");cost.min=0;cost.step=".01";
 save=async()=>{const b=books.find(x=>x.id===book.value);if(!b)throw Error("Choose a book.");const id=b.id+"--"+edition.value;const data={bookId:b.id,title:b.title,edition:edition.value,quantity:integer(qty.value),lowStockThreshold:integer(threshold.value),priceCents:cents(price.value),costCents:cents(cost.value)};const ref=doc(col("stock"),id);const expected=stock.find(x=>x.id===id);await runTransaction(db,async tx=>{const old=await tx.get(ref);if(old.exists()!==Boolean(expected)||(old.exists()&&old.data().quantity!==expected.quantity))throw Error("Stock changed. Reload before adjusting.");tx.set(ref,{...data,updatedAt:serverTimestamp()});});};
 render=async()=>{const rows=await list("stock");if(!valid())return;stock.splice(0,stock.length,...rows);output.replaceChildren();table(output,["Book","Edition","On hand","Price","Unit cost","Threshold","Status"],rows.map(r=>[r.title,r.edition,r.quantity,money(r.priceCents),money(r.costCents),r.lowStockThreshold??5,r.quantity===0?"Out of stock":r.quantity<=(r.lowStockThreshold??5)?"Low stock":"In stock"]));for(const r of rows.filter(r=>r.quantity<=(r.lowStockThreshold??5))){const p=el("p",r.title+" · "+r.edition+" — ",output);const a=el("a","Restock via KDP",p);a.href="https://kdp.amazon.com/en_US/bookshelf";a.target="_blank";a.rel="noopener noreferrer";}};
 const fill=()=>{const r=stock.find(x=>x.id===book.value+"--"+edition.value);qty.value=r?.quantity??0;threshold.value=r?.lowStockThreshold??5;price.value=r?r.priceCents/100:"";cost.value=r?r.costCents/100:"";};book.addEventListener("change",fill);edition.addEventListener("change",fill);fill();
 }else if(view==="orders"){
 status.textContent="Record completed, paid offline sales only. Saving deducts stock atomically. No online checkout yet.";
 const item=select(form,"Stock item",stock.map(r=>[r.id,r.title+" · "+r.edition+" ("+r.quantity+" available)"]));
 const qty=input(form,"Quantity","number");qty.min=1;qty.step=1;
 const reference=input(form,"Unique order reference");
 const date=input(form,"Sale date","date");
 const customer=select(form,"Customer",[["walk-in","Walk-in / anonymous"],...(await list("customers")).map(r=>[r.id,r.name])]);
 save=async()=>{const q=integer(qty.value),ref=reference.value.trim();if(!q||!ref||!date.value||!item.value)throw Error("Complete order fields.");const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ref.toLowerCase()));const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");const order=doc(col("orders"),id),inventory=doc(col("stock"),item.value);const data={reference:ref,date:date.value,customerId:customer.value,quantity:q};await runTransaction(db,async tx=>{const existing=await tx.get(order),s=await tx.get(inventory);if(existing.exists())throw Error("Order reference already exists.");if(!s.exists()||s.data().quantity<q)throw Error("Insufficient stock.");const r=s.data();tx.update(inventory,{quantity:r.quantity-q,updatedAt:serverTimestamp()});tx.set(order,{...data,title:r.title,edition:r.edition,stockId:inventory.id,totalCents:q*r.priceCents,costCents:q*r.costCents,createdAt:serverTimestamp()});});};
 render=async()=>{const rows=await list("orders");if(!valid())return;output.replaceChildren();table(output,["Reference","Date","Book","Edition","Qty","Total"],rows.map(r=>[r.reference,r.date,r.title,r.edition,r.quantity,money(r.totalCents)]));};
 }else if(view==="expenses"){
 status.textContent="Record business expenses in NZD. This is a management ledger, not a tax return.";
 const date=input(form,"Date","date"),description=input(form,"Description"),category=select(form,"Category",["Printing","Shipping","Marketing","Software","Other"].map(v=>[v,v])),amount=input(form,"Amount (NZD)","number");amount.min=".01";amount.step=".01";
 save=async()=>{const value=cents(amount.value);if(!value||!description.value.trim())throw Error("Complete expense fields.");const ref=doc(col("expenses"));const data={date:date.value,description:description.value.trim(),category:category.value,amountCents:value,createdAt:serverTimestamp()};await runTransaction(db,async tx=>tx.set(ref,data));};
 render=async()=>{const rows=await list("expenses");if(!valid())return;output.replaceChildren();el("p","Recorded expenses: "+money(rows.reduce((n,r)=>n+r.amountCents,0)),output);table(output,["Date","Description","Category","Amount"],rows.map(r=>[r.date,r.description,r.category,money(r.amountCents)]));};
 }else{
 status.textContent="Private customer directory. Only collect details needed for fulfilling orders.";
 const name=input(form,"Customer name"),email=input(form,"Email","email");email.required=false;
 save=async()=>{if(!name.value.trim())throw Error("Enter a name.");const ref=doc(col("customers"));const data={name:name.value.trim(),email:email.value.trim(),createdAt:serverTimestamp()};await runTransaction(db,async tx=>tx.set(ref,data));};
 render=async()=>{const rows=await list("customers");if(!valid())return;output.replaceChildren();table(output,["Name","Email"],rows.map(r=>[r.name,r.email]));};
 }
 if(!valid())return;
 const button=el("button",view==="inventory"?"Save stock":"Save record",form);button.className="portal-action";button.type="submit";
 const feedback=el("p","",root);feedback.setAttribute("role","status");
 form.addEventListener("submit",async e=>{e.preventDefault();if(!valid()||button.disabled)return;button.disabled=true;try{await save();if(!valid())return;feedback.textContent="Saved successfully.";if(view==="orders"){form.remove();feedback.textContent="Order saved. Reopen Direct Orders to record another sale with refreshed stock.";}else if(view!=="inventory")form.reset();await render();}catch(e){if(valid())feedback.textContent=e.message;}finally{button.disabled=false;}});
 await render();
 }catch(e){if(valid())status.textContent=e.message;}
}
