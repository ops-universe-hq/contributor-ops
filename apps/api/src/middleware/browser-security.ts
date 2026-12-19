import helmet from "helmet";

/** Served SPA connects only to its API and configured identity provider. */
export function browserSecurity(storageMode: "demo" | "supabase", supabaseUrl: string) {
  const connectSrc = ["'self'"];
  if (storageMode === "supabase") {
    const url = new URL(supabaseUrl);
    if (url.username || url.password || !["http:", "https:"].includes(url.protocol)) {
      throw new Error("Invalid Supabase browser origin");
    }
    connectSrc.push(url.origin);
  }
  return helmet({ contentSecurityPolicy: { directives: { connectSrc } } });
}
