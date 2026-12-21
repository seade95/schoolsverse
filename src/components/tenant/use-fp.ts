"use client";

import * as React from "react";

/** Stable, anonymous per-browser fingerprint used only for form rate limiting. */
export function useFingerprint() {
  const [fp, setFp] = React.useState("");
  React.useEffect(() => {
    try {
      let v = window.localStorage.getItem("sv_fp");
      if (!v) {
        v = crypto.randomUUID();
        window.localStorage.setItem("sv_fp", v);
      }
      setFp(v);
    } catch {
      setFp("anon");
    }
  }, []);
  return fp;
}
