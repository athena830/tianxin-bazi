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
  PROMO_END_SHORT: '2027-01-31',
  REGULAR_RESUME_SHORT: '2027-02-01',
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

// ==================== CENTRALIZED PRICING FOR COLLECTION CARDS ====================
// All product prices shown in Collection Library & product cards come from here (zero hardcoded UI prices).

export const CALENDAR_PRODUCT_PRICING = {
  PROMO_PRICE: 49,
  ORIGINAL_PRICE: 99,
  BILLING_UNIT: '年',
  FREE_SCOPE_LABEL: '本月＋下個月免費',
  RENEWAL_NOTE: '每年續費一次・不自動扣款',
} as const;

export const LOVE_PRODUCT_PRICING = {
  /** Configurable price (pending final confirmation from 玉盈; single source of truth for frontend & Worker) */
  CURRENT_PRICE: 299,
  ORIGINAL_PRICE: 680,
  LABEL: '感情正緣',
  SUBTITLE: '八字 × 桃花格・天使仙仙 × 惡魔姑姑',
  IS_COMING_SOON: false,
} as const;

export const QUICK_CHESS_TICKET_PRICING = {
  PACK_QTY: 2,
  PACK_PRICE: 99,
  FIRST_LOGIN_BONUS: 1,
  REVIEW_BONUS: 2,
  PRODUCT_TYPE: 'quick_chess_2pack',
  ITEM_NAME: '天心仙姑象棋單卦券2張組',
} as const;

export const ANNUAL_FORTUNE_PRICING = {
  CURRENT_YEAR: 2027,
  CURRENT_PRICE: 199,
  ORIGINAL_PRICE: 680,
  LABEL: '年運勢',
  /** Flip to false once feature/annual-2027 is merged */
  IS_COMING_SOON: true,
} as const;
