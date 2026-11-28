import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitEat",
  description: "Your personal food companion: plans from your blood report, regional taste and goals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
