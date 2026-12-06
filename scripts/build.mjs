import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "site.yaml");
const TEMPLATE_PATH = path.join(ROOT, "src", "template.html");
const STATIC_DIR = path.join(ROOT, "static");
const PUBLIC_DIR = path.join(ROOT, "public");

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMarkup(str) {
  let html = escapeHtml(str ?? "");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return html;
}

function isExternalUrl(url) {
  return /^https?:\/\//i.test(url || "");
}

function validateAssets(data) {
  const localPaths = new Set();

  if (data.profile?.portrait?.startsWith("/")) {
    localPaths.add(data.profile.portrait);
  }
  if (data.profile?.cvUrl?.startsWith("/")) {
    localPaths.add(data.profile.cvUrl);
  }
  localPaths.add("/favicon.svg");
  localPaths.add("/css/styles.css");
  localPaths.add("/js/app.js");

  const allItems = [...(data.workingPapers || []), ...(data.publications || [])];
  for (const item of allItems) {
    for (const lnk of item.links || []) {
      if (lnk.url && lnk.url.startsWith("/") && !lnk.url.startsWith("/bib/")) {
        localPaths.add(lnk.url);
      }
    }
  }

  const missing = [];
  for (const rel of localPaths) {
    const cleanRel = rel.split("?")[0].replace(/^\/+/, "");
    const abs = path.join(STATIC_DIR, cleanRel);
    if (!fs.existsSync(abs)) {
      missing.push(rel);
    }
  }

  if (missing.length > 0) {
    throw new Error(`Missing local static asset(s):\n  - ${missing.join("\n  - ")}`);
  }
}

function copyDirClean(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".DS_Store") continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirClean(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function renderPaperRow(item) {
  const hasAbstract = Boolean(item.abstract);
  const hasBib = Boolean(item.bibtex);

  const badgesHtml = (item.badges || [])
    .map((b) => `<span class="item-badge">${escapeHtml(b)}</span>`)
    .join("");

  const actions = [];
  if (hasAbstract) {
    actions.push(
      '<button type="button" class="drawer-toggle-btn abstract-toggle-btn" aria-expanded="false">[Abstract &#9662;]</button>'
    );
  }

  for (const lnk of item.links || []) {
    const ext = isExternalUrl(lnk.url) || /\.pdf$/i.test(lnk.url);
    const attrs = ext ? ' target="_blank" rel="noopener"' : "";
    actions.push(
      `<a href="${escapeHtml(lnk.url)}" class="inline-link"${attrs}>${escapeHtml(lnk.label)} &#8599;</a>`
    );
  }

  if (hasBib) {
    actions.push(
      '<button type="button" class="drawer-toggle-btn bib-toggle-btn" aria-expanded="false">[BibTeX &#9662;]</button>'
    );
  }

  const venueText = item.venue ? formatInlineMarkup(item.venue) : "";

  const abstractHtml = hasAbstract
    ? `<div class="writing-drawer">${item.abstract
        .split(/\n\n+/)
        .map((p) => `<p>${escapeHtml(p.trim())}</p>`)
        .join("")}</div>`
    : "";

  const bibHtml = hasBib
    ? `<div class="bibtex-drawer">
        <div class="bibtex-toolbar">
          <span>BibTeX</span>
          <span class="bibtex-actions">
            <button type="button" class="copy-bib-btn" data-bib-id="${escapeHtml(item.id)}">[Copy]</button>
            <a href="/bib/${encodeURIComponent(item.id)}.bib" target="_blank" rel="noopener" class="inline-link">.bib &#8599;</a>
          </span>
        </div>
        <pre class="bibtex-pre">${escapeHtml(item.bibtex)}</pre>
      </div>`
    : "";

  return `<article class="writing-row" id="${escapeHtml(item.id)}" data-row-id="${escapeHtml(item.id)}" data-topics="${escapeHtml((item.topics || []).join(","))}" data-selected="${item.selected ? "true" : "false"}">
      <div class="writing-main research-grid${hasAbstract ? " has-abstract" : ""}">
        <div class="writing-title-col">
          <div class="writing-title"><span class="writing-title-text">${escapeHtml(item.title)}</span>${badgesHtml}</div>
          ${actions.length ? `<div class="inline-links-bar">${actions.join("")}</div>` : ""}
        </div>
        <div class="writing-authors">${escapeHtml(item.coauthors || "")}</div>
        <div class="writing-venue">${venueText}</div>
      </div>
      ${abstractHtml}
      ${bibHtml}
    </article>`;
}

function renderSectionShell(id, num, title, colRightLabel, rowsHtml, count) {
  const countText = count === 1 ? "1 paper" : `${count} papers`;
  return `<section class="minimal-section" id="${escapeHtml(id)}">
      <div class="section-head">
        <h2 class="section-label"><span class="section-num">${escapeHtml(num)}</span>${escapeHtml(title)}</h2>
        <span class="section-meta">${countText}</span>
      </div>
      <div class="writing-table-head research-grid">
        <div>Paper</div>
        <div>Coauthors</div>
        <div>${escapeHtml(colRightLabel)}</div>
      </div>
      <div class="writing-list">
        ${rowsHtml}
      </div>
    </section>`;
}

function renderHeader(data) {
  const p = data.profile;
  const ledgerHtml = (p.ledgerRows || [])
    .map(
      (r) => `<div class="ledger-row ${r.primary ? "ledger-primary" : "ledger-secondary"}">
        <span class="ledger-inst">${escapeHtml(r.label)}</span>
        <span class="ledger-role">${r.value}</span>
      </div>`
    )
    .join("\n      ");

  return `<div class="profile-grid">
        <img src="${escapeHtml(p.portrait)}" alt="${escapeHtml(p.name)}" class="profile-portrait" width="164" height="164" />
        <div class="profile-meta">
          <div class="name-contact-row">
            <h1 class="author-title">${escapeHtml(p.name)}</h1>
            <nav class="site-top-nav" aria-label="Primary Navigation">
              <a href="${escapeHtml(p.cvUrl)}" target="_blank" rel="noopener" class="site-nav-item">CV &#8599;</a>
              <a href="${escapeHtml(p.scholarUrl)}" target="_blank" rel="noopener" class="site-nav-item">Google Scholar &#8599;</a>
              <a href="mailto:${escapeHtml(p.email)}" class="site-nav-item">Email</a>
              <button type="button" id="theme-toggle-btn" class="theme-toggle-btn" aria-label="Theme mode: Auto. Click to switch.">Theme: Auto</button>
            </nav>
          </div>
          <div class="swiss-ledger">
            ${ledgerHtml}
          </div>
        </div>
      </div>
      <nav class="minimal-nav" id="section-jump-nav" aria-label="Sections">
        <a href="#working-papers"><span class="nav-num">01</span>Working Papers</a>
        <a href="#publications"><span class="nav-num">02</span>Peer-Reviewed Publications</a>
      </nav>`;
}

function renderControls(data) {
  const topicButtons = (data.topics || [])
    .map(
      (t) =>
        `<button type="button" class="topic-tag" data-filter="${escapeHtml(t.id)}" aria-pressed="false">${escapeHtml(t.label)}</button>`
    )
    .join("\n        ");

  return `<div class="topic-filter-bar" role="group" aria-label="Filter papers by topic">
        <span class="topic-filter-label">Filter:</span>
        <button type="button" class="topic-tag active-topic" data-filter="all" aria-pressed="true">All</button>
        <button type="button" class="topic-tag" data-filter="selected" aria-pressed="false">Selected</button>
        ${topicButtons}
      </div>
      <div class="utility-actions">
        <div class="group-switch" role="group" aria-label="Group papers by">
          <button type="button" class="group-btn active" data-group="status" aria-pressed="true">Status</button>
          <button type="button" class="group-btn" data-group="topic" aria-pressed="false">Topic</button>
        </div>
        <input type="search" id="paper-search" class="search-input" placeholder="Search papers..." aria-label="Search papers" autocomplete="off" />
        <button type="button" id="expand-all-btn" class="expand-all-btn" aria-pressed="false">[Expand Abstracts]</button>
      </div>`;
}

function renderSections(data) {
  const wps = data.workingPapers || [];
  const pubs = data.publications || [];

  const wpHtml = renderSectionShell(
    "working-papers",
    "01",
    "Working Papers",
    "Year",
    wps.map(renderPaperRow).join("\n"),
    wps.length
  );

  const mainPubs = pubs.filter((p) => p.group !== "other");
  const otherPubs = pubs.filter((p) => p.group === "other");
  let pubRowsHtml = mainPubs.map(renderPaperRow).join("\n");
  if (otherPubs.length) {
    pubRowsHtml += '\n<div class="sub-section-head">Other Publications</div>\n';
    pubRowsHtml += otherPubs.map(renderPaperRow).join("\n");
  }

  const pubHtml = renderSectionShell(
    "publications",
    "02",
    "Peer-Reviewed Publications",
    "Venue",
    pubRowsHtml,
    pubs.length
  );

  return `${wpHtml}\n${pubHtml}`;
}

function renderFooter(data) {
  const p = data.profile;
  const updated = data.site?.lastUpdated || "2026";
  return `<span>${escapeHtml(p.name)} &middot; <a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a></span>
      <span>Center for Economic Research, Shandong University &middot; ${escapeHtml(updated)}</span>`;
}

function writeBibFiles(data) {
  const allItems = [...(data.workingPapers || []), ...(data.publications || [])];
  const bibDir = path.join(PUBLIC_DIR, "bib");
  fs.mkdirSync(bibDir, { recursive: true });

  for (const item of allItems) {
    if (!item.bibtex) continue;
    const content = item.bibtex.trim() + "\n";
    fs.writeFileSync(path.join(bibDir, `${item.id}.bib`), content, "utf8");

    // Preserve legacy Hugo /publication/<slug>/cite.bib endpoints
    const legacyDir = path.join(PUBLIC_DIR, "publication", item.id);
    fs.mkdirSync(legacyDir, { recursive: true });
    fs.writeFileSync(path.join(legacyDir, "cite.bib"), content, "utf8");
  }
}

function writeSupportFiles(data) {
  const baseUrl = (data.site?.url || "https://lingbohuang.com").replace(/\/+$/, "");
  const today = new Date().toISOString().slice(0, 10);

  const redirects = [
    "# Legacy Hugo Blox publication & section redirects",
    "/publication/:slug/ /#pub-:slug 301",
    "/publication/:slug /#pub-:slug 301",
    "/publication/ /#publications 301",
    "/publication /#publications 301",
    "/experience/ / 301",
    "/experience / 301",
    "/post/* / 301",
    "/project/* / 301",
    "/projects/* / 301",
    "/teaching/* / 301",
    "/event/* / 301",
    "/authors/* / 301",
    "/tags/* / 301",
    "/publication_types/* / 301",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(PUBLIC_DIR, "_redirects"), redirects, "utf8");

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
  </url>
  <url>
    <loc>${baseUrl}${data.profile.cvUrl}</loc>
    <lastmod>${today}</lastmod>
  </url>
</urlset>
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), sitemap, "utf8");

  const robots = `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, "robots.txt"), robots, "utf8");
}

function build() {
  const rawYaml = fs.readFileSync(DATA_PATH, "utf8");
  const data = YAML.parse(rawYaml);
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");

  validateAssets(data);

  fs.rmSync(PUBLIC_DIR, { recursive: true, force: true });
  copyDirClean(STATIC_DIR, PUBLIC_DIR);

  const cssContent = fs.readFileSync(path.join(STATIC_DIR, "css", "styles.css"), "utf8");
  const jsContent = fs.readFileSync(path.join(STATIC_DIR, "js", "app.js"), "utf8");
  const buildHash = crypto
    .createHash("sha256")
    .update(rawYaml)
    .update(cssContent)
    .update(jsContent)
    .digest("hex")
    .slice(0, 10);

  const baseUrl = (data.site?.url || "https://lingbohuang.com").replace(/\/+$/, "");
  const ogImage = `${baseUrl}${data.profile.portrait}`;

  const jsonLdObj = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: data.profile.name,
    url: `${baseUrl}/`,
    image: ogImage,
    email: `mailto:${data.profile.email}`,
    jobTitle: "Professor of Economics",
    affiliation: {
      "@type": "Organization",
      name: "Center for Economic Research, Shandong University",
      url: "http://www.cer.sdu.edu.cn/index.htm",
    },
    sameAs: [data.profile.scholarUrl],
  };

  const jsonLdScript = `<script type="application/ld+json">${JSON.stringify(jsonLdObj).replace(/<\//g, "<\\/")}</script>`;

  const gaId = data.site?.googleAnalytics;
  const gaScript = gaId
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(gaId)}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag("js", new Date());
    gtag("config", "${escapeHtml(gaId)}");
  </script>`
    : "";

  const clientData = {
    topics: data.topics,
    workingPapers: data.workingPapers,
    publications: data.publications,
  };
  const safeJson = JSON.stringify(clientData).replace(/<\//g, "<\\/");

  const replacements = {
    "{{TITLE}}": escapeHtml(data.site.title),
    "{{SITE_TITLE}}": escapeHtml(data.site.title),
    "{{DESCRIPTION}}": escapeHtml(data.site.description),
    "{{CANONICAL_URL}}": `${baseUrl}/`,
    "{{OG_IMAGE}}": escapeHtml(ogImage),
    "{{JSON_LD}}": jsonLdScript,
    "{{GA_SCRIPT}}": gaScript,
    "{{HEADER_HTML}}": renderHeader(data),
    "{{CONTROLS_HTML}}": renderControls(data),
    "{{SECTIONS_HTML}}": renderSections(data),
    "{{FOOTER_HTML}}": renderFooter(data),
    "{{SITE_DATA_JSON}}": safeJson,
    "{{BUILD_HASH}}": buildHash,
  };

  let html = template;
  for (const [token, val] of Object.entries(replacements)) {
    html = html.split(token).join(val);
  }

  fs.writeFileSync(path.join(PUBLIC_DIR, "index.html"), html, "utf8");
  writeBibFiles(data);
  writeSupportFiles(data);

  const wpCount = (data.workingPapers || []).length;
  const pubCount = (data.publications || []).length;
  console.log(
    `Built public/index.html (${wpCount} working papers, ${pubCount} publications, hash ${buildHash})`
  );
}

build();
