export const cleanText = (value) => (value || "").replace(/\s+/g, " ").trim();

export const toSlug = (value) =>
  cleanText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
