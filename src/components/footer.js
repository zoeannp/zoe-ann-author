export function renderFooter() {
    const footer = document.getElementById('footer');

    if (!footer) return;

    const year = new Date().getFullYear();
    
    footer.innerHTML = `
        <div class="site-footer">
            <div class="container footer-container">
                <div class="footer-brand">
                    <h2>Zoe Ann</h2>
                    <p>Romance Author</p>
                </div>
        
        <div class="footer-links">
            <a href="/">Home</a>
            <a href="/books.html">Books</a>
            <a href="/about.html">About</a>
            <a href="/contact.html">Contact</a>
        </div>

        <div class="footer-copyright">
            <p>&copy; ${year} Zoe Ann. All rights reserved.</p>
        </div>
    </div>
    </div>
    `
}