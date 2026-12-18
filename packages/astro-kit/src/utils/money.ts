const ZERO_DECIMAL_CURRENCIES = new Set(['CLP', 'JPY', 'KRW', 'PYG', 'VND']);

/**
 * Formats a numeric monetary amount using ISO 4217 currency codes.
 * Defaults to CLP and es-CL for Chilean tenants while supporting any valid ISO currency.
 */
export function formatMoney(
  amount: number | null | undefined,
  currency: string = 'CLP',
  locale: string = 'es-CL',
): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '';
  }

  const normalizedCurrency = (currency || 'CLP').trim().toUpperCase();
  const isZeroDecimal = ZERO_DECIMAL_CURRENCIES.has(normalizedCurrency);

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalizedCurrency,
      maximumFractionDigits: isZeroDecimal ? 0 : 2,
      minimumFractionDigits: isZeroDecimal ? 0 : 2,
    }).format(amount);
  } catch {
    const rounded = isZeroDecimal ? Math.round(amount).toString() : amount.toFixed(2);
    return `${normalizedCurrency} ${rounded}`;
  }
}
