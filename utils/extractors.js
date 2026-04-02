export function normalizePhone(num) {
  if (!num) return "inconnu";
  const n = String(num).replace(/[^\d+]/g, "");
  if (n.startsWith("+33")) return n;
  if (n.startsWith("0")) return "+33" + n.slice(1);
  return n || "inconnu";
}

export function escapeHtml(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
