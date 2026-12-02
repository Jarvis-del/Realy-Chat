function UnreadBadge({ count, onLight = false }) {
  if (!count) return null;
  return (
    <span
      className={`ml-auto shrink-0 min-w-6 h-6 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center ${
        onLight ? "bg-bg text-cream" : "bg-sage text-bg"
      }`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
export default UnreadBadge;
