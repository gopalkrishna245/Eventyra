export function safeReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 1000 || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\u0000-\u001F]/.test(value)) return "/account";
  try {
    const url = new URL(value, "https://eventora.invalid");
    if (url.origin !== "https://eventora.invalid" ||
        !/^\/(account|checkout|events|explore|host|organizer|admin)(\/|$)/.test(url.pathname)) return "/account";
    return url.pathname + url.search;
  } catch {
    return "/account";
  }
}
