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
function table(root,headers,rows){const t=el("table",null,root);t.className="report-summary-table";const h=t.createTHead().insertRow();for(const v of headers){const th=el("th",v,h);th.scope="col";}for(const row of rows){const r=t.insertRow();for(const v of row)el("td",String(v??""),r);}}
export async function directTotal(){return (await list("orders")).reduce((n,r)=>n+r.totalCents-(r.refundCents??0),0);}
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
 const weight=input(form,"Book weight (grams) — 0 if unknown","number");weight.min=0;weight.step=1;
 const dimensions=input(form,"Book dimensions (mm, L × W × H)");dimensions.required=false;
 const origin=input(form,"Country of manufacture");origin.required=false;
 const tariff=input(form,"Customs tariff code");tariff.required=false;
 const online=input(form,"Offer this edition for direct purchase online","checkbox");online.required=false;
 save=async()=>{const b=books.find(x=>x.id===book.value);if(!b)throw Error("Choose a book.");const id=b.id+"--"+edition.value;const data={bookId:b.id,title:b.title,edition:edition.value,quantity:integer(qty.value),lowStockThreshold:integer(threshold.value),priceCents:cents(price.value),costCents:cents(cost.value),onlineEnabled:online.checked,weightGrams:integer(weight.value),dimensions:dimensions.value.trim(),origin:origin.value.trim(),tariffCode:tariff.value.trim()};const ref=doc(col("stock"),id),movement=doc(col("movements"));const expected=stock.find(x=>x.id===id);await runTransaction(db,async tx=>{const old=await tx.get(ref);const publicBook=doc(db,"books",b.id);const bookSnap=await tx.get(publicBook);if(!bookSnap.exists())throw Error("Book missing.");if(old.exists()!==Boolean(expected)||(old.exists()&&old.data().quantity!==expected.quantity))throw Error("Stock changed. Reload before adjusting.");const before=old.exists()?old.data().quantity:0;tx.set(ref,{...data,updatedAt:serverTimestamp()});tx.update(publicBook,{["directOffers."+data.edition]:{available:data.onlineEnabled&&data.quantity>0&&data.priceCents>0,priceCents:data.priceCents,weightGrams:data.weightGrams}});if(!old.exists()||before!==data.quantity)tx.set(movement,{stockId:id,title:data.title,edition:data.edition,type:old.exists()?"adjustment":"opening",before,after:data.quantity,delta:data.quantity-before,createdAt:serverTimestamp()});});};
 render=async()=>{const rows=await list("stock");if(!valid())return;stock.splice(0,stock.length,...rows);output.replaceChildren();table(output,["Book","Edition","On hand","Price","Unit cost","Threshold","Status"],rows.map(r=>[r.title,r.edition,r.quantity,money(r.priceCents),money(r.costCents),r.lowStockThreshold??5,r.quantity===0?"Out of stock":r.quantity<=(r.lowStockThreshold??5)?"Low stock":"In stock"]));for(const r of rows.filter(r=>r.quantity<=(r.lowStockThreshold??5))){const p=el("p",r.title+" · "+r.edition+" — ",output);const a=el("a","Restock via KDP",p);a.className="portal-action";a.style.display="inline-block";a.style.margin="8px 0";a.style.padding="10px 16px";a.style.textDecoration="none";a.href="https://kdp.amazon.com/en_US/bookshelf";a.target="_blank";a.rel="noopener noreferrer";}const history=await list("movements");if(!valid())return;el("h3","Stock movement history",output);el("p","History begins with this update; older transactions are not reconstructed.",output);table(output,["Recorded","Book","Edition","Type","Before","Change","After","Order"],history.sort((a,b)=>(b.createdAt?.seconds??0)-(a.createdAt?.seconds??0)).map(r=>[r.createdAt?.toDate().toLocaleString("en-NZ")??"Pending",r.title,r.edition,r.type,r.before,r.delta,r.after,r.reference??""]));};
 const fill=()=>{const r=stock.find(x=>x.id===book.value+"--"+edition.value);qty.value=r?.quantity??0;threshold.value=r?.lowStockThreshold??5;price.value=r?r.priceCents/100:"";cost.value=r?r.costCents/100:"";online.checked=r?.onlineEnabled===true;weight.value=r?.weightGrams??0;dimensions.value=r?.dimensions??"";origin.value=r?.origin??"";tariff.value=r?.tariffCode??"";};book.addEventListener("change",fill);edition.addEventListener("change",fill);fill();
 }else if(view==="orders"){
 status.textContent="Record completed, paid offline sales only. Saving deducts stock atomically. No online checkout yet.";
 const reference=input(form,"Unique order reference");
 const date=input(form,"Sale date","date");
 const customer=select(form,"Customer",[["walk-in","Walk-in / anonymous"],...(await list("customers")).map(r=>[r.id,r.name])]);
 const lines=el("div",null,form);lines.className="editor-wide";
 const lineItems=[];
 const estimate=el("p","",form);estimate.className="editor-wide";
 function preview(){let total=0;for(const line of lineItems){const r=stock.find(x=>x.id===line.item.value);const q=Number(line.qty.value);if(r&&Number.isSafeInteger(q)&&q>0)total+=q*r.priceCents;}estimate.textContent="Estimated total: "+money(total)+" (prices checked on save)";}
 function addLine(){if(lineItems.length>=50)return;const row=el("div",null,lines);row.className="bookshelf-controls";const item=select(row,"Stock item",stock.filter(r=>r.quantity>0).map(r=>[r.id,r.title+" · "+r.edition+" ("+r.quantity+" available)"]));const qty=input(row,"Quantity","number");qty.min=1;qty.step=1;qty.value=1;const line={item,qty,row};lineItems.push(line);const remove=el("button","Remove item",row);remove.type="button";remove.addEventListener("click",()=>{if(lineItems.length===1)return;lineItems.splice(lineItems.indexOf(line),1);row.remove();preview();});item.addEventListener("change",preview);qty.addEventListener("input",preview);preview();}
 const add=el("button","Add another book",form);add.type="button";add.addEventListener("click",addLine);addLine();
 save=async()=>{
 const ref=reference.value.trim(),saleDate=date.value,customerId=customer.value;
 if(!ref||!saleDate||!customerId)throw Error("Complete order fields.");
 const quantities=new Map();
 for(const line of lineItems){const q=integer(line.qty.value),id=line.item.value;if(!q||!id)throw Error("Choose a stock item and quantity.");quantities.set(id,integer(String((quantities.get(id)||0)+q)));}
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ref.toLowerCase()));
 const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
 const order=doc(col("orders"),id);
 const entries=[...quantities].map(([stockId,quantity])=>({stockId,quantity,ref:doc(col("stock"),stockId),movement:doc(col("movements"))}));
 await runTransaction(db,async tx=>{
 const existing=await tx.get(order);if(existing.exists())throw Error("Order reference already exists.");
 const snapshots=await Promise.all(entries.map(e=>tx.get(e.ref)));const bookRefs=[...new Set(snapshots.filter(x=>x.exists()).map(x=>x.data().bookId))].map(id=>doc(db,"books",id));const bookSnaps=await Promise.all(bookRefs.map(ref=>tx.get(ref)));
 const items=entries.map((e,i)=>{const snap=snapshots[i];if(!snap.exists())throw Error("Stock item no longer exists.");const r=snap.data();if(r.quantity<e.quantity)throw Error("Insufficient stock: "+r.title+" · "+r.edition);const expected=stock.find(x=>x.id===e.stockId);if(!expected||expected.priceCents!==r.priceCents)throw Error("Price changed. Reopen orders before saving.");return {stockId:e.stockId,title:r.title,edition:r.edition,quantity:e.quantity,unitPriceCents:r.priceCents,unitCostCents:r.costCents,totalCents:e.quantity*r.priceCents,costCents:e.quantity*r.costCents};});
 const totalCents=items.reduce((n,r)=>n+r.totalCents,0),costCents=items.reduce((n,r)=>n+r.costCents,0);if(!Number.isSafeInteger(totalCents)||!Number.isSafeInteger(costCents))throw Error("Order total out of range.");
 entries.forEach((e,i)=>{const r=snapshots[i].data(),after=r.quantity-e.quantity;tx.update(e.ref,{quantity:after,updatedAt:serverTimestamp()});if(bookSnaps.some(b=>b.id===r.bookId&&b.exists()))tx.update(doc(db,"books",r.bookId),{["directOffers."+r.edition]:{available:r.onlineEnabled===true&&after>0&&r.priceCents>0,priceCents:r.priceCents,weightGrams:r.weightGrams??0}});tx.set(e.movement,{stockId:e.stockId,title:r.title,edition:r.edition,type:"sale",before:r.quantity,after,delta:-e.quantity,reference:ref,orderId:id,createdAt:serverTimestamp()});});
 tx.set(order,{schemaVersion:2,reference:ref,date:saleDate,customerId,items,quantity:items.reduce((n,r)=>n+r.quantity,0),totalCents,costCents,createdAt:serverTimestamp()});
 });
 };
 render=async()=>{const rows=await list("orders");if(!valid())return;output.replaceChildren();table(output,["Reference","Date","Items","Qty","Total","Status"],rows.sort((a,b)=>b.date.localeCompare(a.date)).map(r=>[r.reference,r.date,Array.isArray(r.items)?r.items.map(i=>i.quantity+" × "+i.title+" · "+i.edition).join("; "):r.title+" · "+r.edition,r.quantity,money(r.totalCents),r.refunded?"Refunded":"Paid"]));
 const gross=rows.reduce((n,r)=>n+r.totalCents,0),refunds=rows.reduce((n,r)=>n+(r.refundCents??0),0),cost=rows.reduce((n,r)=>n+r.costCents-(r.returnedCostCents??0),0);
 el("h3","Direct sales performance",output);table(output,["Gross sales","Refunds","Net sales","Cost of goods","Gross margin"],[[money(gross),money(refunds),money(gross-refunds),money(cost),money(gross-refunds-cost)]]);
 for(const r of rows){const panel=el("div",null,output);panel.className="dashboard-content";el("h4",r.reference,panel);if(r.refunded){el("p","Refunded · "+(r.refundReason??""),panel);continue;}
 const correction=el("form",null,panel);correction.className="editor-fields";const newDate=input(correction,"Correct sale date","date");newDate.value=r.date;const reason=input(correction,"Correction reason");const edit=el("button","Save date correction",correction);edit.type="submit";
 correction.addEventListener("submit",async e=>{e.preventDefault();if(!valid()||edit.disabled)return;edit.disabled=true;try{const d=newDate.value,why=reason.value.trim();if(!d||!why)throw Error("Enter date and reason.");const target=doc(col("orders"),r.id),audit=doc(col("orderEvents"));await runTransaction(db,async tx=>{const old=await tx.get(target);if(!old.exists()||old.data().refunded||old.data().date!==r.date)throw Error("Order changed. Reload.");tx.update(target,{date:d,updatedAt:serverTimestamp()});tx.set(audit,{orderId:r.id,type:"date-correction",before:r.date,after:d,reason:why,createdAt:serverTimestamp()});});if(valid())await render();}catch(e){if(valid())status.textContent=e.message;}finally{edit.disabled=false;}});
 const refund=el("form",null,panel);refund.className="editor-fields";const why=input(refund,"Refund reason");const label=el("label","All items returned in saleable condition",refund);const restock=el("input",null,label);restock.type="checkbox";const btn=el("button","Record full refund",refund);btn.type="submit";
 refund.addEventListener("submit",async e=>{e.preventDefault();if(!valid()||btn.disabled)return;const reason=why.value.trim(),restore=restock.checked;if(!reason||!window.confirm("Record a full refund of "+money(r.totalCents)+"? This records an already completed refund; it does not transfer money."))return;btn.disabled=true;try{const target=doc(col("orders"),r.id),audit=doc(col("orderEvents"));await runTransaction(db,async tx=>{const snap=await tx.get(target);if(!snap.exists()||snap.data().refunded)throw Error("Order already refunded or missing.");const old=snap.data();const items=old.items??[{stockId:old.stockId,title:old.title,edition:old.edition,quantity:old.quantity}];const entries=restore?items.map(i=>({i,ref:doc(col("stock"),i.stockId),movement:doc(col("movements"))})):[];const stocks=await Promise.all(entries.map(x=>tx.get(x.ref)));const bookRefs=[...new Set(stocks.filter(x=>x.exists()).map(x=>x.data().bookId))].map(id=>doc(db,"books",id));const bookSnaps=await Promise.all(bookRefs.map(ref=>tx.get(ref)));entries.forEach((x,j)=>{if(!stocks[j].exists())throw Error("Stock record missing.");const before=stocks[j].data().quantity,after=before+x.i.quantity;tx.update(x.ref,{quantity:after,updatedAt:serverTimestamp()});const stockRow=stocks[j].data();if(bookSnaps.some(b=>b.id===stockRow.bookId&&b.exists()))tx.update(doc(db,"books",stockRow.bookId),{["directOffers."+stockRow.edition]:{available:stockRow.onlineEnabled===true&&after>0&&stockRow.priceCents>0,priceCents:stockRow.priceCents,weightGrams:stockRow.weightGrams??0}});tx.set(x.movement,{stockId:x.i.stockId,title:x.i.title,edition:x.i.edition,type:"refund-return",before,after,delta:x.i.quantity,reference:old.reference,orderId:r.id,createdAt:serverTimestamp()});});tx.update(target,{refunded:true,refundCents:old.totalCents,returnedCostCents:restore?old.costCents:0,refundReason:reason,refundedAt:serverTimestamp()});tx.set(audit,{orderId:r.id,type:"full-refund",amountCents:old.totalCents,restocked:restore,reason,createdAt:serverTimestamp()});});if(valid())await render();}catch(e){if(valid())status.textContent=e.message;}finally{btn.disabled=false;}});
 }
 };
 }else if(view==="expenses"){
 status.textContent="Record business expenses in NZD. This is a management ledger, not a tax return.";
 const date=input(form,"Date","date"),description=input(form,"Description"),category=select(form,"Category",["Printing","Shipping","Marketing","Software","Other"].map(v=>[v,v])),amount=input(form,"Amount (NZD)","number");amount.min=".01";amount.step=".01";
 save=async()=>{const value=cents(amount.value);if(!value||!description.value.trim())throw Error("Complete expense fields.");const ref=doc(col("expenses"));const data={date:date.value,description:description.value.trim(),category:category.value,amountCents:value,createdAt:serverTimestamp()};await runTransaction(db,async tx=>tx.set(ref,data));};
 render=async()=>{const rows=await list("expenses");if(!valid())return;output.replaceChildren();const total=rows.reduce((n,r)=>n+r.amountCents,0);el("p","Recorded expenses: "+money(total),output);const orders=await list("orders");if(!valid())return;const net=orders.reduce((n,r)=>n+r.totalCents-(r.refundCents??0),0),cost=orders.reduce((n,r)=>n+r.costCents-(r.returnedCostCents??0),0);el("p","Direct sales net of refunds: "+money(net)+" · Cost of goods: "+money(cost)+" · Gross margin: "+money(net-cost),output);el("p","Expenses shown separately to avoid double-counting printing costs already included in cost of goods. KDP earnings excluded.",output);table(output,["Date","Description","Category","Amount"],rows.map(r=>[r.date,r.description,r.category,money(r.amountCents)]));};
 }else{
 status.textContent="Private customer directory. Only collect details needed for fulfilling orders.";
 const name=input(form,"Customer name"),email=input(form,"Email","email");email.required=false;
 save=async()=>{if(!name.value.trim())throw Error("Enter a name.");const ref=doc(col("customers"));const data={name:name.value.trim(),email:email.value.trim(),createdAt:serverTimestamp()};await runTransaction(db,async tx=>tx.set(ref,data));};
 render=async()=>{const rows=await list("customers");if(!valid())return;output.replaceChildren();table(output,["Name","Email"],rows.map(r=>[r.name,r.email]));for(const r of rows){const edit=el("form",null,output);edit.className="editor-fields";const n=input(edit,"Name");n.value=r.name;const em=input(edit,"Email","email");em.required=false;em.value=r.email??"";const save=el("button","Update customer",edit);save.type="submit";const del=el("button","Remove customer details",edit);del.type="button";async function change(remove){if(!valid()||save.disabled)return;if(remove&&!window.confirm("Remove personal details? Order references will be retained."))return;if(!remove&&!n.value.trim())return;save.disabled=del.disabled=true;try{const target=doc(col("customers"),r.id);await runTransaction(db,async tx=>{const old=await tx.get(target);if(!old.exists()||old.data().name!==r.name||old.data().email!==r.email)throw Error("Customer changed. Reload.");if(remove)tx.delete(target);else tx.update(target,{name:n.value.trim(),email:em.value.trim(),updatedAt:serverTimestamp()});});if(valid())await render();}catch(e){if(valid())status.textContent=e.message;}finally{save.disabled=del.disabled=false;}}edit.addEventListener("submit",e=>{e.preventDefault();change(false);});del.addEventListener("click",()=>change(true));}};
 }
 if(!valid())return;
 const button=el("button",view==="inventory"?"Save stock":"Save record",form);button.className="portal-action";button.type="submit";
 const feedback=el("p","",root);feedback.setAttribute("role","status");
 form.addEventListener("submit",async e=>{e.preventDefault();if(!valid()||button.disabled)return;button.disabled=true;try{await save();if(!valid())return;feedback.textContent="Saved successfully.";if(view==="orders"){form.remove();feedback.textContent="Order saved. Reopen Direct Orders to record another sale with refreshed stock.";}else if(view!=="inventory")form.reset();await render();}catch(e){if(valid())feedback.textContent=e.message;}finally{button.disabled=false;}});
 await render();
 }catch(e){if(valid())status.textContent=e.message;}
}
