// formats a Date/ISO-string into a WhatsApp-style "last seen" string
export function formatLastSeen(dateInput) {
  if (!dateInput) return "Offline";

  const date = new Date(dateInput);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return "Last seen just now";
  if (diffMin < 60) return `Last seen ${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  if (diffHr < 24) return `Last seen ${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;

  const isYesterday = diffDay === 1;
  const timeStr = date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

  if (isYesterday) return `Last seen yesterday at ${timeStr}`;
  if (diffDay < 7) return `Last seen ${diffDay} days ago`;

  const dateStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `Last seen ${dateStr}`;
}
