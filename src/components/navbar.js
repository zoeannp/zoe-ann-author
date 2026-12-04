import {shopEnabled,cart} from "../services/shop.js";
import {sitePath} from "../utils/paths.js";

export function renderNavbar() {
    const host=document.getElementById("navbar");
    if(!host)return;

    host.innerHTML=`
      <a class="skip-link" href="#main-content">Skip to main content</a>
      <nav class="navbar" aria-label="Main navigation">
        <div class="container nav-container">
          <a href="${sitePath("")}" class="nav-brand" aria-label="Zoe Ann — home">Zoe Ann</a>
          <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="main-nav-links" aria-label="Open main menu">Menu</button>
          <ul class="nav-links" id="main-nav-links">
            <li><a href="${sitePath("")}">Home</a></li>
            <li><a href="${sitePath("books.html")}">Books</a></li>
            <li><a href="${sitePath("about.html")}">About</a></li>
            <li><a href="${sitePath("contact.html")}">Contact</a></li>
          </ul>
        </div>
      </nav>`;

    const toggle=host.querySelector(".nav-toggle");
    const links=host.querySelector(".nav-links");

    const markCurrent=()=>{
      const current=new URL(window.location.href);
      for(const link of links.querySelectorAll("a")){
        const target=new URL(link.href);
        const samePath=target.pathname===current.pathname || (target.pathname===sitePath()&&current.pathname===sitePath("index.html"));
        const sameCart=(target.searchParams.has("cart")===current.searchParams.has("cart"));
        if(samePath&&sameCart)link.setAttribute("aria-current","page");
        else link.removeAttribute("aria-current");
      }
    };

    toggle.addEventListener("click",()=>{
      const open=toggle.getAttribute("aria-expanded")!=="true";
      toggle.setAttribute("aria-expanded",String(open));
      toggle.setAttribute("aria-label",open?"Close main menu":"Open main menu");
      links.classList.toggle("is-open",open);
    });

    shopEnabled().then(enabled=>{
      if(!enabled){markCurrent();return;}
      for(const [label,path] of [["Shop","shop.html"],["Cart","shop.html?cart=1"]]){
        const li=document.createElement("li");
        const a=document.createElement("a");
        a.href=sitePath(path);
        a.textContent=label;
        li.append(a);
        links.append(li);
        if(label==="Cart"){
          const update=()=>{
            const quantity=cart().reduce((total,row)=>total+row.qty,0);
            a.textContent="Cart ("+quantity+")";
            a.setAttribute("aria-label","Shopping cart, "+quantity+" item"+(quantity===1?"":"s"));
          };
          update();
          window.addEventListener("cart-change",update);
          window.addEventListener("storage",update);
        }
      }
      markCurrent();
    }).catch(markCurrent);
}