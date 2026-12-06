/**
 * Lingbo Huang — Personal Academic Website (lingbohuang.com)
 * Swiss Editorial Index Controller
 */
(function () {
  var THEME_KEY = "lh-theme";
  var dataEl = document.getElementById("site-data");
  var SITE_DATA = dataEl ? JSON.parse(dataEl.textContent) : null;

  var state = {
    themeMode: getStoredThemeMode(),
    filter: "all",
    groupBy: "status",
    search: "",
    expandAll: false
  };

  var mediaQuery = window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

  function getStoredThemeMode() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark" || saved === "auto") {
        return saved;
      }
    } catch (e) {}
    return "auto";
  }

  function applyTheme(mode) {
    state.themeMode = mode;
    var prefersDark = mediaQuery ? mediaQuery.matches : false;
    var resolved = mode === "dark" || (mode === "auto" && prefersDark) ? "dark" : "light";
    var root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-theme-mode", mode);

    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch (e) {}

    var btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      var label = mode === "auto" ? "Auto" : mode === "light" ? "Light" : "Dark";
      btn.textContent = "Theme: " + label;
      btn.setAttribute("aria-label", "Theme mode: " + label + ". Click to switch.");
    }
  }

  function cycleTheme() {
    var next =
      state.themeMode === "auto"
        ? "light"
        : state.themeMode === "light"
        ? "dark"
        : "auto";
    applyTheme(next);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatInlineMarkup(str) {
    var html = escapeHtml(str || "");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return html;
  }

  function isExternalUrl(url) {
    return /^https?:\/\//i.test(url || "");
  }

  function itemMatches(item) {
    if (state.filter === "selected" && !item.selected) return false;
    if (
      state.filter !== "all" &&
      state.filter !== "selected" &&
      (!item.topics || item.topics.indexOf(state.filter) === -1)
    ) {
      return false;
    }

    if (!state.search) return true;
    var q = state.search.toLowerCase();
    var hay = [
      item.title || "",
      item.coauthors || "",
      item.venue || "",
      item.abstract || "",
      (item.badges || []).join(" ")
    ]
      .join(" ")
      .toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function renderPaperRow(item, isTopicView) {
    var hasAbstract = Boolean(item.abstract);
    var hasBib = Boolean(item.bibtex);
    var isExpanded = state.expandAll && hasAbstract;

    var badgesHtml = (item.badges || [])
      .map(function (b) {
        return '<span class="item-badge">' + escapeHtml(b) + "</span>";
      })
      .join("");

    var actions = [];
    if (hasAbstract) {
      actions.push(
        '<button type="button" class="drawer-toggle-btn abstract-toggle-btn" aria-expanded="' +
          (isExpanded ? "true" : "false") +
          '">[Abstract &#9662;]</button>'
      );
    }

    (item.links || []).forEach(function (lnk) {
      var ext = isExternalUrl(lnk.url) || /\.pdf$/i.test(lnk.url);
      var attrs = ext ? ' target="_blank" rel="noopener"' : "";
      actions.push(
        '<a href="' +
          escapeHtml(lnk.url) +
          '" class="inline-link"' +
          attrs +
          ">" +
          escapeHtml(lnk.label) +
          " &#8599;</a>"
      );
    });

    if (hasBib) {
      actions.push(
        '<button type="button" class="drawer-toggle-btn bib-toggle-btn" aria-expanded="false">[BibTeX &#9662;]</button>'
      );
    }

    var venueText = "";
    if (isTopicView && /^\d{4}$/.test((item.venue || "").trim())) {
      venueText = "Working Paper, " + escapeHtml(item.venue.trim());
    } else if (item.venue) {
      venueText = formatInlineMarkup(item.venue);
    }

    var abstractHtml = hasAbstract
      ? '<div class="writing-drawer">' +
        item.abstract
          .split(/\n\n+/)
          .map(function (p) {
            return "<p>" + escapeHtml(p.trim()) + "</p>";
          })
          .join("") +
        "</div>"
      : "";

    var bibHtml = hasBib
      ? '<div class="bibtex-drawer">' +
        '<div class="bibtex-toolbar">' +
        "<span>BibTeX</span>" +
        '<span class="bibtex-actions">' +
        '<button type="button" class="copy-bib-btn" data-bib-id="' +
        escapeHtml(item.id) +
        '">[Copy]</button>' +
        '<a href="/bib/' +
        encodeURIComponent(item.id) +
        '.bib" target="_blank" rel="noopener" class="inline-link">.bib &#8599;</a>' +
        "</span>" +
        "</div>" +
        '<pre class="bibtex-pre">' +
        escapeHtml(item.bibtex) +
        "</pre>" +
        "</div>"
      : "";

    return (
      '<article class="writing-row' +
      (isExpanded ? " expanded" : "") +
      '" id="' +
      escapeHtml(item.id) +
      '" data-row-id="' +
      escapeHtml(item.id) +
      '" data-topics="' +
      escapeHtml((item.topics || []).join(",")) +
      '" data-selected="' +
      (item.selected ? "true" : "false") +
      '">' +
      '<div class="writing-main research-grid' +
      (hasAbstract ? " has-abstract" : "") +
      '">' +
      '<div class="writing-title-col">' +
      '<div class="writing-title">' +
      '<span class="writing-title-text">' +
      escapeHtml(item.title) +
      "</span>" +
      badgesHtml +
      "</div>" +
      (actions.length ? '<div class="inline-links-bar">' + actions.join("") + "</div>" : "") +
      "</div>" +
      '<div class="writing-authors">' +
      escapeHtml(item.coauthors || "") +
      "</div>" +
      '<div class="writing-venue">' +
      venueText +
      "</div>" +
      "</div>" +
      abstractHtml +
      bibHtml +
      "</article>"
    );
  }

  function renderSectionShell(id, num, title, colRightLabel, rowsHtml, count) {
    var countText = count === 1 ? "1 paper" : count + " papers";
    return (
      '<section class="minimal-section" id="' +
      escapeHtml(id) +
      '">' +
      '<div class="section-head">' +
      '<h2 class="section-label"><span class="section-num">' +
      escapeHtml(num) +
      "</span>" +
      escapeHtml(title) +
      "</h2>" +
      '<span class="section-meta">' +
      countText +
      "</span>" +
      "</div>" +
      '<div class="writing-table-head research-grid">' +
      "<div>Paper</div>" +
      "<div>Coauthors</div>" +
      "<div>" +
      escapeHtml(colRightLabel) +
      "</div>" +
      "</div>" +
      '<div class="writing-list">' +
      rowsHtml +
      "</div>" +
      "</section>"
    );
  }

  function renderSections() {
    if (!SITE_DATA) return;
    var container = document.getElementById("sections-container");
    var emptyEl = document.getElementById("empty-state");
    if (!container) return;

    var wps = (SITE_DATA.workingPapers || []).filter(itemMatches);
    var pubs = (SITE_DATA.publications || []).filter(itemMatches);
    var totalShown = wps.length + pubs.length;

    if (state.groupBy === "status") {
      var html = "";
      if (wps.length) {
        var wpRows = wps
          .map(function (item) {
            return renderPaperRow(item, false);
          })
          .join("");
        html += renderSectionShell(
          "working-papers",
          "01",
          "Working Papers",
          "Year",
          wpRows,
          wps.length
        );
      }

      if (pubs.length) {
        var mainPubs = pubs.filter(function (p) {
          return p.group !== "other";
        });
        var otherPubs = pubs.filter(function (p) {
          return p.group === "other";
        });
        var pubRows = mainPubs
          .map(function (item) {
            return renderPaperRow(item, false);
          })
          .join("");
        if (otherPubs.length) {
          pubRows += '<div class="sub-section-head">Other Publications</div>';
          pubRows += otherPubs
            .map(function (item) {
              return renderPaperRow(item, false);
            })
            .join("");
        }
        html += renderSectionShell(
          "publications",
          "02",
          "Peer-Reviewed Publications",
          "Venue",
          pubRows,
          pubs.length
        );
      }

      container.innerHTML = html;
    } else {
      var allItems = [].concat(wps, pubs);
      var htmlTopic = "";
      var idx = 0;

      (SITE_DATA.topics || []).forEach(function (topic) {
        var matched = allItems.filter(function (item) {
          if (!item.topics || !item.topics.length) return false;
          if (state.filter === topic.id) {
            return item.topics.indexOf(topic.id) !== -1;
          }
          return item.topics[0] === topic.id;
        });

        if (!matched.length) return;
        idx += 1;
        var num = idx < 10 ? "0" + idx : String(idx);
        var rowsHtml = matched
          .map(function (item) {
            return renderPaperRow(item, true);
          })
          .join("");
        htmlTopic += renderSectionShell(
          "topic-" + topic.id,
          num,
          topic.label,
          "Venue / Status",
          rowsHtml,
          matched.length
        );
      });

      container.innerHTML = htmlTopic;
    }

    if (emptyEl) {
      emptyEl.hidden = totalShown > 0;
    }

    updateTopNavLabels();
    syncExpandButton();
  }

  function updateTopNavLabels() {
    var navEl = document.getElementById("section-jump-nav");
    if (!navEl) return;
    if (state.groupBy === "status") {
      navEl.innerHTML =
        '<a href="#working-papers"><span class="nav-num">01</span>Working Papers</a>' +
        '<a href="#publications"><span class="nav-num">02</span>Peer-Reviewed Publications</a>';
    } else {
      var links = [];
      var sections = document.querySelectorAll("#sections-container .minimal-section");
      sections.forEach(function (sec) {
        var labelEl = sec.querySelector(".section-label");
        var numEl = sec.querySelector(".section-num");
        if (!labelEl || !numEl) return;
        var numText = numEl.textContent.trim();
        var titleText = labelEl.textContent.replace(numText, "").trim();
        links.push(
          '<a href="#' +
            escapeHtml(sec.id) +
            '"><span class="nav-num">' +
            escapeHtml(numText) +
            "</span>" +
            escapeHtml(titleText) +
            "</a>"
        );
      });
      navEl.innerHTML = links.join("");
    }
  }

  function syncExpandButton() {
    var btn = document.getElementById("expand-all-btn");
    if (!btn) return;
    btn.textContent = state.expandAll ? "[Collapse Abstracts]" : "[Expand Abstracts]";
    btn.setAttribute("aria-pressed", state.expandAll ? "true" : "false");
  }

  function syncControlsUi() {
    document.querySelectorAll(".topic-tag[data-filter]").forEach(function (btn) {
      var active = btn.getAttribute("data-filter") === state.filter;
      btn.classList.toggle("active-topic", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    document.querySelectorAll(".group-btn[data-group]").forEach(function (btn) {
      var active = btn.getAttribute("data-group") === state.groupBy;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    var searchInput = document.getElementById("paper-search");
    if (searchInput && searchInput.value !== state.search) {
      searchInput.value = state.search;
    }
  }

  function toggleAbstractRow(rowEl, forceOpen) {
    if (!rowEl || !rowEl.querySelector(".writing-drawer")) return;
    var next = typeof forceOpen === "boolean" ? forceOpen : !rowEl.classList.contains("expanded");
    rowEl.classList.toggle("expanded", next);
    var btn = rowEl.querySelector(".abstract-toggle-btn");
    if (btn) {
      btn.setAttribute("aria-expanded", next ? "true" : "false");
    }
  }

  function toggleBibRow(rowEl) {
    if (!rowEl || !rowEl.querySelector(".bibtex-drawer")) return;
    var next = !rowEl.classList.contains("bib-expanded");
    rowEl.classList.toggle("bib-expanded", next);
    var btn = rowEl.querySelector(".bib-toggle-btn");
    if (btn) {
      btn.setAttribute("aria-expanded", next ? "true" : "false");
    }
  }

  function copyBibtex(btn) {
    var row = btn.closest(".writing-row");
    if (!row) return;
    var pre = row.querySelector(".bibtex-pre");
    if (!pre) return;
    var text = pre.textContent;

    function markCopied() {
      var orig = btn.textContent;
      btn.textContent = "[Copied \u2713]";
      setTimeout(function () {
        btn.textContent = orig;
      }, 1500);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        markCopied();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  function handleDeepLink() {
    var rawHash = window.location.hash ? window.location.hash.slice(1) : "";
    if (!rawHash) return;

    var slug = rawHash.indexOf("pub-") === 0 ? rawHash.slice(4) : rawHash;
    if (!slug || slug === "working-papers" || slug === "publications") {
      return;
    }

    if (!SITE_DATA) return;
    var all = [].concat(SITE_DATA.workingPapers || [], SITE_DATA.publications || []);
    var exists = all.some(function (p) {
      return p.id === slug;
    });
    if (!exists) return;

    var row = document.querySelector('[data-row-id="' + slug + '"]');
    if (!row) {
      state.filter = "all";
      state.search = "";
      state.groupBy = "status";
      syncControlsUi();
      renderSections();
      row = document.querySelector('[data-row-id="' + slug + '"]');
    }

    if (row) {
      document.querySelectorAll(".writing-row.is-targeted").forEach(function (el) {
        el.classList.remove("is-targeted");
      });
      row.classList.add("is-targeted");
      toggleAbstractRow(row, true);
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function bindEvents() {
    if (mediaQuery) {
      var onMediaChange = function () {
        if (state.themeMode === "auto") {
          applyTheme("auto");
        }
      };
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener("change", onMediaChange);
      } else if (mediaQuery.addListener) {
        mediaQuery.addListener(onMediaChange);
      }
    }

    document.addEventListener("click", function (e) {
      var themeBtn = e.target.closest("#theme-toggle-btn");
      if (themeBtn) {
        cycleTheme();
        return;
      }

      var filterBtn = e.target.closest(".topic-tag[data-filter]");
      if (filterBtn) {
        state.filter = filterBtn.getAttribute("data-filter") || "all";
        syncControlsUi();
        renderSections();
        return;
      }

      var groupBtn = e.target.closest(".group-btn[data-group]");
      if (groupBtn) {
        var nextGroup = groupBtn.getAttribute("data-group");
        if (nextGroup && nextGroup !== state.groupBy) {
          state.groupBy = nextGroup;
          syncControlsUi();
          renderSections();
        }
        return;
      }

      var expandBtn = e.target.closest("#expand-all-btn");
      if (expandBtn) {
        state.expandAll = !state.expandAll;
        document.querySelectorAll("#sections-container .writing-row").forEach(function (row) {
          toggleAbstractRow(row, state.expandAll);
        });
        syncExpandButton();
        return;
      }

      var resetBtn = e.target.closest("#reset-filters-btn");
      if (resetBtn) {
        state.filter = "all";
        state.search = "";
        state.groupBy = "status";
        syncControlsUi();
        renderSections();
        return;
      }

      var copyBtn = e.target.closest(".copy-bib-btn");
      if (copyBtn) {
        e.stopPropagation();
        copyBibtex(copyBtn);
        return;
      }

      var bibBtn = e.target.closest(".bib-toggle-btn");
      if (bibBtn) {
        e.stopPropagation();
        toggleBibRow(bibBtn.closest(".writing-row"));
        return;
      }

      var absBtn = e.target.closest(".abstract-toggle-btn");
      if (absBtn) {
        e.stopPropagation();
        toggleAbstractRow(absBtn.closest(".writing-row"));
        return;
      }

      if (e.target.closest("a") || e.target.closest(".writing-drawer") || e.target.closest(".bibtex-drawer")) {
        return;
      }

      var mainTrigger = e.target.closest(".writing-main.has-abstract");
      if (mainTrigger) {
        toggleAbstractRow(mainTrigger.closest(".writing-row"));
      }
    });

    var searchInput = document.getElementById("paper-search");
    if (searchInput) {
      searchInput.addEventListener("input", function (e) {
        state.search = e.target.value.trim();
        renderSections();
      });
    }

    window.addEventListener("hashchange", handleDeepLink);
  }

  applyTheme(state.themeMode);
  syncControlsUi();
  syncExpandButton();
  bindEvents();
  handleDeepLink();
})();
