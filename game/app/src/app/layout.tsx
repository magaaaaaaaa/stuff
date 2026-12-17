import type { Metadata } from "next";
import { brand } from "@/brand/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: brand.name,
  description: brand.t.metaDescription,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
