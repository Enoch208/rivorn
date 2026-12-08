import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/open-sauce-one/400.css";
import "@fontsource/open-sauce-one/500.css";
import "@fontsource/open-sauce-one/600.css";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rivorn — Portfolio risk remediation for Phoenix perpetuals",
  description: "Compare reduce-only plans for a Phoenix perpetuals portfolio under the same stress buffer and price shocks.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
