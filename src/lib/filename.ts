/** "a.pdf" -> "a (1).pdf" bila sudah ada, agar file lama tidak ditimpa. */
export function uniqueName(name: string, existing: Set<string>): string {
  if (!existing.has(name)) return name;
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let counter = 1;
  while (existing.has(`${base} (${counter})${extension}`)) counter += 1;
  return `${base} (${counter})${extension}`;
}
