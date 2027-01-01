import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Unidan ランキング",
  description: "TaikoUniverse 段位道場(Unidan)のランキング",
};

export default function RankingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
