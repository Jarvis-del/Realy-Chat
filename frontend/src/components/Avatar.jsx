const TINTS = ["bg-gold/35", "bg-sage/10", "bg-gold/55", "bg-sage/15"];

function initialsOf(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// Photo when there is one, otherwise a tinted monogram. `online` is true / false / undefined (no dot).
function Avatar({ src, name = "", className = "size-12", online }) {
  const tint = TINTS[(name.charCodeAt(0) || 0) % TINTS.length];
  return (
    <div className={`relative shrink-0 ${className}`} style={{ containerType: "inline-size" }}>
      {src ? (
        <img src={src} alt={name} className="size-full rounded-full object-cover" />
      ) : (
        <div
          className={`size-full rounded-full flex items-center justify-center text-sage font-semibold ${tint}`}
          aria-label={name}
        >
          <span style={{ fontSize: "38cqw", lineHeight: 1 }}>{initialsOf(name)}</span>
        </div>
      )}
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 size-3 rounded-full ring-2 ring-surface ${
            online ? "bg-[#3E9B6A]" : "bg-gold"
          }`}
        />
      )}
    </div>
  );
}
export default Avatar;
