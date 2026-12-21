// 🔐 금고 암호화
// 브라우저에 들어 있는 Web Crypto 만 써요 (따로 설치하는 부품 없음, 일렉트론·갤럭시 웹뷰에서도 그대로 돌아가요).
//
// 어떻게 잠그나:
//   1) 처음 만들 때 무작위 "데이터 열쇠"(AES-256) 를 하나 만들어요. 비밀번호 목록은 이 열쇠로 잠가요 (AES-GCM).
//   2) 데이터 열쇠는 두 번 포장해서 저장해요.
//      - 마스터 비밀번호로 만든 열쇠로 한 번 (PBKDF2-SHA256, 60만 번 반복)
//      - 복구 코드로 만든 열쇠로 한 번 (마스터 비밀번호를 잊었을 때 쓰는 길)
//   3) 마스터 비밀번호·복구 코드·데이터 열쇠는 어디에도 그대로 저장하지 않아요. 열려 있는 동안 메모리에만 있어요.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const KDF_ITER = 600000; // OWASP 2023 권장값 (PBKDF2-SHA256)

// 바이트 ↔ 글자 (localStorage 에 넣으려고)
export function toB64(bytes) {
  let s = "";
  const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
export function fromB64(str) {
  const s = atob(str);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

export function randomBytes(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

// 비밀번호(또는 복구 코드) → 포장용 열쇠
async function deriveKey(secret, salt, iter) {
  const base = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: iter },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// 데이터 열쇠 만들기 (포장해야 하니 꺼낼 수 있게 extractable)
export async function newDataKey() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

// 데이터 열쇠를 비밀번호로 포장 → { salt, iv, ct }
export async function wrapDataKey(dataKey, secret, iter = KDF_ITER) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKey(secret, salt, iter);
  const raw = await crypto.subtle.exportKey("raw", dataKey);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kek, raw);
  return { salt: toB64(salt), iv: toB64(iv), ct: toB64(ct), iter };
}

// 포장 풀기. 비밀번호가 틀리면 null
export async function unwrapDataKey(wrapped, secret) {
  try {
    const kek = await deriveKey(secret, fromB64(wrapped.salt), wrapped.iter || KDF_ITER);
    const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(wrapped.iv) }, kek, fromB64(wrapped.ct));
    return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
  } catch {
    return null;
  }
}

// 목록(자바스크립트 값) 잠그기 / 풀기
export async function sealJSON(dataKey, value) {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, dataKey, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), ct: toB64(ct) };
}
export async function openJSON(dataKey, sealed) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(sealed.iv) }, dataKey, fromB64(sealed.ct));
  return JSON.parse(dec.decode(pt));
}

// 복구 코드: 헷갈리는 글자(0 O 1 I L)를 뺀 31글자 중에서 32자리 (약 158비트, 4자리씩 끊어서)
const CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newRecoveryCode() {
  const out = [];
  while (out.length < 32) {
    for (const b of randomBytes(48)) {
      // 고르게 뽑으려고 범위를 넘는 값은 버려요
      if (b < 248 && out.length < 32) out.push(CODE_ABC[b % 31]);
    }
  }
  return out.join("").match(/.{4}/g).join("-");
}
// 사용자가 친 복구 코드 정리 (소문자, 띄어쓰기, 하이픈 상관없이)
export function normalizeCode(code) {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.match(/.{1,4}/g)?.join("-") || "";
}

// 새 비밀번호 만들기 (crypto.getRandomValues 로 고르게)
export function generatePassword({ length = 20, symbols = true } = {}) {
  const sets = ["abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"];
  if (symbols) sets.push("!@#$%^&*-_=+?");
  const all = sets.join("");
  const pick = (abc) => {
    const limit = 256 - (256 % abc.length);
    for (;;) {
      const b = randomBytes(1)[0];
      if (b < limit) return abc[b % abc.length];
    }
  };
  for (;;) {
    const pw = Array.from({ length }, () => pick(all)).join("");
    // 종류마다 최소 하나씩 들어가게
    if (sets.every((set) => [...pw].some((ch) => set.includes(ch)))) return pw;
  }
}

// 비밀번호 세기 (대충): 0~4
export function strength(pw) {
  if (!pw) return 0;
  let kinds = 0;
  if (/[a-z]/.test(pw)) kinds++;
  if (/[A-Z]/.test(pw)) kinds++;
  if (/[0-9]/.test(pw)) kinds++;
  if (/[^a-zA-Z0-9]/.test(pw)) kinds++;
  const bits = pw.length * Math.log2([0, 26, 52, 62, 90][kinds] || 26);
  if (bits < 36) return 1;
  if (bits < 60) return 2;
  if (bits < 90) return 3;
  return 4;
}
