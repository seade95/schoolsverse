/**
 * Minimal ambient declaration so `tsc` succeeds before `@opennextjs/cloudflare`
 * is installed (the full package ships its own types once installed).
 */
declare module "@opennextjs/cloudflare" {
  export function getCloudflareContext<T = { env: Record<string, unknown> }>(options?: { async?: boolean }): T;
}
