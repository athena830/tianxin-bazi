// ==================== 全站同源常見問題資料（Single Source of Truth）====================
// /faq、/pricing、各產品頁底部與收藏庫共用此來源，價格一律動態讀取 src/lib/pricing.ts，絕不寫死舊價。

import {
  CALENDAR_PRODUCT_PRICING,
  getLifeReportPriceInfo,
  LOVE_PRODUCT_PRICING,
  QUICK_CHESS_TICKET_PRICING,
} from '../lib/pricing';

export type FaqCategoryId =
  | 'payment'
  | 'life_report'
  | 'love'
  | 'calendar'
  | 'quick_chess'
  | 'consult'
  | 'account_privacy';

export interface FaqItem {
  id: string; // Stable URL hash anchor, e.g. 'transfer-fill' -> /faq#transfer-fill
  category: FaqCategoryId;
  question: string;
  answer: string;
}

export interface FaqCategoryMeta {
  id: FaqCategoryId;
  label: string;
  shortLabel: string;
}

export const FAQ_CATEGORIES: FaqCategoryMeta[] = [
  { id: 'payment', label: '購買與付款', shortLabel: '購買付款' },
  { id: 'life_report', label: '終身命盤', shortLabel: '終身命盤' },
  { id: 'love', label: '感情正緣', shortLabel: '感情正緣' },
  { id: 'calendar', label: '行動月曆', shortLabel: '行動月曆' },
  { id: 'quick_chess', label: '象棋快占', shortLabel: '象棋快占' },
  { id: 'consult', label: '一對一諮詢', shortLabel: '一對一諮詢' },
  { id: 'account_privacy', label: '帳號與隱私', shortLabel: '帳號隱私' },
];

export function getAllFaqItems(): FaqItem[] {
  const lifePrice = getLifeReportPriceInfo();
  const lifePriceText = lifePrice.isPromo
    ? `目前年末感謝祭 NT$${lifePrice.currentPrice}（原價 NT$${lifePrice.originalPrice}，優惠至 2027-01-31，2027-02-01 起恢復 NT$${lifePrice.regularPrice}）`
    : `目前售價 NT$${lifePrice.currentPrice}（原價 NT$${lifePrice.originalPrice}）`;

  return [
    // ==================== 1. 購買與付款 ====================
    {
      id: 'payment-methods',
      category: 'payment',
      question: '有哪些付款方式？',
      answer:
        '信用卡、LINE Pay、ATM 虛擬帳號、超商代碼，經綠界 ECPay 處理，本網站不保存你的信用卡號。部分服務也支援銀行轉帳，轉帳後請回填帳號後五碼加速對帳（見下一題）。',
    },
    {
      id: 'transfer-fill',
      category: 'payment',
      question: '銀行轉帳後，要去哪裡回填帳號後五碼？',
      answer:
        '登入後到「收藏庫」，點下方「我的付款與轉帳紀錄」展開，在你的訂單卡片裡輸入轉帳帳號後五碼，送出即可。訂單成立當下畫面也會有「立即回填後五碼」按鈕，一鍵直達該欄位。回填後站長對帳確認，權益會自動同步到你的命盤，不用再另外私訊。',
    },
    {
      id: 'atm-virtual',
      category: 'payment',
      question: '用 ATM 虛擬帳號付款，也要回填後五碼嗎？',
      answer:
        '不用。ATM 虛擬帳號是綠界產生的專屬帳號，入帳後系統自動確認開通。只有「銀行轉帳」（轉到站方帳戶）才需要回填後五碼，幫助站長對帳。',
    },
    {
      id: 'activation-time',
      category: 'payment',
      question: '付款後多久開通？',
      answer:
        '信用卡與 LINE Pay 成功後立即開通。ATM 虛擬帳號與超商代碼入帳後自動開通。銀行轉帳需站長人工對帳，確認後開通；回填後五碼可以加速這個步驟。',
    },
    {
      id: 'paid-not-activated',
      category: 'payment',
      question: '付了錢但命盤沒開通怎麼辦？',
      answer:
        '先不要重複付款。登入後到收藏庫「我的付款與轉帳紀錄」確認訂單狀態；若顯示「已回填・待站長確認」，代表站長對帳中。若狀態異常或超過一個工作天未開通，請以訂單編號聯絡站方信箱 yurain9283@gmail.com（頁尾可點），我們會人工確認開通，你不用重付、不用重排。',
    },
    {
      id: 'refund-policy',
      category: 'payment',
      question: '可以退費嗎？',
      answer:
        '依使用條款與收費說明的退費規則辦理。數位內容一經開通解鎖，原則上不退費；若是系統問題導致無法使用，請聯絡站方處理。一對一諮詢的取消／改期／退費依諮詢頁規則。',
    },

    // ==================== 2. 終身命盤 ====================
    {
      id: 'life-report-diff',
      category: 'life_report',
      question: '終身命盤是什麼？跟一般八字有什麼不同？',
      answer:
        '終身命盤是兩套完整命盤一起看：八字先天命盤，加上象棋卜卦 32 支本身排成的完整 0–80 歲命盤。兩套對照，看你一生的性格、運勢與人生關卡。',
    },
    {
      id: 'birth-time-unknown',
      category: 'life_report',
      question: '不知道出生時間，可以排嗎？',
      answer:
        '可以，表單有「不確定時辰」選項。但時辰會影響部分判讀，知道的話建議填準確時間，結果會更貼近你。',
    },
    {
      id: 'for-family-or-partner',
      category: 'life_report',
      question: '可以幫家人或另一半排嗎？',
      answer:
        '請先取得對方同意再填他的生辰。命盤是屬於本人的，建議由本人自己看，解讀才有意義。',
    },
    {
      id: 'life-report-duration',
      category: 'life_report',
      question: '買一次可以用多久？',
      answer: `一次付費、永久保存，一筆付款解鎖一副命盤（${lifePriceText}，最新價格以收費說明頁為準）。登入同一 LINE 帳號隨時回收藏庫看。`,
    },

    // ==================== 3. 感情正緣 ====================
    {
      id: 'love-vs-life',
      category: 'love',
      question: '感情正緣和終身命盤有什麼不同？',
      answer: `感情正緣是獨立的感情產品（目前售價 NT$${LOVE_PRODUCT_PRICING.CURRENT_PRICE}，以收費說明頁為準）：八字加上桃花格五隻，專看感情模式、正緣特質與本月桃花日。終身命盤看整個人生，兩者分開販售、不自動包含。`,
    },
    {
      id: 'peach-no-redraw',
      category: 'love',
      question: '桃花格抽了之後可以重抽嗎？',
      answer:
        '不行。桃花格綁定你的命盤，付費抽出後鎖定，代表這一副命盤的感情格局；免費預覽不會抽。已買終身命盤的人會沿用同一組，不會重抽出不同結果。',
    },

    // ==================== 4. 行動月曆 ====================
    {
      id: 'calendar-howto',
      category: 'calendar',
      question: '行動月曆怎麼用？',
      answer:
        '它把你的命盤換算成每天的行動建議：哪天適合談感情（桃花日）、找貴人、進財，哪天先避開。本節氣月與下節氣月免費看，解鎖後可看一整年。',
    },
    {
      id: 'calendar-billing',
      category: 'calendar',
      question: '解鎖一年是怎麼算的？會自動扣款嗎？',
      answer: `從購買日起滾動一年，逐年續約，不自動扣款（目前推廣價 NT$${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／年，定價 NT$${CALENDAR_PRODUCT_PRICING.ORIGINAL_PRICE}／年，最新價格以收費說明頁為準）。一筆付款只解鎖一副命盤。`,
    },
    {
      id: 'calendar-ics',
      category: 'calendar',
      question: '可以匯入手機行事曆嗎？',
      answer:
        '可以，下載 .ics 檔匯入你的行事曆 App，重要日子會直接出現在你的行事曆裡。',
    },

    // ==================== 5. 象棋快占 ====================
    {
      id: 'quick-chess-what',
      category: 'quick_chess',
      question: '象棋單卦快占是什麼？',
      answer:
        '針對一個具體問題抽一支象棋，即時給你方向。適合工作、感情、人生選擇的當下疑問；醫療、法律、投資決策不接。',
    },
    {
      id: 'quick-chess-tickets',
      category: 'quick_chess',
      question: '快占券怎麼取得？',
      answer: `首次 LINE 登入贈 ${QUICK_CHESS_TICKET_PRICING.FIRST_LOGIN_BONUS} 張；也可以購買快占券（${QUICK_CHESS_TICKET_PRICING.PACK_QTY} 張 NT$${QUICK_CHESS_TICKET_PRICING.PACK_PRICE}，價格以收費說明頁為準）。終身命盤評價審核上架另贈 ${QUICK_CHESS_TICKET_PRICING.REVIEW_BONUS} 張，每份命盤限一次。`,
    },

    // ==================== 6. 一對一諮詢 ====================
    {
      id: 'consult-human-or-ai',
      category: 'consult',
      question: '一對一諮詢是真人還是 AI？',
      answer:
        '天心仙姑本人親自回覆。AI 小幫手只負責接待登記、提醒與安撫等待，絕不代為解盤或回答命理問題。',
    },
    {
      id: 'consult-pricing',
      category: 'consult',
      question: '諮詢怎麼收費？',
      answer:
        '預約登記免費，諮詢費於結束後付款（金額以諮詢頁顯示為準）。時段以完成登記並經仙姑確認為準，名額有限、先搶先贏。',
    },
    {
      id: 'consult-line-oa',
      category: 'consult',
      question: '為什麼要加 LINE 官方帳號好友？',
      answer:
        '用 LINE 登入網站不等於加官方帳號好友。加好友才能收到預約確認、時段提醒等即時通知；沒加的話只能站內與 Email 通知，可能錯過時段。',
    },
    {
      id: 'consult-cancel-reschedule',
      category: 'consult',
      question: '可以取消或改期嗎？',
      answer:
        '24 小時前可免費改期一次或取消；24 小時內或爽約依諮詢頁規則處理。改期在「我的諮詢紀錄」操作，行事曆會同步更新。',
    },

    // ==================== 7. 帳號與隱私 ====================
    {
      id: 'why-line-login',
      category: 'account_privacy',
      question: '為什麼一定要用 LINE 登入？',
      answer:
        '你的命盤、付款權益與諮詢紀錄都綁在 LINE 帳號上，換裝置登入同一帳號就能找回，不用另外記帳號密碼。',
    },
    {
      id: 'birth-privacy',
      category: 'account_privacy',
      question: '我的生辰資料會被公開嗎？',
      answer:
        '不會。生辰只用於排盤與諮詢，不公開、不販售、不與第三方交換；公開評價僅顯示縣市與姓氏遮罩。詳見隱私權政策。',
    },
    {
      id: 'disclaimer-scope',
      category: 'account_privacy',
      question: '卜卦結果可以當醫療、法律、投資建議嗎？',
      answer:
        '不行。本站內容為文化與自我反思參考，不取代醫療、法律、財務專業意見；重大決策請諮詢專業人士。',
    },
  ];
}

export function getFaqByIds(ids: string[]): FaqItem[] {
  const all = getAllFaqItems();
  const map = new Map(all.map((i) => [i.id, i]));
  return ids.map((id) => map.get(id)).filter((x): x is FaqItem => Boolean(x));
}
