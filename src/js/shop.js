import "../css/style.css";
import "../css/components.css";
import {renderNavbar} from "../components/navbar.js";
import {renderFooter} from "../components/footer.js";
import {sitePath} from "../utils/paths.js";
import {db} from "../services/firebase.js";
import {collection,query,where,getDocsFromServer} from "firebase/firestore";
import {shopEnabled,offers,editions,money,cart,saveCart,addCart} from "../services/shop.js";
import {countries,loadShipping,estimate,cartWeight} from "../services/shipping.js";

renderNavbar();
renderFooter();

const root=document.getElementById("shop-content");
const isCart=new URLSearchParams(location.search).has("cart");
document.getElementById("shop-title").textContent=isCart?"Your cart":"Shop direct";

const el=(tag,text,parent,className="")=>{
  const node=document.createElement(tag);
  if(text!==null)node.textContent=text;
  if(className)node.className=className;
  parent.append(node);
  return node;
};

const button=(label,parent,handler,className="btn btn-primary")=>{
  const b=el("button",label,parent,className);
  b.type="button";
  b.addEventListener("click",()=>{try{handler();}catch(error){alert(error.message);}});
  return b;
};

let books=[],zones=null;
let prefs={country:"NZ",rural:false,parcel:-1};
try{prefs={...prefs,...JSON.parse(sessionStorage.getItem("zoe-ann-shipping-v1")||"{}")};}catch{}

function savePrefs(){
  sessionStorage.setItem("zoe-ann-shipping-v1",JSON.stringify(prefs));
}

function cartSummary(rows){
  let subtotal=0,invalid=false;
  for(const row of rows){
    const book=books.find(b=>b.id===row.id);
    if(!book||!offers(book).includes(row.edition)){invalid=true;continue;}
    subtotal+=book.directOffers[row.edition].priceCents*row.qty;
  }
  const shipping=invalid||!zones?null:estimate(zones,prefs.country,rows,books,prefs.rural,prefs.parcel);
  return {subtotal,shipping,total:shipping===null?null:subtotal+shipping,invalid};
}

function renderCart(){
  root.replaceChildren();
  const rows=cart();
  if(!rows.length){
    const empty=el("section",null,root,"shop-empty");
    el("h2","Your cart is empty",empty);
    el("p","A tragic condition, but thankfully reversible.",empty,"shop-muted");
    const shop=el("a","Browse direct editions",empty,"btn btn-primary");
    shop.href=sitePath("shop.html");
    return;
  }

  const layout=el("div",null,root,"cart-layout");
  const items=el("div",null,layout,"cart-items");

  rows.forEach((row,index)=>{
    const book=books.find(b=>b.id===row.id);
    const valid=book&&offers(book).includes(row.edition);
    const card=el("article",null,items,"cart-item");

    if(book?.coverUrl){
      const image=el("img",null,card,"cart-item-cover");
      image.src=sitePath(book.coverUrl);
      image.alt=book.title+" cover";
    }

    const copy=el("div",null,card,"cart-item-copy");
    const title=el("h2",book?.title??"Unavailable book",copy);
    if(book?.slug){
      const link=document.createElement("a");
      link.href=sitePath("book.html")+"?slug="+encodeURIComponent(book.slug);
      link.textContent=title.textContent;
      title.replaceChildren(link);
    }
    el("p",editions[row.edition]??row.edition,copy,"shop-muted");

    if(valid){
      const price=book.directOffers[row.edition].priceCents;
      el("p",money(price)+" each",copy,"cart-price");
      const controls=el("div",null,copy,"quantity-controls");
      const minus=button("−",controls,()=>{const next=[...rows];if(next[index].qty<=1)next.splice(index,1);else next[index]={...next[index],qty:next[index].qty-1};saveCart(next);renderCart();},"quantity-button");
      minus.setAttribute("aria-label","Decrease quantity of "+(book?.title??"item")+" — "+(editions[row.edition]??row.edition));
      el("span",String(row.qty),controls,"quantity-value").setAttribute("aria-label","Quantity "+row.qty);
      const plus=button("+",controls,()=>{if(row.qty>=99)throw Error("Cart quantity limit reached.");const next=[...rows];next[index]={...next[index],qty:next[index].qty+1};saveCart(next);renderCart();},"quantity-button");
      plus.setAttribute("aria-label","Increase quantity of "+(book?.title??"item")+" — "+(editions[row.edition]??row.edition));
      el("strong",money(price*row.qty),copy,"cart-line-total");
    }else{
      el("p","This edition is currently unavailable.",copy,"checkout-warning");
    }

    const remove=button("Remove",copy,()=>{saveCart(rows.filter((_,i)=>i!==index));renderCart();},"cart-remove");
    remove.setAttribute("aria-label","Remove "+(book?.title??"item")+" — "+(editions[row.edition]??row.edition)+" from cart");
  });

  const {subtotal,shipping,total,invalid}=cartSummary(rows);
  const aside=el("aside",null,layout,"order-summary");
  el("h2","Order summary",aside);

  const line=(label,value,strong=false)=>{
    const r=el("div",null,aside,"summary-row");
    el(strong?"strong":"span",label,r);
    el(strong?"strong":"span",value,r);
  };

  line("Subtotal",money(subtotal));

  const shippingBlock=el("div",null,aside,"shipping-picker");
  el("h3","Shipping",shippingBlock);

  if(zones){
    const countryLabel=el("label","Destination",shippingBlock,"checkout-field");
    const country=el("select",null,countryLabel);
    for(const [code,name] of Object.entries(countries)){
      if(!zones[code]?.enabled)continue;
      const option=el("option",name,country);
      option.value=code;
    }
    if(!zones[prefs.country]?.enabled)prefs.country=country.options[0]?.value??"";
    country.value=prefs.country;
    country.addEventListener("change",()=>{prefs.country=country.value;prefs.rural=false;prefs.parcel=-1;savePrefs();renderCart();});

    if(prefs.country==="NZ"){
      const parcelLabel=el("label","Parcel size",shippingBlock,"checkout-field");
      const parcel=el("select",null,parcelLabel);
      [["","Choose parcel size"],["0","Small"],["1","Medium"],["2","Large"],["3","Extra-large"]].forEach(([value,label])=>{
        const option=el("option",label,parcel);option.value=value;
      });
      parcel.value=prefs.parcel>=0?String(prefs.parcel):"";
      parcel.addEventListener("change",()=>{prefs.parcel=parcel.value===""?-1:Number(parcel.value);savePrefs();renderCart();});

      const ruralLabel=el("label","Rural delivery",shippingBlock,"shipping-check");
      const rural=el("input",null,ruralLabel);
      rural.type="checkbox";
      rural.checked=prefs.rural;
      rural.prepend();
      rural.addEventListener("change",()=>{prefs.rural=rural.checked;savePrefs();renderCart();});
    }else{
      const grams=cartWeight(rows,books);
      el("p",grams===null?"Add book weights in Inventory to calculate international shipping.":"Estimated packed weight: "+grams+"g",shippingBlock,"shop-muted");
    }

    if(shipping!==null){
      line("Shipping",money(shipping));
      line("Estimated total",money(total),true);
    }else{
      line("Shipping","Select/complete details");
    }

    if(prefs.country==="US")el("p","US estimates include your configured handling allowance.",aside,"shop-muted");
  }else{
    el("p","Shipping rates have not been configured yet.",shippingBlock,"checkout-warning");
  }

  el("p","Stock is checked again at live checkout and is not reserved while sitting in your cart.",aside,"shop-muted");

  const actions=el("div",null,aside,"cart-actions");
  const continueShopping=el("a","Continue shopping",actions,"btn btn-secondary");
  continueShopping.href=sitePath("shop.html");

  const checkout=el("a","Continue to checkout",actions,"btn btn-primary");
  checkout.href=sitePath("checkout.html");
  if(invalid||shipping===null){
    checkout.setAttribute("aria-disabled","true");
    checkout.classList.add("is-disabled");
    checkout.addEventListener("click",event=>event.preventDefault());
  }
}

function renderShop(){
  root.replaceChildren();
  const intro=el("div",null,root,"shop-intro");
  el("p","Signed and standard editions shipped directly from the author. Prices are in NZD.",intro,"shop-muted");

  const available=books.filter(book=>offers(book).length);
  if(!available.length){
    el("p","No direct-purchase editions are currently available.",root,"shop-empty");
    return;
  }

  const grid=el("div",null,root,"shop-grid");
  for(const book of available){
    const card=el("article",null,grid,"shop-card");
    if(book.coverUrl){
      const cover=el("img",null,card,"shop-cover");
      cover.src=sitePath(book.coverUrl);
      cover.alt=book.title+" cover";
    }
    const body=el("div",null,card,"shop-card-body");
    const heading=el("h2",null,body);
    const title=el("a",book.title,heading);
    title.href=sitePath("book.html")+"?slug="+encodeURIComponent(book.slug);
    if(book.author)el("p","By "+book.author,body,"shop-muted");

    const offerList=el("div",null,body,"shop-offers");
    for(const key of offers(book)){
      const offer=book.directOffers[key];
      const row=el("div",null,offerList,"shop-offer-row");
      const info=el("div",null,row);
      el("strong",editions[key],info);
      el("span",money(offer.priceCents)+" · In stock",info,"shop-muted");
      const add=button("Add to cart",row,()=>{
        addCart(book.id,key);
        status.textContent=book.title+" — "+editions[key]+" added to cart.";
      });
      add.setAttribute("aria-label","Add "+book.title+" — "+editions[key]+" to cart");
    }
  }

  const status=el("p","",root,"shop-status");
  status.setAttribute("role","status");
}

(async()=>{
  try{
    if(!await shopEnabled()){root.textContent="The direct shop is currently closed.";return;}
    const [snap,shipping]=await Promise.all([
      getDocsFromServer(query(collection(db,"books"),where("published","==",true))),
      isCart?loadShipping().catch(()=>null):Promise.resolve(null)
    ]);
    books=snap.docs.map(d=>({...d.data(),id:d.id}));
    zones=shipping;
    if(isCart)renderCart();else renderShop();
  }catch{
    root.textContent="Unable to load the shop. Please refresh and try again.";
  }
})();