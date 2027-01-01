import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "マイページ",
  description: "段位道場(Unidan)の自己ベストとプレイ履歴",
};

export default function MyPageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
