// Site search: header.html's Search button and the "/" shortcut. Scripts inside the fetched
// header don't run (innerHTML), so load it from here. search.js loads its own CSS.
(function loadSiteSearch() {
    if (document.querySelector('script[data-site-search-js]')) return;
    var s = document.createElement('script');
    s.src = '/assets/search/search.js';
    s.async = true;
    s.setAttribute('data-site-search-js', '');
    document.head.appendChild(s);
})();

document.addEventListener("DOMContentLoaded", function() {
    const headerTarget = document.getElementById('header') || document.getElementById('header-container');
    const footerTarget = document.getElementById('footer') || document.getElementById('footer-container');

    if (headerTarget) {
        fetch('https://vikasgoyal.github.io/header.html')
            .then(response => response.text())
            .then(data => {
                headerTarget.innerHTML = data;
                highlightCurrentNav(headerTarget);
            })
            .catch(error => console.error('Error loading the header:', error));
    }

    if (footerTarget) {
        fetch('https://vikasgoyal.github.io/footer.html')
            .then(response => response.text())
            .then(data => {
                footerTarget.innerHTML = data;
            })
            .catch(error => console.error('Error loading the footer:', error));
    }

});

// Highlight the nav link for the section being viewed (longest matching path wins; Home only on the homepage).
function highlightCurrentNav(root) {
    const path = location.pathname.replace(/index\.html$/, '');
    let best = null;
    let bestLen = 0;
    root.querySelectorAll('.site-shell-nav a[href^="/"]').forEach(function(link) {
        const href = link.getAttribute('href');
        const match = href === '/' ? path === '/' : path.startsWith(href);
        if (match && href.length > bestLen) {
            best = link;
            bestLen = href.length;
        }
    });
    if (best) {
        best.classList.add('nav-highlight');
        best.setAttribute('aria-current', 'page');
    }
}
