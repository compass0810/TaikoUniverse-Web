import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import "@fontsource/m-plus-rounded-1c/500.css";
import "@fontsource/m-plus-rounded-1c/800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TaikoUniverse", template: "%s | TaikoUniverse" },
  description: "TaikoUniverse 関連のサイトとツールのポータル",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <SiteHeader />
        <main>{children}</main>
      </body>
    </html>
  );
}
