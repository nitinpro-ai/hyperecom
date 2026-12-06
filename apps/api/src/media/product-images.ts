/** Public absolute media URLs also work on seller basePath hosts and native clients. */
export function productImages(attributes: unknown): string[] {
  const attrs = attributes && typeof attributes === "object" ? attributes as Record<string, unknown> : {};
  const values = [attrs.imageUrl, ...(Array.isArray(attrs.images) ? attrs.images : [])];
  return [...new Set(values.filter((x): x is string => typeof x === "string" && !!x.trim()).map(value => {
    const raw = value.trim();
    const media = raw.match(/\/v1\/media\/raw\/([a-f0-9-]{36})(?:[?#].*)?$/i);
    if (media) return `${(process.env.PUBLIC_API_URL ?? "https://apnacee.rudicooli.com").replace(/\/+$/, "")}/v1/media/raw/${media[1]}`;
    return raw;
  }).filter(x => /^https?:\/\//i.test(x) || x.startsWith("/v1/media/raw/")))];
}
