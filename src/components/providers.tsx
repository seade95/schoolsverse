"use client";

import * as React from "react";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="light"
        position="top-center"
        closeButton
        toastOptions={{
          duration: 4200,
          style: {
            background: "rgb(var(--white))",
            color: "rgb(var(--ink))",
            border: "1px solid rgb(var(--border))",
            borderRadius: "12px",
            boxShadow: "var(--shadow-soft)",
          },
        }}
      />
    </>
  );
}

export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    const onLoad = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);
  return null;
}
