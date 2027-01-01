// 読み込んだファイル群から段位を見つけて確認し、.kanidan にまとめる(処理はすべてブラウザ内)
import JSZip from "jszip";
import { encryptKanidan } from "./crypto";

export type Source = { path: string; size: number; read: () => Promise<Uint8Array> };

export type Dan = {
  id: string;
  title: string;
  folder: string; // 表示用の元フォルダ
  files: { rel: string; source: Source }[];
  size: number;
  errors: string[]; // 1つでもあるとゲーム側で読み込めない
  warnings: string[];
};

export const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024 * 1024; // ブラウザのメモリに載せられる目安
const MAX_TEXT_BYTES = 32 * 1024 * 1024;
const GENERATED_PREFIX = "_dantja_"; // ゲームが作る曲tja。パックには入れない
const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$|\._)/i;

const baseName = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const dirName = (p: string) => p.slice(0, Math.max(0, p.lastIndexOf("/")));

export function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes); // 先頭のBOMは取り除かれる
  } catch {
    return new TextDecoder("shift_jis").decode(bytes);
  }
}

export function cleanPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").normalize("NFC");
}

// zipの中身を展開前のファイル一覧にする
export async function readZip(data: Uint8Array | Blob, zipName: string): Promise<Source[]> {
  const zip = await JSZip.loadAsync(data, { decodeFileName: (bytes) => decodeText(bytes as Uint8Array) });
  const root = zipName.replace(/\.zip$/i, "");
  const result: Source[] = [];
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    result.push({ path: cleanPath(root + "/" + entry.name), size, read: () => entry.async("uint8array") });
  }
  return result;
}

// ゲーム側(KanidanLibrary.IsUnsafePath)と同じ判定
function isUnsafe(path: string): boolean {
  const p = path.trim();
  if (!p) return false;
  if (p[0] === "/" || p[0] === "\\" || p[1] === ":") return true;
  return p.split(/[\/\\]/).some((s) => s.replace(/ +$/, "") === "..");
}

const isDanTja = (text: string) => /^\s*COURSE\s*:\s*(Dan|6)\s*$/im.test(text);

// 段位フォルダ(dan.jsonがある、またはCOURSE:Danのtjaがあるフォルダ)を探す
export async function findDans(sources: Source[]): Promise<Dan[]> {
  const files = sources.filter((s) => {
    const name = baseName(s.path);
    return !JUNK.test(s.path) && !name.startsWith(GENERATED_PREFIX);
  });

  const roots = new Map<string, Source>(); // フォルダ -> dan.json か段位tja
  for (const f of files) {
    if (baseName(f.path).toLowerCase() === "dan.json") roots.set(dirName(f.path), f);
  }
  const inside = (path: string, dir: string) => dir === "" || path.startsWith(dir + "/");
  for (const f of files) {
    if (!/\.tja$/i.test(f.path) || f.size > MAX_TEXT_BYTES) continue;
    if ([...roots.keys()].some((dir) => inside(f.path, dir))) continue;
    if (isDanTja(decodeText(await f.read()))) roots.set(dirName(f.path), f);
  }

  // 深いフォルダを先に割り当てる(段位の中に段位があっても二重に入れない)
  const owned = new Map<string, Source[]>();
  const dirs = [...roots.keys()].sort((a, b) => b.length - a.length);
  for (const f of files) {
    const dir = dirs.find((d) => inside(f.path, d));
    if (dir === undefined) continue;
    if (!owned.has(dir)) owned.set(dir, []);
    owned.get(dir)!.push(f);
  }

  const dans: Dan[] = [];
  for (const dir of [...roots.keys()].sort((a, b) => a.localeCompare(b, "ja", { numeric: true }))) {
    const list = owned.get(dir) ?? [];
    const dan: Dan = {
      id: dir,
      title: baseName(dir) || "段位",
      folder: dir,
      files: list.map((source) => ({ rel: dir ? source.path.slice(dir.length + 1) : source.path, source })),
      size: list.reduce((sum, s) => sum + s.size, 0),
      errors: [],
      warnings: [],
    };
    await check(dan, roots.get(dir)!);
    dans.push(dan);
  }
  return dans;
}

async function check(dan: Dan, main: Source) {
  const names = new Set(dan.files.map((f) => f.rel));
  const lower = new Set(dan.files.map((f) => f.rel.toLowerCase()));

  const reference = (from: string, value: string) => {
    const v = value.trim();
    if (!v) return;
    if (isUnsafe(v)) {
      dan.errors.push(`${from}: 段位フォルダの外を指しています(${v})`);
      return;
    }
    const base = dirName(from);
    const target = cleanPath((base ? base + "/" : "") + v.replace(/\\/g, "/").replace(/(^|\/)\.\//g, "$1"));
    if (names.has(target)) return;
    dan.warnings.push(
      lower.has(target.toLowerCase())
        ? `${from}: 大文字と小文字が違います(${v})。iPhoneやAndroidで読めないことがあります`
        : `${from}: ファイルが見つかりません(${v})`
    );
  };

  if (baseName(main.path).toLowerCase() === "dan.json") {
    const from = baseName(main.path);
    try {
      const json = JSON.parse(decodeText(await main.read()));
      if (typeof json.title === "string" && json.title) dan.title = json.title;
      if (!Array.isArray(json.danSongs) || json.danSongs.length === 0) dan.warnings.push(`${from}: danSongs がありません。演奏できない段位になります`);
      // キー名に"path"を含む値をすべて調べる
      const walk = (value: unknown, key: string) => {
        if (typeof value === "string") {
          if (/path/i.test(key)) reference(from, value);
        } else if (Array.isArray(value)) value.forEach((v) => walk(v, key));
        else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => walk(v, k));
      };
      walk(json, "");
    } catch {
      dan.errors.push(`${from}: JSONとして読めません。カンマやかっこを確認してください`);
    }
  }

  for (const f of dan.files) {
    if (!/\.tja$/i.test(f.rel) || f.source.size > MAX_TEXT_BYTES) continue;
    for (const line of decodeText(await f.source.read()).split(/\r?\n/)) {
      const header = /^\s*(WAVE|BGIMAGE|BGMOVIE|MOVIE|PREIMAGE|LYRICS)\s*:(.*)$/i.exec(line);
      let target = header?.[2];
      if (target === undefined && /^\s*#NEXTSONG/i.test(line)) target = line.split(/(?<!\\),/)[3];
      if (target !== undefined) reference(f.rel, target);
      const title = f.source === main && /^\s*TITLE\s*:(.*)$/i.exec(line);
      if (title && title[1].trim()) dan.title = title[1].trim();
    }
  }
}

export async function buildKanidan(
  dans: Dan[],
  name: string,
  author: string,
  onProgress: (percent: number) => void
): Promise<Blob> {
  const zip = new JSZip();
  const folders: string[] = [];
  for (const [i, dan] of dans.entries()) {
    const folder = String(i + 1).padStart(3, "0");
    folders.push(folder);
    for (const f of dan.files) {
      const text = /\.(json|tja|txt|lrc|vtt)$/i.test(f.rel); // 音声や画像は圧縮しても縮まないので格納のみ
      zip.file(`${folder}/${f.rel}`, await f.source.read(), {
        compression: text ? "DEFLATE" : "STORE",
        createFolders: false,
      });
    }
  }
  zip.file("kanidan.json", JSON.stringify({ formatVersion: 1, name, author, dans: folders }, null, 2));
  const bytes = await zip.generateAsync({ type: "uint8array" }, (m) => onProgress(Math.round(m.percent * 0.8)));
  onProgress(85);
  const blob = await encryptKanidan(bytes);
  onProgress(100);
  return blob;
}
