import React, { useEffect } from 'react';
import { ArrowLeft, Calendar, Flame, Heart, Mail, ShieldCheck } from 'lucide-react';
import {
  CALENDAR_PRODUCT_PRICING,
  getLifeReportPriceInfo,
  LIFE_REPORT_PRICING,
  LOVE_PRODUCT_PRICING,
  QUICK_CHESS_TICKET_PRICING,
} from '../lib/pricing';
import { SiteFooter, type LegalRoute } from './SiteFooter';
import { ProductFaqSection } from './FaqPage';

interface LegalPageProps {
  route: LegalRoute;
  onBackHome: () => void;
  onNavigateLegal: (route: LegalRoute) => void;
  onStartLifeReport: () => void;
  onOpenLove: () => void;
  onOpenCalendar: () => void;
}

const CONTACT_EMAIL = 'yurain9283@gmail.com';
const EFFECTIVE_DATE = '2026-12-22';

export const LegalPages: React.FC<LegalPageProps> = ({
  route,
  onBackHome,
  onNavigateLegal,
  onStartLifeReport,
  onOpenLove,
  onOpenCalendar,
}) => {
  const lifePrice = getLifeReportPriceInfo();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  const pageTitle =
    route === 'terms' ? '使用條款' : route === 'privacy' ? '隱私權政策' : '收費說明';

  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto bg-[#0B0B0E] flex flex-col border-x border-white/5">
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#0B0B0E]/92 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="flex items-center gap-1 px-2 py-1.5 -ml-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 text-xs font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> 返回首頁
        </button>
        <span className="font-serif-tc text-sm font-black text-[#F3D57C]">{pageTitle}</span>
        <div className="w-16" />
      </header>

      <main className="flex-1 px-5 py-6 space-y-5">
        {/* === /terms 使用條款 === */}
        {route === 'terms' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif-tc text-2xl font-black text-white">使用條款</h1>
              <p className="text-xs text-zinc-300 leading-relaxed">
                歡迎使用天心仙姑八字（以下稱「本服務」）。使用本服務即表示您已閱讀並同意本條款。
              </p>
              <p className="text-[11px] text-zinc-400">生效日：{EFFECTIVE_DATE}</p>
            </div>

            <div className="space-y-3">
              {[
                {
                  title: '一、服務內容',
                  body: '本服務提供八字命盤、象棋卜卦命盤、感情正緣、行動月曆等數位內容，僅供傳統文化參考與自我反思，不保證感情遇見或特定時間準確性、不鼓勵介入他人關係，亦不構成醫療、法律、投資理財或其他重大人生決策之專業建議。',
                },
                {
                  title: '二、帳號與使用資格',
                  body: '本服務以 LINE 帳號登入，帳號與個人命盤資料綁定。請妥善保管帳號且勿轉讓他人使用；若替他人輸入出生日期與時間，應先取得當事人同意。',
                },
                {
                  title: '三、收費方式',
                  body: `終身命盤年末感謝祭 NT$${LIFE_REPORT_PRICING.PROMO_PRICE}（原價 NT$${LIFE_REPORT_PRICING.ORIGINAL_PRICE.toLocaleString('en-US')}）至 2027-01-31 止，2027-02-01 起恢復為 NT$${LIFE_REPORT_PRICING.REGULAR_PRICE}。感情正緣為獨立戀愛解盤產品（與終身命盤分開販售），完整版 NT$${LOVE_PRODUCT_PRICING.CURRENT_PRICE}，一次付費永久解鎖。行動月曆提供本節氣月＋下節氣月免費使用，付費方案為 NT$${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}／年（定價 NT$${CALENDAR_PRODUCT_PRICING.ORIGINAL_PRICE}），自購買日起解鎖一年，逐年手動續約、不自動扣款。象棋單卦快占券為 ${QUICK_CHESS_TICKET_PRICING.PACK_QTY} 張組 NT$${QUICK_CHESS_TICKET_PRICING.PACK_PRICE}（首次 LINE 登入贈 ${QUICK_CHESS_TICKET_PRICING.FIRST_LOGIN_BONUS} 張免費體驗券；終身命盤評價審核通過另贈 ${QUICK_CHESS_TICKET_PRICING.REVIEW_BONUS} 張，每份命盤限領一次）。每筆付款僅解鎖對應之數位內容。`,
                },
                {
                  title: '四、付款與開通',
                  body: '本服務透過綠界科技（ECPay）金流進行收款（支援信用卡、LINE Pay、ATM 虛擬帳號、超商代碼），入帳驗證完成後數位內容即自動開通並綁定於您的 LINE 帳號與指定命盤（ATM 虛擬帳號入帳自動開通，無需回填後五碼）。若特定服務提供銀行轉帳至站方帳戶，請於轉帳後至「收藏庫 → 我的付款與轉帳紀錄」回填轉帳帳號後五碼，由站長人工對帳確認後開通。',
                },
                {
                  title: '五、退款政策',
                  body: `本服務屬非以有形媒介提供之數位內容，開通後原則上不予退費。若因系統錯誤導致您無法正常查看已付費內容，請來信 ${CONTACT_EMAIL} 聯繫我們，我們將優先協助修復或重新開通；若經確認仍無法提供服務，將為您辦理退款。`,
                },
                {
                  title: '六、智慧財產權',
                  body: '本網站之介面設計、命盤報告版式、文字內容與圖像均屬天心仙姑八字所有，未經書面同意不得複製、轉售、公開散布或作商業利用。使用者自行輸入之個人資料與提問內容，其權利仍歸使用者本人所有。',
                },
                {
                  title: '七、禁止行為',
                  body: '使用本服務時不得冒用他人資料、干擾或破壞網站正常運作、以自動化程式大量存取或爬取資料，亦不得試圖繞過權限、竊取系統或未授權之付費內容。',
                },
                {
                  title: '八、服務變更與中斷',
                  body: '本服務可能因系統維護、升級或不可抗力因素暫時中斷；若有重大功能或條款變更，將於本網站公告通知。',
                },
                {
                  title: '九、免責聲明',
                  body: '命理與占卜解析具文化詮釋性質，本服務不保證其準確性或特定結果；使用者依據本服務內容所為之任何決定與行動，均由使用者自行判斷並承擔責任。',
                },
                {
                  title: '十、條款修改',
                  body: '本服務保留隨時修訂本條款之權利，修改後之內容將公告於本網站；公告後繼續使用本服務者，視為同意修改後之條款。',
                },
                {
                  title: '十一、準據法與管轄法院',
                  body: '本條款之解釋與適用均以中華民國法律為準據法。因本服務所生之任何爭議，雙方同意以臺灣臺中地方法院為第一審管轄法院。',
                },
              ].map((item) => (
                <section
                  key={item.title}
                  className="rounded-2xl bg-[#14131B] border border-white/10 p-4 space-y-1.5"
                >
                  <h2 className="text-xs font-bold text-[#F3D57C]">{item.title}</h2>
                  <p className="text-xs text-zinc-200 leading-relaxed">{item.body}</p>
                </section>
              ))}

              <section className="rounded-2xl bg-[#14131B] border border-[#D4AF37]/30 p-4 space-y-1.5">
                <h2 className="text-xs font-bold text-[#F3D57C]">十二、聯絡方式</h2>
                <p className="text-xs text-zinc-200 leading-relaxed flex items-center gap-1.5 flex-wrap">
                  <Mail className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  客服信箱：
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[#FFE184] underline underline-offset-2"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </p>
                <p className="text-[11px] text-zinc-400">生效日期：{EFFECTIVE_DATE}</p>
              </section>
            </div>
          </>
        )}

        {/* === /privacy 隱私權政策 === */}
        {route === 'privacy' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif-tc text-2xl font-black text-white">隱私權政策</h1>
              <p className="text-xs text-zinc-300 leading-relaxed">
                天心仙姑八字重視您的個人資料安全與隱私保護，以下說明本服務如何蒐集、使用、保存及保護您的資料。
              </p>
              <p className="text-[11px] text-zinc-400">生效日：{EFFECTIVE_DATE}</p>
            </div>

            <div className="space-y-3">
              {[
                {
                  title: '一、蒐集項目',
                  body: '1. LINE 登入識別資訊：LINE user ID、顯示名稱（與頭像網址），以及您是否加入天心仙姑 LINE 官方帳號好友之狀態（僅用於專人一對一諮詢即時通知，不作行銷推播）。\n2. 命盤與諮詢資料：您輸入之暱稱、性別、出生日期與時間、出生地點（如有填寫），以及專人一對一諮詢之提問內容、備用 Email（選填）與站內文字對話紀錄。\n3. 付款紀錄：訂單編號、交易金額、付款時間與開通項目；銀行轉帳訂單如有回填轉帳帳號後五碼，僅供站長後台人工對帳使用，絕不公開、不進匿名統計、亦不出現於通知訊息中；信用卡或付款憑證資料均由綠界科技（ECPay）直接處理，本站不儲存您的信用卡卡號。',
                },
                {
                  title: '二、使用目的',
                  body: '所蒐集之資料僅用於產生與保存您的八字／象棋命盤、感情正緣解析、行動月曆計算、專人一對一諮詢預約與真人回覆、個人收藏庫隔離顯示、付款驗證開通及客服問題回覆。專人諮詢之出生資料與對話紀錄僅站長本人可見，不外流、不進公開頁面或匿名統計。',
                },
                {
                  title: '三、保存期間',
                  body: '您的命盤資料與已解鎖權益將於帳號存續期間內妥善保存；您可於收藏庫自行隱藏不需顯示的命盤，若需永久刪除個人資料，請來信客服信箱，我們將於確認身分後辦理刪除。訂單與付款紀錄將依相關法令規定之年限保存。',
                },
                {
                  title: '四、第三方服務與資料提供',
                  body: '本服務為提供登入、收款、預約同步與網站運作，使用以下第三方服務：LINE Login（帳號登入驗證）、LINE 官方帳號 Messaging API（僅針對已加好友者傳送預約與諮詢通知）、綠界科技 ECPay（處理付款與付款狀態通知）、Google Calendar API（僅連接站長工作室行事曆讀取空檔，預約成立時僅寫入暱稱、主題與預約編號，不寫入出生資料與提問全文）、Cloudflare（網站託管與資料庫服務）。除法令要求或經您同意外，我們絕不出售或提供您的個人資料予其他第三方。',
                },
                {
                  title: '五、使用者權利',
                  body: `您可隨時在「報告收藏庫」中隱藏或恢復顯示命盤紀錄，亦可來信 ${CONTACT_EMAIL} 要求查閱、更正或永久刪除您的個人資料。`,
                },
                {
                  title: '六、資料安全保護',
                  body: '本服務全站採用 HTTPS 加密傳輸，並透過 LINE 帳號隔離存取控制，僅授權之必要系統維護人員可於業務需要範圍內存取資料。',
                },
                {
                  title: '七、政策修改',
                  body: '本隱私權政策得因應服務調整或法令變更進行修訂，修改後將公告於本網站。',
                },
              ].map((item) => (
                <section
                  key={item.title}
                  className="rounded-2xl bg-[#14131B] border border-white/10 p-4 space-y-1.5"
                >
                  <h2 className="text-xs font-bold text-[#F3D57C]">{item.title}</h2>
                  <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>
                </section>
              ))}

              <section className="rounded-2xl bg-[#14131B] border border-[#D4AF37]/30 p-4 space-y-1.5">
                <h2 className="text-xs font-bold text-[#F3D57C]">八、聯絡方式</h2>
                <p className="text-xs text-zinc-200 leading-relaxed flex items-center gap-1.5 flex-wrap">
                  <Mail className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  隱私權與資料刪除聯繫：
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[#FFE184] underline underline-offset-2"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </p>
                <p className="text-[11px] text-zinc-400">生效日期：{EFFECTIVE_DATE}</p>
              </section>
            </div>
          </>
        )}

        {/* === /pricing 收費說明 === */}
        {route === 'pricing' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif-tc text-2xl font-black text-white">收費說明</h1>
              <p className="text-xs text-zinc-300 leading-relaxed">
                天心仙姑八字所有收費項目公開透明、不自動扣款，每筆付款僅解鎖單一命盤之對應數位內容，綁定您的 LINE 帳號（使用期限依各方案：終身命盤與感情正緣一次付費永久使用，行動月曆為購買日起算一年）。
              </p>
            </div>

            {/* 1. 終身命盤 */}
            <section className="rounded-2xl bg-gradient-to-b from-[#23131C] to-[#15121B] border border-[#C81E3A]/55 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C81E3A]/25 text-[#FF9BB0] font-bold">
                    {lifePrice.isPromo
                      ? `年末感謝祭 NT$${lifePrice.promoPrice}・一次付費永久保存`
                      : '一次付費・永久保存'}
                  </span>
                  <h2 className="font-serif-tc text-lg font-black text-white mt-1.5">
                    終身命盤
                  </h2>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    八字先天命盤 × 象棋卜卦 32 支（0 到 80 歲），雙盤對照完整 18 頁
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] text-zinc-400 line-through">
                    原價 NT${lifePrice.originalPrice.toLocaleString('en-US')}
                  </p>
                  <p className="font-serif-tc text-2xl font-black text-[#F3D57C]">
                    NT${lifePrice.currentPrice}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-black/35 border border-[#D4AF37]/30 px-3 py-2 text-[11px] text-[#FFE184] leading-relaxed">
                {lifePrice.isPromo
                  ? `終身命盤・年末感謝祭 NT$${lifePrice.promoPrice}，到 2027-01-31 止，2027-02-01 起恢復 NT$${lifePrice.regularPrice}（原價 NT$${lifePrice.originalPrice.toLocaleString('en-US')}）`
                  : lifePrice.priceBannerText}
              </div>

              <ul className="text-xs text-zinc-200 space-y-1.5 leading-relaxed">
                <li>• 完整四柱八字、喜用神、總格、事業格、情感正緣與 1–80 歲流年大運</li>
                <li>• 每份付款對應單一命盤，解鎖後永久保存於個人收藏庫，不會重複收費</li>
              </ul>

              <button
                type="button"
                onClick={onStartLifeReport}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 transition"
              >
                <Flame className="w-3.5 h-3.5 text-[#F3D57C]" /> 前往排我的終身命盤
              </button>
            </section>

            {/* 2. 感情正緣 */}
            <section className="rounded-2xl bg-gradient-to-b from-[#2E1626] via-[#211320] to-[#15121B] border border-[#FF85B3]/65 shadow-[0_0_24px_rgba(255,133,179,0.12)] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FF85B3]/20 border border-[#FF85B3]/45 text-[#FFC2DA] font-bold">
                    獨立戀愛解盤・一次付費永久保存
                  </span>
                  <h2 className="font-serif-tc text-lg font-black text-white mt-1.5">
                    感情正緣
                  </h2>
                  <p className="text-[11px] text-[#FFD6E6]/90 mt-0.5">
                    八字＋桃花格｜天使仙仙 × 惡魔姑姑，免費預覽感情特質與正緣區間
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] text-[#FFC2DA]/80">單一命盤</p>
                  <p className="font-serif-tc text-2xl font-black text-[#FFA6C9]">
                    NT${LOVE_PRODUCT_PRICING.CURRENT_PRICE}
                  </p>
                </div>
              </div>

              <ul className="text-xs text-zinc-200 space-y-1.5 leading-relaxed">
                <li>• 免費預覽：LINE 登入輸入生辰即可免費看感情特質一句話與正緣年份區間</li>
                <li>• 完整版解鎖：親手抽取並永久鎖定專屬「桃花格」，展開 7 頁完整戀愛解析與本月桃花日</li>
                <li>• 與終身命盤分開販售，每筆付款僅解鎖該份指定命盤，解鎖後可免費修正生辰一次</li>
              </ul>

              <button
                type="button"
                onClick={onOpenLove}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#E85D90] to-[#C83B72] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-110 transition shadow-lg"
              >
                <Heart className="w-3.5 h-3.5 fill-[#FFE0EC] text-[#FFE0EC]" /> 前往進入感情正緣（免費預覽）
              </button>
            </section>

            {/* 3. 行動月曆 */}
            <section className="rounded-2xl bg-gradient-to-b from-[#1F1A12] to-[#15121B] border border-[#D4AF37]/50 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3D57C] font-bold">
                    {CALENDAR_PRODUCT_PRICING.FREE_SCOPE_LABEL}
                  </span>
                  <h2 className="font-serif-tc text-lg font-black text-white mt-1.5">
                    個人八字行動月曆
                  </h2>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    依節氣換月，貴人日／進財日／桃花日與 .ics 行事曆匯入
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] text-zinc-400 line-through">
                    定價 NT${CALENDAR_PRODUCT_PRICING.ORIGINAL_PRICE}／年
                  </p>
                  <p className="font-serif-tc text-2xl font-black text-[#F3D57C]">
                    NT${CALENDAR_PRODUCT_PRICING.PROMO_PRICE}
                    <span className="text-xs font-normal text-zinc-300">／年</span>
                  </p>
                </div>
              </div>

              <ul className="text-xs text-zinc-200 space-y-1.5 leading-relaxed">
                <li>• 免費範圍：LINE 登入輸入生辰即可免費查看並下載「本節氣月＋下節氣月」</li>
                <li>• 付費解鎖：購買日起算一整年（滾動一年制），{CALENDAR_PRODUCT_PRICING.RENEWAL_NOTE}</li>
                <li>• 每筆付款僅解鎖該份指定命盤，到期後仍可免費查看本月＋下個月</li>
              </ul>

              <button
                type="button"
                onClick={onOpenCalendar}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68E25] text-[#170C10] text-xs font-black flex items-center justify-center gap-1.5 hover:brightness-110 transition"
              >
                <Calendar className="w-3.5 h-3.5" /> 前往開啟行動月曆
              </button>
            </section>

            {/* 3. 象棋單卦券 */}
            <section className="rounded-2xl bg-[#14131B] border border-white/12 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-tc text-base font-black text-white">
                  ♟️ 象棋單卦快占券（{QUICK_CHESS_TICKET_PRICING.PACK_QTY} 張組）
                </h2>
                <div className="text-right shrink-0">
                  <span className="font-serif-tc text-lg font-black text-[#F3D57C]">
                    NT${QUICK_CHESS_TICKET_PRICING.PACK_PRICE}
                  </span>
                </div>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                免費贈券規則：首次 LINE 登入即贈 {QUICK_CHESS_TICKET_PRICING.FIRST_LOGIN_BONUS} 張免費單卦體驗券；完成終身命盤並留下真實評價、經審核上架後，每份命盤再贈{' '}
                <strong className="text-[#F3D57C]">
                  {QUICK_CHESS_TICKET_PRICING.REVIEW_BONUS} 張單卦券
                </strong>
                （每份命盤限領一次）。另有 {QUICK_CHESS_TICKET_PRICING.PACK_QTY} 張組 NT$
                {QUICK_CHESS_TICKET_PRICING.PACK_PRICE} 加購方案，適用短期單一問題快占。
              </p>
            </section>

            {/* Payment & Refund */}
            <section className="rounded-2xl bg-[#14131B] border border-white/10 p-4 space-y-2 text-xs text-zinc-300 leading-relaxed">
              <p className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#06C755]" /> 付款安全、轉帳回填與退款說明
              </p>
              <p>
                全站付款主要透過綠界科技（ECPay）安全金流處理（信用卡、LINE Pay、ATM 虛擬帳號、超商代碼），本站不儲存信用卡資料；綠界 ATM 虛擬帳號與超商代碼入帳後會<strong>自動開通，不用回填後五碼</strong>。
              </p>
              <p>
                若使用銀行轉帳（人工對帳），請於轉帳後前往「收藏庫 → 我的付款與轉帳紀錄」回填 5 位數字帳號後五碼加速對帳，站長確認入帳後即會開通並通知您，不用另外私訊。
              </p>
              <p>
                數位內容開通後原則上不退費；若因系統錯誤無法正常查看內容，請來信{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-[#FFE184] underline underline-offset-2"
                >
                  {CONTACT_EMAIL}
                </a>
                ，我們會優先協助修復或重新開通，仍無法提供時辦理退款。
              </p>
            </section>

            {/* Payment FAQ (Same Source of Truth as /faq) */}
            <ProductFaqSection
              title="購買與付款常見問題"
              itemIds={[
                'payment-methods',
                'transfer-fill',
                'atm-virtual',
                'activation-time',
                'paid-not-activated',
              ]}
              categoryAnchor="payment"
              onOpenFaq={(hash) => {
                window.history.pushState({}, '', hash ? `/faq#${hash}` : '/faq');
                onNavigateLegal('faq');
              }}
            />
          </>
        )}
      </main>

      <SiteFooter onNavigateLegal={onNavigateLegal} />
    </div>
  );
};
