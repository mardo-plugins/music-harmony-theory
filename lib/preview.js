// All document text passes through this boundary, including SVG titles.
export function escapeText(value) {
  let out = "";
  for (const c of String(value)) {
    const n = c.codePointAt(0);
    if (c === "&") out += "&amp;";
    else if (c === "<") out += "&lt;";
    else if (c === ">") out += "&gt;";
    else if (c === '"') out += "&quot;";
    else if (c === "'") out += "&apos;";
    else if (n === 9 || n === 10 || n === 13) out += "&#" + n + ";";
    else if (n < 32 ||
        (n >= 0xd800 && n <= 0xdfff) || n === 0xfffe || n === 0xffff) out += "�";
    else out += c;
  }
  return out;
}

export function row(label, value) {
  return `<div class="mr-line"><b>${escapeText(label)}</b><span>${escapeText(value)}</span></div>`;
}
export function table(title, labels, data) {
  const heading = labels.map(s => `<th>${escapeText(s)}</th>`).join("");
  const body = data.map(r => "<tr>" + r.map(s => `<td>${escapeText(s)}</td>`).join("") + "</tr>").join("");
  return `<table><caption>${escapeText(title)}</caption><thead><tr>${heading}</tr></thead><tbody>${body}</tbody></table>`;
}

function frame(name, sub, content) {
  return `<article class="mr-sheet"><style>
.mr-sheet{font:14px/1.45 var(--mardo-font,system-ui);color:var(--mardo-text,#203738);padding:14px 16px;border:1px solid var(--mardo-border,#ccd6d4);border-radius:12px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.mr-sheet header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px;margin-bottom:10px}
.mr-sheet strong{font:600 22px/1.15 Georgia,serif}
.mr-sheet small{letter-spacing:1.5px;font-size:10px;text-transform:uppercase;color:var(--mardo-muted,#586c6a)}
.mr-sheet .mr-line{display:grid;grid-template-columns:minmax(60px,29%) 1fr;gap:8px;padding:6px 0;border-top:1px solid var(--mardo-border,#ccd6d4)}
.mr-sheet b,.mr-sheet th,.mr-sheet caption{font-weight:600}
.mr-sheet .mr-error{color:var(--mardo-error,#a43727)}
.mr-sheet table{width:100%;font:inherit;font-size:13px;border-collapse:collapse;text-align:left;table-layout:fixed;margin:10px 0}
.mr-sheet caption{text-align:left;padding:6px 0;font-size:14px}
.mr-sheet th{color:var(--mardo-muted,#586c6a);font-size:12px}
.mr-sheet td,.mr-sheet th{padding:4px;border-bottom:1px solid var(--mardo-border,#ccd6d4)}
.mr-sheet svg{display:block;width:100%;height:auto;margin:12px auto 4px}
</style><header><strong>${escapeText(name)}</strong><small>${escapeText(sub)}</small></header>${content}</article>`;
}

function bodyLines(source) {
  const lines = source.split(/\r\n?|\n/);
  if (/^(?:```|~~~)/.test(lines[0].trim())) lines.shift();
  if (lines.length && /^(?:`{3,}|~{3,})$/.test(lines[lines.length - 1].trim())) lines.pop();
  return lines;
}

// A line failure stays local. No document input is inserted as markup or run.
export function report(source, title, subtitle, example, interpret) {
  const lines = bodyLines(source.trim());
  let out = "";
  if (lines.length > 48) return frame(title, subtitle, row("Limit", "Use up to 48 lines per block."));
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("//")) continue;
    try {
      if (line.length > 480) throw Error("Use at most 480 characters on one line");
      const words = line.split(/\s+/);
      const command = words.shift().toLowerCase().replace(/:$/, "");
      out += interpret(command, words) || "";
    } catch (error) {
      out += `<div class="mr-error">${row("Line " + (i + 1), error.message)}</div>`;
    }
  }
  return frame(title, subtitle, out || row("Try", example));
}

export function arity(args, min, max = min) {
  if (args.length < min || args.length > max) throw Error("Check the number of arguments");
}

// The host runs onRender on every subscribed turn. Keep it constant time.
export function preview({mardo, doc}, languages, toggle, render) {
  let visible = true, scene = [], revision = -1;
  function update() {
    if (!visible || mardo.editorInfo({editor: doc.id})?.capped !== false) {
      scene = [];
      revision = -1;
      return;
    }
    if (revision === doc.version) return;
    const next = [];
    const budget = {charts: 4, lines: 96};
    for (const block of doc.codeBlocks()) {
      if (next.length === 8) break;
      if (typeof block?.lang !== "string" || !languages.includes(block.lang.toLowerCase())) continue;
      if (!Array.isArray(block.at) || block.at.length !== 2) continue;
      const [a, b] = block.at;
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b <= a || b > doc.length) continue;
      let html;
      if (b - a > 4096) html = frame(languages[0], "Limit", "Use at most 4096 UTF-16 units per block.");
      else {
        const source = doc.readText({range: block.at});
        if (typeof source !== "string") continue;
        html = render(source, budget);
      }
      next.push({id: languages[0] + "-" + next.length, kind: "html", at: {editor: doc.id, range: block.at}, html});
    }
    revision = doc.version;
    scene = next;
  }
  update();
  return {
    on: {
      pause: update,
      command({command}) {
        if (command !== toggle) return;
        visible = !visible;
        update();
      }
    },
    onRender() { return scene; }
  };
}
