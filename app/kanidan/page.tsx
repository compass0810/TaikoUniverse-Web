"use client";

import { useEffect, useRef, useState } from "react";
import { buildKanidan, cleanPath, findDans, readZip, MAX_TOTAL_BYTES, type Dan, type Source } from "@/lib/kanidan/pack";

type Picked = { file: File; path: string };

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1) + " MB";

// ドロップされたフォルダを再帰的にたどる
async function walk(entry: FileSystemEntry, out: Picked[]) {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, ng) => (entry as FileSystemFileEntry).file(ok, ng));
    out.push({ file, path: entry.fullPath });
    return;
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((ok, ng) => reader.readEntries(ok, ng));
    if (batch.length === 0) break; // readEntriesは分割して返すので空になるまで読む
    for (const child of batch) await walk(child, out);
  }
}

export default function KanidanPage() {
  const [dans, setDans] = useState<Dan[]>([]);
  const [name, setName] = useState("");
  const [author, setAuthor] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<{ url: string; file: string; size: number } | null>(null);
  const lock = useRef(false);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  // 一覧や名前が変わったら、作成済みのファイルは古いので消す
  useEffect(() => setResult(null), [dans, name, author]);

  // 枠の外に落としたときにブラウザがファイルを開かないようにする
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  async function add(picked: Picked[]) {
    if (lock.current || picked.length === 0) return;
    lock.current = true;
    setBusy("読み込んでいます…");
    setMessage("");
    const added: Dan[] = [];
    const problems: string[] = [];
    try {
      // フォルダは1つにまとめて調べ、zipはファイルごとに調べる
      const groups: { label: string; sources: Source[] }[] = [];
      const loose: Source[] = [];
      for (const { file, path } of picked) {
        if (/\.zip$/i.test(file.name)) {
          try {
            groups.push({ label: file.name, sources: await readZip(file, file.name) });
          } catch {
            problems.push(`${file.name}: zipを開けません(パスワード付きや壊れたzipは使えません)`);
          }
        } else {
          loose.push({ path: cleanPath(path), size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) });
        }
      }
      if (loose.length > 0) groups.push({ label: "選んだフォルダ", sources: loose });

      for (const group of groups) {
        const found = await findDans(group.sources);
        if (found.length === 0) problems.push(`${group.label}: 段位が見つかりません。dan.json か COURSE:Dan のtjaが入ったフォルダを選んでください`);
        added.push(...found);
      }
    } catch (e) {
      problems.push("読み込みに失敗しました: " + (e instanceof Error ? e.message : String(e)));
    }
    // 同じフォルダをもう一度入れたときは置き換える
    setDans((now) => {
      const next = [...now];
      for (const dan of added) {
        const i = next.findIndex((d) => d.id === dan.id);
        if (i < 0) next.push(dan);
        else next[i] = dan;
      }
      return next;
    });
    setMessage(problems.join("\n"));
    setBusy("");
    lock.current = false;
  }

  function fromInput(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []).map((file) => ({ file, path: file.webkitRelativePath || file.name }));
    e.target.value = "";
    add(picked);
  }

  async function drop(e: React.DragEvent) {
    e.preventDefault();
    setOver(false);
    // entryはイベントの中で同期的に取り出す必要がある
    const entries = Array.from(e.dataTransfer.items).map((item) => item.webkitGetAsEntry()).filter((x): x is FileSystemEntry => !!x);
    const picked: Picked[] = [];
    try {
      for (const entry of entries) await walk(entry, picked);
    } catch {
      setMessage("ドロップしたファイルを読めませんでした。「フォルダを選ぶ」を使ってください");
      return;
    }
    add(picked);
  }

  function move(i: number, delta: number) {
    setDans((now) => {
      const next = [...now];
      [next[i], next[i + delta]] = [next[i + delta], next[i]];
      return next;
    });
  }

  const total = dans.reduce((sum, d) => sum + d.size, 0);
  const hasError = dans.some((d) => d.errors.length > 0);
  const tooBig = total > MAX_TOTAL_BYTES;
  const ready = dans.length > 0 && name.trim() !== "" && !hasError && !tooBig && !busy;

  async function create() {
    if (!ready || lock.current) return;
    lock.current = true;
    setMessage("");
    try {
      const blob = await buildKanidan(dans, name.trim(), author.trim(), (p) => setBusy(`作成しています… ${p}%`));
      const file = (name.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, "_") || "pack") + ".kanidan";
      const url = URL.createObjectURL(blob);
      setResult({ url, file, size: blob.size });
    } catch (e) {
      setMessage("作成に失敗しました。段位の数を減らして試してください(" + (e instanceof Error ? e.message : String(e)) + ")");
    }
    setBusy("");
    lock.current = false;
  }

  return (
    <div className="maker">
      <h1>kanidan 作成ツール</h1>
      <p className="lead">段位フォルダを1つの .kanidan ファイルにまとめます。ファイルはどこにも送信されず、この端末の中だけで処理します。</p>

      <div
        className={"drop" + (over ? " over" : "")}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <p>段位のフォルダか zip をここにドロップ</p>
        <div className="picks">
          <label className="pick">
            フォルダを選ぶ
            <input type="file" multiple onChange={fromInput} disabled={!!busy} ref={(el) => el?.setAttribute("webkitdirectory", "")} />
          </label>
          <label className="pick">
            zipを選ぶ
            <input type="file" multiple accept=".zip" onChange={fromInput} disabled={!!busy} />
          </label>
        </div>
      </div>

      <div role="status">
        {busy ? <p className="empty">{busy}</p> : null}
        {message ? <p className="problem">{message}</p> : null}
      </div>

      {dans.length > 0 ? (
        <>
          <h2>入れる段位({dans.length}個、{mb(total)})</h2>
          <p className="note">ゲームの段位一覧には、この順に並びます。</p>
          <ol className="danlist">
            {dans.map((dan, i) => (
              <li key={dan.id} className="card">
                <div className="row">
                  <div className="name">
                    <div className="t">{dan.title}</div>
                    <div className="m">{dan.folder}({dan.files.length}ファイル、{mb(dan.size)})</div>
                  </div>
                  <button onClick={() => move(i, -1)} disabled={i === 0 || !!busy} aria-label={`${dan.title}を上へ`}>↑</button>
                  <button onClick={() => move(i, 1)} disabled={i === dans.length - 1 || !!busy} aria-label={`${dan.title}を下へ`}>↓</button>
                  <button onClick={() => setDans(dans.filter((d) => d !== dan))} disabled={!!busy}>外す</button>
                </div>
                {dan.errors.map((t, k) => <p key={"e" + k} className="issue ng">{t}</p>)}
                {dan.warnings.slice(0, 8).map((t, k) => <p key={"w" + k} className="issue warn">{t}</p>)}
                {dan.warnings.length > 8 ? <p className="issue warn">ほかに{dan.warnings.length - 8}件</p> : null}
              </li>
            ))}
          </ol>

          <div className="fields">
            <label>パック名<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} disabled={!!busy} /></label>
            <label>作者名(省略できます)<input value={author} maxLength={40} onChange={(e) => setAuthor(e.target.value)} disabled={!!busy} /></label>
          </div>

          {hasError ? <p className="problem">赤い項目を直すか、その段位を外すと作成できます。</p> : null}
          {tooBig ? <p className="problem">合計が {mb(MAX_TOTAL_BYTES)} を超えています。パックを分けてください。</p> : null}
          {!name.trim() ? <p className="note">パック名を入れると作成できます。</p> : null}

          <button className="primary big" onClick={create} disabled={!ready}>.kanidanを作成</button>
          {result ? (
            <p className="done">
              <a className="pick" href={result.url} download={result.file}>{result.file} を保存</a>
              <span className="note">{mb(result.size)}。ゲームの段位フォルダに入れると読み込まれます。</span>
            </p>
          ) : null}
        </>
      ) : null}

      <p className="note">作った .kanidan の中身は、簡単には見られないように暗号化されます。完全に隠せるわけではありません。配布する曲や画像の権利は、作成する人が確認してください。</p>
    </div>
  );
}
