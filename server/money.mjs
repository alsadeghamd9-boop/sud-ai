// صيغة موحّدة لعرض المبالغ بالجنيه السوداني في نصوص التطبيق.
// الأرقام نفسها لا تتغير: نغيّر طريقة العرض فقط.
export function sdg(value, decimals = 2) {
  const n = Number(value ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  const digits = Math.max(0, Math.min(4, Number(decimals) || 0));
  return `${safe.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ج.س`;
}

export default sdg;
