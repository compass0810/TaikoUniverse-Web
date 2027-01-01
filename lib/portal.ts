// ポータルに並べるサイト・ツールの一覧。増やすときはこのファイルだけを編集する。
//   href を "https://..." にすると外部サイト扱い(別タブで開く)
//   href を省くと「準備中」として表示する(押せない)
//
// 追加の例(SECTIONS の items に足す):
//   { title: "ダウンロード", description: "最新版の入手", href: "https://example.com/" },

export type PortalItem = {
  title: string;
  description: string;
  href?: string;
};

export type PortalSection = {
  title: string;
  items: PortalItem[];
};

export const SECTIONS: PortalSection[] = [
  {
    title: "段位道場",
    items: [
      { title: "Unidan ランキング", description: "段位ごとの上位記録と曲別の内訳", href: "/ranking" },
      { title: "マイページ", description: "自己ベストとプレイ履歴(Discordログイン)", href: "/me" },
    ],
  },
  {
    title: "ツール",
    items: [
      { title: "kanidan 作成ツール", description: "段位をまとめて1つの .kanidan ファイルにする", href: "/kanidan" },
    ],
  },
];
