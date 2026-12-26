(function () {
  'use strict';

  /* 1. Light / Dark Theme Toggle (follows system preference by default) */
  var toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('ink-theme', next);
      } catch (e) {}
    });
  }

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSchemeChange = function (e) {
      try {
        if (!localStorage.getItem('ink-theme')) {
          document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
        }
      } catch (err) {}
    };
    if (mq.addEventListener) {
      mq.addEventListener('change', onSchemeChange);
    }
  }

  /* 2. Code Copy Buttons */
  var article = document.querySelector('.article-content');
  if (article) {
    var codeContainers = [];
    article.querySelectorAll('.highlight').forEach(function (el) {
      codeContainers.push(el);
    });
    article.querySelectorAll('pre').forEach(function (pre) {
      if (!pre.closest('.highlight')) {
        codeContainers.push(pre);
      }
    });

    codeContainers.forEach(function (block) {
      var wrap = document.createElement('div');
      wrap.className = 'code-block-wrap';
      block.parentNode.insertBefore(wrap, block);
      wrap.appendChild(block);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-code-btn';
      btn.textContent = '复制';
      btn.setAttribute('aria-label', '复制代码');

      btn.addEventListener('click', function () {
        var text = '';
        var tdCodes = block.querySelectorAll('td:last-child code');
        if (tdCodes.length > 0) {
          text = tdCodes[0].innerText;
        } else {
          var codeEl = block.querySelector('code');
          text = codeEl ? codeEl.innerText : block.innerText;
        }

        var onSuccess = function () {
          btn.textContent = '已复制';
          btn.classList.add('is-copied');
          setTimeout(function () {
            btn.textContent = '复制';
            btn.classList.remove('is-copied');
          }, 1600);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(onSuccess).catch(function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand('copy');
            onSuccess();
          } catch (e) {}
          document.body.removeChild(ta);
        }
      });

      wrap.appendChild(btn);
    });

    /* 3. Responsive Table Wrappers */
    article.querySelectorAll('table').forEach(function (table) {
      if (table.closest('.highlight')) return;
      var wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    /* 4. Zero-Dependency Image Lightbox */
    var images = article.querySelectorAll('img');
    if (images.length > 0) {
      var lightbox = document.createElement('div');
      lightbox.className = 'ink-lightbox';
      lightbox.setAttribute('role', 'dialog');
      lightbox.setAttribute('aria-label', '图片预览');
      var lbImg = document.createElement('img');
      lightbox.appendChild(lbImg);
      document.body.appendChild(lightbox);

      var closeLightbox = function () {
        lightbox.classList.remove('is-open');
      };

      lightbox.addEventListener('click', closeLightbox);
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeLightbox();
      });

      images.forEach(function (img) {
        if (img.closest('a')) return;
        img.addEventListener('click', function () {
          lbImg.src = img.currentSrc || img.src;
          lbImg.alt = img.alt || '';
          lightbox.classList.add('is-open');
        });
      });
    }
  }

  /* 5. Desktop Margin TOC Scrollspy */
  var tocAside = document.querySelector('.toc-aside');
  if (tocAside && 'IntersectionObserver' in window) {
    var tocLinks = Array.prototype.slice.call(tocAside.querySelectorAll('a[href^="#"]'));
    var headings = [];
    tocLinks.forEach(function (link) {
      var id = decodeURIComponent(link.getAttribute('href').slice(1));
      var target = document.getElementById(id);
      if (target) headings.push({ el: target, link: link });
    });

    if (headings.length > 0) {
      var setActive = function (activeLink) {
        tocLinks.forEach(function (l) { l.classList.remove('is-active'); });
        if (activeLink) activeLink.classList.add('is-active');
      };

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var found = headings.find(function (h) { return h.el === entry.target; });
            if (found) setActive(found.link);
          }
        });
      }, { rootMargin: '0px 0px -75% 0px', threshold: 0 });

      headings.forEach(function (h) { observer.observe(h.el); });
    }
  }

  /* 6. Back to Top Button */
  var topBtn = document.createElement('button');
  topBtn.type = 'button';
  topBtn.className = 'back-to-top';
  topBtn.setAttribute('aria-label', '返回顶部');
  topBtn.setAttribute('title', '返回顶部');
  topBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>';
  topBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.body.appendChild(topBtn);

  var onScroll = function () {
    if (window.scrollY > 420) {
      topBtn.classList.add('is-visible');
    } else {
      topBtn.classList.remove('is-visible');
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 7. Zero-Dependency Local Search (Lazy-loaded /index.json) */
  var searchModal = document.getElementById('search-modal');
  var searchToggle = document.getElementById('search-toggle');
  var searchInput = document.getElementById('search-input');
  var searchStatus = document.getElementById('search-status');
  var searchResults = document.getElementById('search-results');

  if (searchModal && searchInput && searchResults) {
    var indexData = null;
    var indexLoading = false;
    var selectedIdx = -1;

    var escapeHtml = function (str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    };

    var escapeRegex = function (str) {
      return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    };

    var highlightText = function (text, terms) {
      var safe = escapeHtml(text);
      if (!terms.length) return safe;
      var pattern = new RegExp('(' + terms.map(escapeRegex).join('|') + ')', 'gi');
      return safe.replace(pattern, '<mark>$1</mark>');
    };

    var buildSnippet = function (item, terms) {
      var text = item.content || item.summary || '';
      if (!text) return '';
      var lower = text.toLowerCase();
      var pos = -1;
      for (var i = 0; i < terms.length; i++) {
        var idx = lower.indexOf(terms[i]);
        if (idx !== -1 && (pos === -1 || idx < pos)) pos = idx;
      }
      if (pos === -1) return item.summary || text.slice(0, 120);
      var start = Math.max(0, pos - 36);
      var end = Math.min(text.length, pos + 100);
      return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    };

    var updateSelection = function () {
      var links = searchResults.querySelectorAll('.search-result-link');
      links.forEach(function (link, idx) {
        link.classList.toggle('is-selected', idx === selectedIdx);
        if (idx === selectedIdx) {
          link.scrollIntoView({ block: 'nearest' });
        }
      });
    };

    var renderResults = function (query) {
      var q = query.trim();
      selectedIdx = -1;
      if (!q) {
        searchResults.innerHTML = '';
        searchStatus.textContent = '输入关键词开始搜索（支持空格分隔多词，快捷键 / ）';
        return;
      }
      if (!indexData) {
        searchStatus.textContent = '正在加载索引…';
        return;
      }

      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      var scored = [];

      indexData.forEach(function (item) {
        var titleL = (item.title || '').toLowerCase();
        var tagsL = ((item.tags || []).join(' ') + ' ' + (item.categories || []).join(' ')).toLowerCase();
        var contentL = (item.content || '').toLowerCase();
        var score = 0;

        for (var i = 0; i < terms.length; i++) {
          var t = terms[i];
          var matched = false;
          if (titleL.indexOf(t) !== -1) { score += 10; matched = true; }
          if (tagsL.indexOf(t) !== -1) { score += 5; matched = true; }
          if (contentL.indexOf(t) !== -1) { score += 1; matched = true; }
          if (!matched) return;
        }

        if (score > 0) scored.push({ item: item, score: score });
      });

      scored.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (b.item.date || '').localeCompare(a.item.date || '');
      });

      if (scored.length === 0) {
        searchResults.innerHTML = '';
        searchStatus.textContent = '未找到与“' + q + '”相关的文章';
        return;
      }

      searchStatus.textContent = '找到 ' + scored.length + ' 篇相关文章';
      var html = scored.slice(0, 20).map(function (entry) {
        var it = entry.item;
        var snippet = buildSnippet(it, terms);
        return (
          '<li role="option">' +
            '<a class="search-result-link" href="' + escapeHtml(it.url) + '">' +
              '<div class="search-result-head">' +
                '<span class="search-result-title">' + highlightText(it.title, terms) + '</span>' +
                '<span class="search-result-date">' + escapeHtml(it.date) + '</span>' +
              '</div>' +
              (snippet ? '<p class="search-result-snippet">' + highlightText(snippet, terms) + '</p>' : '') +
            '</a>' +
          '</li>'
        );
      }).join('');
      searchResults.innerHTML = html;
      selectedIdx = 0;
      updateSelection();
    };

    var loadIndex = function () {
      if (indexData || indexLoading) return;
      indexLoading = true;
      var url = searchModal.getAttribute('data-index-url') || '/index.json';
      fetch(url)
        .then(function (res) { return res.json(); })
        .then(function (data) {
          indexData = Array.isArray(data) ? data : [];
          indexLoading = false;
          if (searchInput.value.trim()) renderResults(searchInput.value);
        })
        .catch(function () {
          indexLoading = false;
          searchStatus.textContent = '索引加载失败，请稍后重试';
        });
    };

    var openSearch = function () {
      searchModal.classList.add('is-open');
      searchModal.setAttribute('aria-hidden', 'false');
      loadIndex();
      setTimeout(function () { searchInput.focus(); searchInput.select(); }, 20);
    };

    var closeSearch = function () {
      searchModal.classList.remove('is-open');
      searchModal.setAttribute('aria-hidden', 'true');
    };

    if (searchToggle) {
      searchToggle.addEventListener('click', openSearch);
    }

    searchModal.addEventListener('click', function (e) {
      if (e.target === searchModal) closeSearch();
    });

    searchInput.addEventListener('input', function () {
      renderResults(searchInput.value);
    });

    searchInput.addEventListener('keydown', function (e) {
      var links = searchResults.querySelectorAll('.search-result-link');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (links.length) {
          selectedIdx = (selectedIdx + 1) % links.length;
          updateSelection();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (links.length) {
          selectedIdx = (selectedIdx - 1 + links.length) % links.length;
          updateSelection();
        }
      } else if (e.key === 'Enter' && selectedIdx >= 0 && links[selectedIdx]) {
        e.preventDefault();
        window.location.href = links[selectedIdx].getAttribute('href');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchModal.classList.contains('is-open')) {
        closeSearch();
        return;
      }
      var tag = (e.target && e.target.tagName) || '';
      var isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
      if ((e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        if (searchModal.classList.contains('is-open')) {
          closeSearch();
        } else {
          openSearch();
        }
      }
    });
  }
})();
