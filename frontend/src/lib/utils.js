export function downloadJSON(obj, name) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function toCSV(rows, headers) {
  const head = headers.join(",") + "\n";
  const body = rows.map((r) => headers.map((h) => r[h] ?? "").join(",")).join("\n");
  return head + body;
}
