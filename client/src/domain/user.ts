/** Up to two letters for an avatar: "demo" → "DE", "Ada Lovelace" → "AL". */
export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words[0]![0]! + words[words.length - 1]![0]! : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase();
}
