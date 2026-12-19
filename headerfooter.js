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

// "Ask AI about this page": a floating link that opens Claude with a short prompt pointing at the
// page's Markdown twin (CI adds <link rel="alternate" type="text/markdown"> to each page's <head>).
// Not on the home page, which has its own Ask AI box. The prompt travels in the URL, so keep it short.
(function addAskAiButton() {
    var SITE = 'https://vikasgoyal.github.io';
    var path = location.pathname;
    if (path === '/' || path === '/index.html' || window.__askAiButton) return;
    window.__askAiButton = true;

    var page = SITE + path;
    var ask = 'Summarize the key ideas, then help me apply them to my situation.';
    var about = 'by Vikas Goyal; the site index is ' + SITE + '/llms.txt';

    function prompt() {
        var link = document.querySelector('link[rel~="alternate"][type="text/markdown"][href]');
        if (link) {
            var md = new URL(link.getAttribute('href'), page).href;
            return 'Read ' + md + ' (the Markdown version of ' + page + ', ' + about + '). ' + ask;
        }
        // Pattern cards (/agentic/patterns/<name>/) have no twin; their text is in llms-full.txt.
        // math/, template/ and for-agents/ sit at the same depth but aren't cards.
        if (/^\/agentic\/patterns\/(?!(math|template|for-agents)\/)[^/]+\/(index\.html)?$/.test(path)) {
            return 'Read ' + SITE + '/agentic/patterns/llms-full.txt and find the pattern at ' + page +
                ' (' + about + '). ' + ask;
        }
        return 'Read ' + page + ' (' + about + '). ' + ask;
    }

    function claudeUrl() {
        return 'https://claude.ai/new?q=' + encodeURIComponent(prompt());
    }

    var CSS =
        '.ask-ai-btn{position:fixed;right:1.25rem;bottom:1.25rem;z-index:900;display:inline-flex;align-items:center;gap:.3rem;' +
        'padding:.5rem .95rem;border:1px solid rgba(255,255,255,.16);border-radius:999px;background:#0f5d44;color:#fff;' +
        'font:600 .82rem/1.2 Manrope,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;letter-spacing:.01em;' +
        'text-decoration:none;box-shadow:0 6px 18px rgba(10,63,48,.22);opacity:.94;transition:background-color .2s ease,opacity .2s ease}' +
        '.ask-ai-btn:visited{color:#fff}' +
        '.ask-ai-btn:hover{background:#0a3f30;color:#fff;text-decoration:none;opacity:1}' +
        '.ask-ai-btn:focus-visible{outline:3px solid #0f5d44;outline-offset:2px;box-shadow:0 0 0 2px #fff;opacity:1}' +
        '@media (max-width:640px){.ask-ai-btn{right:.75rem;bottom:max(.75rem,env(safe-area-inset-bottom));padding:.4rem .75rem;font-size:.74rem}}' +
        '@media (prefers-reduced-motion:reduce){.ask-ai-btn{transition:none}}' +
        '@media print{.ask-ai-btn{display:none!important}}';

    function mount() {
        if (document.getElementById('ask-ai-btn')) return;
        var style = document.createElement('style');
        style.id = 'ask-ai-style';
        style.textContent = CSS;
        document.head.appendChild(style);

        var a = document.createElement('a');
        a.id = 'ask-ai-btn';
        a.className = 'ask-ai-btn';
        a.target = '_blank';
        a.rel = 'noopener';
        a.setAttribute('aria-label', 'Ask AI about this page (opens Claude in a new tab)');
        a.textContent = 'Ask AI about this page ';
        var arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '\u2197';
        a.appendChild(arrow);
        a.href = claudeUrl();
        // Rebuild before use, in case the <head> changed after load.
        ['mouseenter', 'focus', 'click'].forEach(function (ev) {
            a.addEventListener(ev, function () { a.href = claudeUrl(); });
        });
        document.body.appendChild(a);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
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
