import '../css/style.css';
import '../css/components.css';

import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { getPublishedBooks } from '../services/books.js';

renderNavbar();
renderFooter();

getPublishedBooks()
    .then(books => console.log("Published books:", books))
    .catch(error => console.error("Firestone error:", error));