// .kanidan の暗号化。ゲーム側の KanidanCrypto.cs と同じ形式・同じ鍵にすること。
// 形式: ["KANIDAN" 7B][バージョン 1B][salt 16B][IV 16B][暗号文][HMAC-SHA256 32B]
// 暗号文の中身(AES-256-CBC): [名前長 int32 LE][名前 UTF-8][zip]
// このツールは公開されるので鍵は秘密ではない。Unidanの鍵はここに入れないこと。

const CONTENT_NAME = "TaikoUniverse.Kanidan.v1";
const SECRET_PARTS = [
  "xAozZqq8ZKgzbbp0WTC-_SRx",
  "-sN-l2c79a2aMakAKeM2iCyO",
  "--e61ncIIBr37IDJHlnRxs6U",
];
const SECRET_SALT = "TaikoUniverse/Kanidan/v1";

const enc = new TextEncoder();

async function hmacKey(raw: BufferSource) {
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

export async function encryptKanidan(zip: Uint8Array): Promise<Blob> {
  const secret = await crypto.subtle.digest("SHA-256", enc.encode(SECRET_PARTS.join("\u0001") + SECRET_SALT));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(16));

  const master = await hmacKey(secret);
  const derive = (label: string) => crypto.subtle.sign("HMAC", master, new Uint8Array([...salt, ...enc.encode(label)]));
  const aesKey = await crypto.subtle.importKey("raw", await derive("enc"), "AES-CBC", false, ["encrypt"]);
  const macKey = await hmacKey(await derive("mac"));

  const name = enc.encode(CONTENT_NAME);
  const plain = new Uint8Array(4 + name.length + zip.length);
  new DataView(plain.buffer).setInt32(0, name.length, true);
  plain.set(name, 4);
  plain.set(zip, 4 + name.length);

  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CBC", iv }, aesKey, plain));

  const body = new Uint8Array(40 + cipher.length);
  body.set(enc.encode("KANIDAN"), 0);
  body[7] = 1;
  body.set(salt, 8);
  body.set(iv, 24);
  body.set(cipher, 40);

  const mac = await crypto.subtle.sign("HMAC", macKey, body);
  return new Blob([body, mac], { type: "application/octet-stream" });
}
