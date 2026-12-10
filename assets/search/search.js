/* Site search panel.
 *
 * Any element with [data-site-search] opens it, and "/" opens it from anywhere outside a
 * text field. MiniSearch and /search-index.json (built by tools/build-search-index.py)
 * load on first use, so pages that never open search pay only for this file.
 */
(function () {
    'use strict';

    if (window.__siteSearch) return;
    window.__siteSearch = true;

    var MINISEARCH_URL = 'https://cdn.jsdelivr.net/npm/minisearch@7.2.0/dist/umd/index.js';
    var MINISEARCH_SRI = 'sha384-KuHy7eg9MqWBVrMXJC0WN6q4d3+KBquZ3Htgex79A4REptrDvGOXfAgZ0VOJ1Mdx';
    var MAX_RESULTS = 40;

    var script = document.currentScript;
    var base = script ? script.src.replace(/[^/]*(\?.*)?$/, '') : '/assets/search/';
    var INDEX_URL = (script && script.getAttribute('data-index')) || '/search-index.json';

    var engine = null;      // MiniSearch instance
    var docs = [];          // index docs, by id
    var sections = [];      // [[key, label], ...]
    var loading = null;     // Promise while loading
    var dialog, input, chipsEl, statusEl, listEl;
    var filter = 'all';
    var active = -1;
    var shown = [];         // rendered results
    var opener = null;

    ensureStyles();

    /* ---- Loading ---------------------------------------------------------------- */

    function ensureStyles() {
        if (document.querySelector('link[data-site-search-css]')) return;
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = base + 'search.css';
        link.setAttribute('data-site-search-css', '');
        document.head.appendChild(link);
    }

    function loadMiniSearch() {
        if (window.MiniSearch) return Promise.resolve(window.MiniSearch);
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = MINISEARCH_URL;
            s.integrity = MINISEARCH_SRI;
            s.crossOrigin = 'anonymous';
            s.onload = function () { resolve(window.MiniSearch); };
            s.onerror = function () { reject(new Error('MiniSearch failed to load')); };
            document.head.appendChild(s);
        });
    }

    function load() {
        if (loading) return loading;
        loading = Promise.all([
            loadMiniSearch(),
            fetch(INDEX_URL).then(function (r) {
                if (!r.ok) throw new Error('Index HTTP ' + r.status);
                return r.json();
            })
        ]).then(function (res) {
            var MiniSearch = res[0];
            var data = res[1];
            docs = data.docs;
            sections = data.sections;
            engine = new MiniSearch({
                idField: 'i',
                fields: ['t', 'h', 'd', 'b'],
                extractField: function (doc, field) {
                    if (field === 'h') return doc.h.map(function (h) { return h[0]; }).join('\n');
                    return doc[field];
                },
                searchOptions: {
                    boost: { t: 4, h: 2, d: 1.5 },
                    prefix: true,
                    // Typo tolerance from five letters up, so "card" doesn't also match "care".
                    fuzzy: function (term) { return term.length > 4 ? 0.2 : false; }
                }
            });
            engine.addAll(docs);
            renderChips(null);
        }).catch(function (err) {
            loading = null;
            throw err;
        });
        return loading;
    }

    /* ---- Dialog ----------------------------------------------------------------- */

    var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/>' +
        '<path d="m20 20-3.5-3.5"/></svg>';

    function build() {
        dialog = document.createElement('dialog');
        dialog.className = 'site-search';
        dialog.setAttribute('aria-label', 'Search the site');
        dialog.innerHTML =
            '<div class="ss-bar">' + ICON +
            '<label class="ss-visually-hidden" for="ss-input">Search the site</label>' +
            '<input id="ss-input" class="ss-input" type="search" role="combobox" ' +
            'aria-autocomplete="list" aria-expanded="false" aria-controls="ss-results" ' +
            'autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" ' +
            'placeholder="Search articles, patterns and reports">' +
            '<button type="button" class="ss-close" aria-label="Close search">' +
            '<kbd>Esc</kbd><span class="ss-close-x" aria-hidden="true">&times;</span></button>' +
            '</div>' +
            '<div class="ss-chips" role="group" aria-label="Filter by section"></div>' +
            '<p class="ss-status" role="status" aria-live="polite"></p>' +
            '<ul id="ss-results" class="ss-results" role="listbox" aria-label="Search results"></ul>' +
            '<div class="ss-foot" aria-hidden="true">' +
            '<span><kbd>&uarr;</kbd><kbd>&darr;</kbd> move</span>' +
            '<span><kbd>Enter</kbd> open</span>' +
            '<span><kbd>/</kbd> search again</span></div>';
        document.body.appendChild(dialog);

        input = dialog.querySelector('.ss-input');
        chipsEl = dialog.querySelector('.ss-chips');
        statusEl = dialog.querySelector('.ss-status');
        listEl = dialog.querySelector('.ss-results');

        input.addEventListener('input', run);
        input.addEventListener('keydown', onInputKey);
        dialog.querySelector('.ss-close').addEventListener('click', close);
        chipsEl.addEventListener('click', onChip);
        chipsEl.addEventListener('keydown', onChipKey);
        listEl.addEventListener('click', function (e) {
            if (e.target.closest('a')) close(true);
        });
        listEl.addEventListener('mousemove', function (e) {
            var li = e.target.closest('li[role="option"]');
            if (li) setActive(+li.getAttribute('data-n'), false);
        });
        // Click on the backdrop closes.
        dialog.addEventListener('click', function (e) {
            if (e.target === dialog) close();
        });
        dialog.addEventListener('close', function () {
            document.documentElement.style.overflow = '';
            if (opener && document.contains(opener)) opener.focus();
            opener = null;
        });
    }

    function open() {
        if (!dialog) build();
        if (dialog.open) {
            input.focus();
            input.select();
            return;
        }
        opener = document.activeElement;
        dialog.showModal();
        document.documentElement.style.overflow = 'hidden';
        input.focus();
        input.select();
        var pressed = chipsEl.querySelector('[aria-pressed="true"]');
        if (pressed) pressed.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (!engine) {
            setStatus('Loading search…');
            load().then(run, function () {
                setStatus('Search couldn’t load. Check your connection and try again.');
            });
        } else {
            run();
        }
    }

    function close(navigating) {
        if (!dialog || !dialog.open) return;
        if (navigating === true) opener = null;   // let the browser move focus to the target
        dialog.close();
    }

    function setStatus(text) {
        statusEl.textContent = text;
    }

    /* ---- Search + render ---------------------------------------------------------- */

    function labelFor(key) {
        for (var i = 0; i < sections.length; i++) if (sections[i][0] === key) return sections[i][1];
        return key;
    }

    function run() {
        if (!engine || !dialog) return;
        var q = input.value.trim();
        active = -1;

        if (!q) {
            renderChips(null);
            if (filter === 'all') {
                shown = [];
                renderList('Type to search ' + docs.length + ' pages.');
                setStatus('');
                return;
            }
            var inSection = docs.filter(function (d) { return d.s === filter; });
            shown = inSection.slice(0, MAX_RESULTS).map(function (d) { return present(d, null, null); });
            renderList();
            setStatus(inSection.length > shown.length
                ? 'Showing ' + shown.length + ' of ' + inSection.length + ' pages in ' + labelFor(filter) + '. Type to narrow.'
                : inSection.length + ' pages in ' + labelFor(filter) + '.');
            return;
        }

        var raw = engine.search(q, { combineWith: 'AND' });
        if (!raw.length) raw = engine.search(q);
        var counts = { all: raw.length };
        raw.forEach(function (r) { var s = docs[r.id].s; counts[s] = (counts[s] || 0) + 1; });
        renderChips(counts);

        var hits = filter === 'all' ? raw : raw.filter(function (r) { return docs[r.id].s === filter; });
        var rx = termRegex(raw.length ? collectTerms(hits.slice(0, MAX_RESULTS)) : []);
        shown = hits.slice(0, MAX_RESULTS).map(function (r) { return present(docs[r.id], r, rx); });

        if (!hits.length) {
            var msg = 'No results for “' + q + '”';
            if (filter !== 'all') {
                msg += ' in ' + labelFor(filter) + (raw.length ? '. ' + raw.length + ' in all sections.' : '.');
            } else {
                msg += '. Try fewer or different words.';
            }
            renderList(msg);
            setStatus('');
            return;
        }
        renderList();
        setStatus(hits.length + (hits.length === 1 ? ' result' : ' results') +
            (filter !== 'all' ? ' in ' + labelFor(filter) : '') +
            (hits.length > shown.length ? ', showing the top ' + shown.length : ''));
    }

    function collectTerms(results) {
        var seen = {};
        results.forEach(function (r) { r.terms.forEach(function (t) { seen[t] = 1; }); });
        input.value.trim().toLowerCase().split(/[\s\p{P}]+/u).forEach(function (t) { if (t) seen[t] = 1; });
        return Object.keys(seen);
    }

    function termRegex(terms) {
        if (!terms.length) return null;
        var alts = terms
            .sort(function (a, b) { return b.length - a.length; })
            .map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
        // Word starts only, so "rag" lights up "RAG" and "rag-based" but not "drag".
        return new RegExp('(?<![\\p{L}\\p{N}])(?:' + alts.join('|') + ')', 'giu');
    }

    function present(doc, result, rx) {
        var heading = null;     // [text, id, offset?]
        var snippet = '';
        var where = -1;

        if (rx) {
            // Prefer the heading that matches the most query words (ties go to one with an
            // id); otherwise use the heading above the first body match.
            var bestScore = 0;
            for (var i = 0; i < doc.h.length; i++) {
                var found = doc.h[i][0].match(rx);
                if (!found) continue;
                var distinct = {};
                found.forEach(function (f) { distinct[f.toLowerCase()] = 1; });
                var score = Object.keys(distinct).length * 2 + (doc.h[i][1] ? 1 : 0);
                if (score > bestScore) { bestScore = score; heading = doc.h[i]; }
            }
            rx.lastIndex = 0;
            var m = rx.exec(doc.b);
            if (m) {
                where = m.index;
                snippet = window_(doc.b, where);
                if (!heading) {
                    for (var j = doc.h.length - 1; j >= 0; j--) {
                        var h = doc.h[j];
                        if (h.length > 2 && h[2] <= where && h[1]) { heading = h; break; }
                    }
                }
            }
        }
        if (!snippet) snippet = doc.d || doc.b.slice(0, 180);

        var href = doc.u + (heading && heading[1] ? '#' + encodeURIComponent(heading[1]) : '');
        return {
            href: href,
            title: mark(doc.t, rx),
            where: '<b>' + esc(labelFor(doc.s)) + '</b>' +
                (heading ? ' / ' + mark(heading[0], rx) : ''),
            snippet: mark(snippet, rx)
        };
    }

    function window_(text, at) {
        var start = Math.max(0, at - 70);
        if (start > 0) {
            var sp = text.indexOf(' ', start);
            if (sp !== -1 && sp < at) start = sp + 1;
        }
        var end = Math.min(text.length, start + 220);
        var sp2 = text.lastIndexOf(' ', end);
        if (end < text.length && sp2 > at) end = sp2;
        return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function mark(text, rx) {
        if (!rx) return esc(text);
        var out = '';
        var last = 0;
        rx.lastIndex = 0;
        var m;
        while ((m = rx.exec(text)) !== null) {
            if (!m[0]) { rx.lastIndex++; continue; }
            out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
            last = m.index + m[0].length;
        }
        return out + esc(text.slice(last));
    }

    function renderList(emptyMessage) {
        if (!shown.length) {
            listEl.innerHTML = emptyMessage
                ? '<li class="ss-empty" role="presentation">' + esc(emptyMessage) + '</li>' : '';
            input.setAttribute('aria-expanded', 'false');
            input.removeAttribute('aria-activedescendant');
            return;
        }
        listEl.innerHTML = shown.map(function (r, n) {
            return '<li role="option" id="ss-opt-' + n + '" data-n="' + n + '" aria-selected="false">' +
                '<a href="' + esc(r.href) + '" tabindex="-1">' +
                '<span class="ss-where">' + r.where + '</span>' +
                '<span class="ss-title">' + r.title + '</span>' +
                '<span class="ss-snippet">' + r.snippet + '</span>' +
                '</a></li>';
        }).join('');
        listEl.scrollTop = 0;
        input.setAttribute('aria-expanded', 'true');
        setActive(0, false);
    }

    function setActive(n, scroll) {
        if (!shown.length) return;
        n = Math.max(0, Math.min(shown.length - 1, n));
        var prev = listEl.querySelector('[aria-selected="true"]');
        if (prev) prev.setAttribute('aria-selected', 'false');
        var li = document.getElementById('ss-opt-' + n);
        li.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', li.id);
        active = n;
        if (scroll) li.scrollIntoView({ block: 'nearest' });
    }

    function renderChips(counts) {
        if (!chipsEl || !sections.length) return;
        if (!chipsEl.firstChild) {
            chipsEl.innerHTML = [['all', 'All']].concat(sections).map(function (s) {
                return '<button type="button" class="ss-chip" data-s="' + esc(s[0]) + '" aria-pressed="' +
                    (s[0] === filter) + '">' + esc(s[1]) + '<span class="ss-count"></span></button>';
            }).join('');
        }
        Array.prototype.forEach.call(chipsEl.children, function (b) {
            var key = b.getAttribute('data-s');
            var c = counts ? counts[key] || 0 : null;
            b.lastChild.textContent = c === null ? '' : String(c);
            b.classList.toggle('is-empty', c === 0);
            b.setAttribute('aria-label', b.firstChild.textContent + (c === null ? '' : ', ' + c + ' results'));
        });
    }

    /* ---- Interaction -------------------------------------------------------------- */

    function onChip(e) {
        var b = e.target.closest('.ss-chip');
        if (!b) return;
        filter = b.getAttribute('data-s');
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        Array.prototype.forEach.call(chipsEl.children, function (c) {
            c.setAttribute('aria-pressed', String(c === b));
        });
        run();
    }

    function onChipKey(e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var chips = Array.prototype.slice.call(chipsEl.children);
        var i = chips.indexOf(document.activeElement);
        if (i === -1) return;
        e.preventDefault();
        var next = chips[(i + (e.key === 'ArrowRight' ? 1 : -1) + chips.length) % chips.length];
        next.focus();
        next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function onInputKey(e) {
        if (e.isComposing) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (shown.length) setActive(active + (e.key === 'ArrowDown' ? 1 : -1), true);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            var r = shown[active < 0 ? 0 : active];
            if (!r) return;
            if (e.ctrlKey || e.metaKey) {
                window.open(r.href, '_blank', 'noopener');
            } else {
                close(true);
                location.href = r.href;
            }
        } else if (e.key === 'Escape') {
            // type=search would clear the text first; close straight away instead.
            e.preventDefault();
            close();
        }
    }

    function isEditable(el) {
        if (!el) return false;
        var tag = el.tagName;
        return el.isContentEditable || tag === 'TEXTAREA' || tag === 'SELECT' ||
            (tag === 'INPUT' && !/^(button|checkbox|radio|submit|reset|range|color|file|image)$/i.test(el.type));
    }

    document.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing) return;
        if (isEditable(e.target)) return;
        e.preventDefault();
        open();
    });

    document.addEventListener('click', function (e) {
        var trigger = e.target.closest && e.target.closest('[data-site-search]');
        if (!trigger) return;
        e.preventDefault();
        open();
    });

    // Warm up on intent so the panel is ready by the time it opens.
    function warm(e) {
        if (e.target.closest && e.target.closest('[data-site-search]')) load().catch(function () {});
    }
    document.addEventListener('pointerover', warm);
    document.addEventListener('focusin', warm);

    /* ---- Deep links into pages that render their content after load ------------- */

    // Articles rendered from hidden markdown create their heading ids late, so the
    // browser's own jump to #id misses. Wait for the element, then scroll to it.
    function scrollToLateHash() {
        var id = decodeURIComponent(location.hash.slice(1));
        if (!id || document.getElementById(id)) return;
        var obs = new MutationObserver(function () {
            var el = document.getElementById(id);
            if (!el) return;
            obs.disconnect();
            requestAnimationFrame(function () { el.scrollIntoView(); });
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });
        setTimeout(function () { obs.disconnect(); }, 8000);
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scrollToLateHash);
    } else {
        scrollToLateHash();
    }

    window.SiteSearch = { open: open, close: close };
})();
