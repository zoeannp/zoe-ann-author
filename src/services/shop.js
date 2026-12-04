import {db} from "./firebase.js";
import {doc,getDocFromServer} from "firebase/firestore";
export const editions={"paperback":"Paperback","signed-paperback":"Signed paperback","hardcover":"Hardcover","signed-hardcover":"Signed hardcover"};
export const money=c=>new Intl.NumberFormat("en-NZ",{style:"currency",currency:"NZD",currencyDisplay:"code"}).format(c/100);
export async function shopEnabled(){try{return (await getDocFromServer(doc(db,"publicSettings","storefront"))).data()?.enabled===true;}catch{return false;}}
export function offers(book){return Object.keys(editions).filter(k=>book.directOffers?.[k]?.available===true&&Number.isSafeInteger(book.directOffers[k].priceCents)&&book.directOffers[k].priceCents>0);}
const key="zoe-ann-cart-v1";
export function cart(){try{const rows=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(rows)?rows.filter(r=>r&&typeof r.id==="string"&&Object.hasOwn(editions,r.edition)&&Number.isInteger(r.qty)&&r.qty>=1&&r.qty<=99).slice(0,100):[];}catch{return [];}}
export function saveCart(rows){localStorage.setItem(key,JSON.stringify(rows));window.dispatchEvent(new Event("cart-change"));}
export function addCart(id,edition){const rows=cart(),row=rows.find(r=>r.id===id&&r.edition===edition);if(row){if(row.qty>=99)throw Error("Cart quantity limit reached.");row.qty++;}else{if(rows.length>=100)throw Error("Cart item limit reached.");rows.push({id,edition,qty:1});}saveCart(rows);}
