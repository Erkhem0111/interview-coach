import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ярилцлагын AI дасгалжуулагч",
  description: "Монгол хэл дээрх ярилцлагын дадлагын AI",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
