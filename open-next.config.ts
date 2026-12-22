// OpenNext Cloudflare Configuration
// https://opennext.js.org/cloudflare/get-started

import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default {
  ...defineCloudflareConfig(),
  // `pnpm build` runs `opennextjs-cloudflare build`, which would recurse if
  // OpenNext invoked the default `pnpm build` command. Point it at `next build`
  // directly; OpenNext sets the standalone env vars before running it.
  buildCommand: "next build",
};
