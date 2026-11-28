export function renderNavbar() {
    const navbar = document.getElementById('navbar');

    if (!navbar) return;

    navbar.innerHTML = `
        <nav class="navbar">
            <div class="container nav-container">

            <a href="/" class="nav-brand">
                Zoe Ann
            </a>

            <ul class="nav-links">
                <li><a href="/">Home</a></li>
                <li><a href="/books.html">Books</a></li>
                <li><a href="/about.html">About</a></li>
                <li><a href="/contact.html">Contact</a></li>
            </ul>

        </div>
        </nav>
    `
}