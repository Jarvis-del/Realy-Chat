// builds the "X is typing..." text from a { [userId]: name } map; returns "" when nobody is typing
export function typingLabel(typingMap, { isGroup }) {
  const names = Object.values(typingMap || {});
  if (names.length === 0) return "";
  if (!isGroup) return "typing...";
  if (names.length === 1) return `${names[0]} is typing...`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing...`;
  return `${names.length} people are typing...`;
}
