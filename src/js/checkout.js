import "../css/style.css";
import "../css/components.css";
import {renderNavbar} from "../components/navbar.js";
import {renderFooter} from "../components/footer.js";
import {sitePath} from "../utils/paths.js";
import {db} from "../services/firebase.js";
import {collection,query,where,getDocsFromServer} from "firebase/firestore";
import {shopEnabled,cart,offers,editions,money} from "../services/shop.js";
import {countries,loadShipping,estimate} from "../services/shipping.js";

renderNavbar();
renderFooter();

const root=document.getElementById("checkout-content");
const el=(tag,text,parent,className="")=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;if(className)n.className=className;parent.append(n);return n;};
const rows=cart();
let books=[],zones=null;
let prefs={country:"NZ",rural:false,parcel:-1};
try{prefs={...prefs,...JSON.parse(sessionStorage.getItem("zoe-ann-shipping-v1")||"{}")};}catch{}

function summary(){
  let subtotal=0,invalid=false;
  for(const r of rows){
    const book=books.find(b=>b.id===r.id);
    const valid=book&&offers(book).includes(r.edition);
    if(!valid){invalid=true;continue;}
    subtotal+=book.directOffers[r.edition].priceCents*r.qty;
  }
  const shipping=invalid?null:estimate(zones,prefs.country,rows,books,prefs.rural,prefs.parcel);
  return {subtotal,shipping,total:shipping===null?null:subtotal+shipping,invalid};
}

function render(){
  root.replaceChildren();
  if(!rows.length){
    el("p","Your cart is empty.",root,"shop-empty");
    const a=el("a","Return to shop",root,"btn btn-primary");a.href=sitePath("shop.html");
    return;
  }
  const {subtotal,shipping,total,invalid}=summary();
  const grid=el("div",null,root,"checkout-layout");
  const form=el("form",null,grid,"checkout-form");
  el("h2","Delivery details",form);
  const privacyNote=el("p",null,form,"shop-muted");
  privacyNote.append(document.createTextNode("These details are not submitted or stored yet. Stripe checkout will handle the live order flow once connected. Read the "));
  const privacyLink=el("a","privacy statement",privacyNote);
  privacyLink.href=sitePath("privacy.html");
  privacyNote.append(document.createTextNode(" to see how personal information is handled."));
  const fields=[["Full name","text","name"],["Email","email","email"],["Address line 1","text","address1"],["Address line 2","text","address2"],["Town / city","text","city"],["Region / state","text","region"],["Postcode / ZIP","text","postcode"]];
  for(const [label,type,name] of fields){
    const l=el("label",label,form,"checkout-field");
    const i=el("input",null,l);i.type=type;i.name=name;i.autocomplete=name==="name"?"name":name==="email"?"email":name==="postcode"?"postal-code":"shipping "+(name==="address1"?"address-line1":name==="address2"?"address-line2":name==="city"?"address-level2":name==="region"?"address-level1":"");
    if(!["address2"].includes(name))i.required=true;
  }
  const countryLabel=el("label","Country",form,"checkout-field");
  const select=el("select",null,countryLabel);
  for(const [code,name] of Object.entries(countries)){if(zones?.[code]?.enabled){const o=el("option",name,select);o.value=code;}}
  select.value=prefs.country;
  select.disabled=true;
  el("p","Change delivery country from your cart so the shipping estimate stays consistent.",form,"shop-muted");
  const actions=el("div",null,form,"checkout-actions");
  const back=el("a","Back to cart",actions,"btn btn-secondary");back.href=sitePath("shop.html")+"?cart=1";
  const pay=el("button","Secure payment coming soon",actions,"btn btn-primary");pay.type="button";pay.disabled=true;
  const note=el("p","Stripe isn't connected yet, so this page cannot place or charge an order.",form,"checkout-notice");
  note.setAttribute("role","status");

  const aside=el("aside",null,grid,"order-summary");
  el("h2","Order summary",aside);
  for(const r of rows){
    const book=books.find(b=>b.id===r.id);
    const item=el("div",null,aside,"summary-row");
    const left=el("div",null,item);
    el("strong",book?.title??"Unavailable book",left);
    el("span",(editions[r.edition]??r.edition)+" × "+r.qty,left,"shop-muted");
    const price=book&&offers(book).includes(r.edition)?book.directOffers[r.edition].priceCents*r.qty:null;
    el("span",price===null?"Unavailable":money(price),item);
  }
  const divider=el("div",null,aside,"summary-divider");
  const addLine=(label,value,strong=false)=>{const row=el("div",null,aside,"summary-row");el(strong?"strong":"span",label,row);el(strong?"strong":"span",value,row);};
  addLine("Subtotal",money(subtotal));
  addLine("Shipping",shipping===null?"Not available":money(shipping));
  if(total!==null)addLine("Estimated total",money(total),true);
  el("p",countries[prefs.country]??prefs.country,aside,"shop-muted");
  if(prefs.country==="US")el("p","US estimate includes the configured handling allowance. Final customs treatment will be validated before live checkout.",aside,"shop-muted");
  if(invalid||shipping===null)el("p","Checkout cannot continue until all cart items and shipping details have a valid estimate.",aside,"checkout-warning");
}

(async()=>{
  try{
    if(!await shopEnabled()){root.textContent="The direct shop is currently closed.";return;}
    const [snap,shipping]=await Promise.all([
      getDocsFromServer(query(collection(db,"books"),where("published","==",true))),
      loadShipping()
    ]);
    books=snap.docs.map(d=>({...d.data(),id:d.id}));
    zones=shipping;
    render();
  }catch{
    root.textContent="Unable to load checkout. Return to the cart and try again.";
  }
})();