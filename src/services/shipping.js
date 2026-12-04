import {db} from "./firebase.js";
import {doc,getDocFromServer} from "firebase/firestore";

export const countries={
  NZ:"🇳🇿 New Zealand",
  AU:"🇦🇺 Australia",
  GB:"🇬🇧 United Kingdom",
  IE:"🇮🇪 Ireland",
  CA:"🇨🇦 Canada",
  US:"🇺🇸 United States"
};

export const defaults={
  NZ:{enabled:true,rates:[1000,1200,1500,2000],rural:600},
  AU:{enabled:true,rates:[2500,3000,4500]},
  GB:{enabled:true,rates:[4500,6000,9500]},
  IE:{enabled:true,rates:[4500,6000,9500]},
  CA:{enabled:true,rates:[4500,6000,9500]},
  US:{enabled:true,rates:[4000,5500,9000],handling:1500}
};

export async function loadShipping(){
  return (await getDocFromServer(doc(db,"publicSettings","shipping"))).data()?.zones??null;
}

export function cartWeight(rows,books){
  let grams=100;
  for(const r of rows){
    const offer=books.find(b=>b.id===r.id)?.directOffers?.[r.edition];
    if(!offer?.available||!Number.isInteger(offer.weightGrams)||offer.weightGrams<=0)return null;
    grams+=r.qty*offer.weightGrams;
  }
  return grams;
}

export function estimate(zones,country,rows,books,rural=false,parcel=-1){
  const z=zones?.[country];
  if(!z?.enabled||!rows.length)return null;

  if(country==="NZ"){
    if(!Array.isArray(z.rates)||!Number.isInteger(parcel)||parcel<0||parcel>3)return null;
    const base=z.rates[parcel],surcharge=rural?z.rural:0;
    return Number.isSafeInteger(base)&&Number.isSafeInteger(surcharge)?base+surcharge:null;
  }

  const weight=cartWeight(rows,books);
  if(weight===null||!Array.isArray(z.rates))return null;
  const bracket=[500,1000,2000].findIndex(limit=>weight<=limit);
  if(bracket<0||!Number.isSafeInteger(z.rates[bracket]))return null;
  const handling=country==="US"?(z.handling??0):0;
  return Number.isSafeInteger(handling)?z.rates[bracket]+handling:null;
}
