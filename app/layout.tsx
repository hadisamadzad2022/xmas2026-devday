import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reindeer Rush | Christmas 2026",
  description: "Race the snowy circuit, collect Gingerbread Coins, and decorate a Christmas tree of your own.",
};

export const viewport: Viewport = { themeColor: "#101a2d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
