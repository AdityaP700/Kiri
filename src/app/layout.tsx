import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shoebox",
  description: "Turn a photo into a pop-up paper scene inside a little folded box.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
