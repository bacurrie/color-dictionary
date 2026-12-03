/* Small Markdown-to-HTML helper for the About panel. No dependencies.
   Blocks: headings (#–######), paragraphs, unordered lists (- * +).
   Inline: [links](url), **strong**, *emphasis*, `code`, and line
   breaks (two trailing spaces). Raw HTML is escaped, not executed.
   Links may be http(s), mailto, in-page (#), or relative paths. */
(function (global) {
  "use strict";

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeHref(href) {
    href = href.trim().replace(/&amp;/g, "&");
    if (!/^(https?:|mailto:|#|\.\/|\/|[A-Za-z0-9._~-])/i.test(href)) return "";
    if (/^(javascript|data|vbscript):/i.test(href)) return "";
    return escapeHtml(href);
  }

  function inline(s) {
    s = escapeHtml(s);
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, text, href) {
      href = safeHref(href);
      return href ? '<a href="' + href + '">' + text + "</a>" : text;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return s;
  }

  function toHtml(md) {
    var lines = String(md).replace(/\r\n?/g, "\n").split("\n");
    var out = [], i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*$/.test(line)) { i++; continue; }
      var h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (h) {
        var n = h[1].length;
        out.push("<h" + n + ">" + inline(h[2]) + "</h" + n + ">");
        i++; continue;
      }
      if (/^\s*[-*+]\s+\S/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*+]\s+\S/.test(lines[i])) {
          items.push("<li>" + inline(lines[i].replace(/^\s*[-*+]\s+/, "")) + "</li>");
          i++;
        }
        out.push("<ul>" + items.join("") + "</ul>");
        continue;
      }
      var para = [];
      while (i < lines.length && !/^\s*$/.test(lines[i]) &&
          !/^(#{1,6})\s+/.test(lines[i]) && !/^\s*[-*+]\s+\S/.test(lines[i])) {
        para.push(lines[i]); i++;
      }
      out.push("<p>" + para.map(function (p, idx) {
        var br = /  $/.test(p);
        return inline(p.replace(/  $/, "")) +
          (idx < para.length - 1 ? (br ? "<br>" : " ") : "");
      }).join("") + "</p>");
    }
    return out.join("");
  }

  global.markdownToHtml = toHtml;
})(this);
