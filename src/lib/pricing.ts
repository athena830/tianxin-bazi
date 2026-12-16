// ==================== CENTRALIZED LIFE REPORT PRICING (SINGLE SOURCE OF TRUTH) ====================
// Shared by both frontend components and Cloudflare Workers backend.
// Automatically switches from PROMO_PRICE (NT$199) to REGULAR_PRICE (NT$680)
// at 2027-02-01 00:00:00 Asia/Taipei (+08:00) without manual redeployment.

export const LIFE_REPORT_PRICING = {
  ORIGINAL_PRICE: 2000,
  REGULAR_PRICE: 680,
  PROMO_PRICE: 199,
  /** Inclusive end timestamp in Asia/Taipei (+08:00) */
  PROMO_END: '2027-01-31T23:59:59+08:00',
  PROMO_NAME: '年末感謝祭',
  PROMO_END_SHORT: '1/31',
  REGULAR_RESUME_SHORT: '2/1',
} as const;

export interface LifeReportPriceInfo {
  isPromo: boolean;
  currentPrice: number;
  originalPrice: number;
  regularPrice: number;
  promoPrice: number;
  /** Unified copy across Home, Preview Summary, Step 1/8 Rules, and Checkout */
  priceBannerText: string;
  shortLabel: string;
}

export function getLifeReportPriceInfo(now: Date = new Date()): LifeReportPriceInfo {
  const promoEndMs = Date.parse(LIFE_REPORT_PRICING.PROMO_END);
  const isPromo = now.getTime() <= promoEndMs;
  const currentPrice = isPromo
    ? LIFE_REPORT_PRICING.PROMO_PRICE
    : LIFE_REPORT_PRICING.REGULAR_PRICE;

  const originalFormatted = LIFE_REPORT_PRICING.ORIGINAL_PRICE.toLocaleString('en-US');

  return {
    isPromo,
    currentPrice,
    originalPrice: LIFE_REPORT_PRICING.ORIGINAL_PRICE,
    regularPrice: LIFE_REPORT_PRICING.REGULAR_PRICE,
    promoPrice: LIFE_REPORT_PRICING.PROMO_PRICE,
    priceBannerText: isPromo
      ? `終身命盤・${LIFE_REPORT_PRICING.PROMO_NAME} NT$${LIFE_REPORT_PRICING.PROMO_PRICE}，到 ${LIFE_REPORT_PRICING.PROMO_END_SHORT} 止，${LIFE_REPORT_PRICING.REGULAR_RESUME_SHORT} 恢復 NT$${LIFE_REPORT_PRICING.REGULAR_PRICE}（原價 NT$${originalFormatted}）`
      : `終身命盤・線上優惠 NT$${LIFE_REPORT_PRICING.REGULAR_PRICE}（原價 NT$${originalFormatted}）`,
    shortLabel: isPromo
      ? `終身命盤・${LIFE_REPORT_PRICING.PROMO_NAME} NT$${LIFE_REPORT_PRICING.PROMO_PRICE}`
      : `終身命盤・線上優惠 NT$${LIFE_REPORT_PRICING.REGULAR_PRICE}`,
  };
}
