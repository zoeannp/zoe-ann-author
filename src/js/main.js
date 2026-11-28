import '../css/style.css';
import '../css/components.css';

import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { getPublishedBooks } from '../services/books.js';
import { renderHero } from '../components/hero.js';

renderNavbar();
renderFooter();

getPublishedBooks()
    .then(books => {
        renderHero(books);
    })
    .catch(error => {
        console.error("Firestore error:", error);

        const hero = document.getElementById("featured-book");

        if (hero) {
            hero.textContent = "Unable to load latest release.";
        }
    });