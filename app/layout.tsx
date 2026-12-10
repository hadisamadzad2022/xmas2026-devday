import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reindeer Rush | Christmas 2026",
  description: "Steer Santa's reindeer down a snowy mountain, earn Gingerbread Coins, and decorate a Christmas tree of your own.",
};

export const viewport: Viewport = { themeColor: "#edf6fb", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
