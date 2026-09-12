/** Demo / sandbox-style Visa card (Luhn-valid). */
export const DEMO_CARD = {
  number: "4111111111111111",
  numberDisplay: "4111 1111 1111 1111",
  exp: "12/28",
  cvv: "123",
} as const;

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

/** Format as #### #### #### #### (max 16 digits). */
export function formatCardNumber(value: string) {
  const d = digitsOnly(value).slice(0, 16);
  return d.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

/** Format as MM/YY while typing. */
export function formatCardExpiry(value: string) {
  const d = digitsOnly(value).slice(0, 4);
  if (d.length === 0) return "";
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}

export function formatCvv(value: string) {
  return digitsOnly(value).slice(0, 4);
}

/** Luhn check for card numbers. */
export function isValidLuhn(number: string) {
  const d = digitsOnly(number);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i -= 1) {
    let n = Number(d[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidExpiry(mmYy: string) {
  const m = /^(\d{2})\/(\d{2})$/.exec(mmYy);
  if (!m) return false;
  const month = Number(m[1]);
  const year = Number(m[2]);
  if (month < 1 || month > 12) return false;

  const now = new Date();
  const currentYy = now.getFullYear() % 100;
  const currentMm = now.getMonth() + 1;
  if (year < currentYy) return false;
  if (year === currentYy && month < currentMm) return false;
  // allow up to ~20 years ahead
  if (year > currentYy + 20) return false;
  return true;
}

export function isValidCvv(cvv: string) {
  const d = digitsOnly(cvv);
  return d.length === 3 || d.length === 4;
}

export function validateCardInput(input: {
  number: string;
  exp: string;
  cvv: string;
}): { ok: true } | { ok: false; error: string } {
  const number = digitsOnly(input.number);
  if (number.length !== 16) {
    return { ok: false, error: "カード番号は16桁で入力してください。" };
  }
  if (!isValidLuhn(number)) {
    return { ok: false, error: "カード番号の形式が正しくありません。" };
  }
  if (!isValidExpiry(input.exp)) {
    return {
      ok: false,
      error: "有効期限は MM/YY 形式で、有効な未来の月を入力してください。",
    };
  }
  if (!isValidCvv(input.cvv)) {
    return {
      ok: false,
      error: "セキュリティコードは3〜4桁の数字で入力してください。",
    };
  }
  return { ok: true };
}
