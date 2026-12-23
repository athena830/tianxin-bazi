import { Solar } from 'lunar-javascript';
import type { BaziChart, Wuxing } from '../types/bazi';
import type { CalendarMonth, CalendarResult, LuckyDay, LuckyDayType } from '../types/calendar';

// ==================== CENTRALIZED PRICING & ROLLING SUBSCRIPTION CONSTANTS ====================
export const FREE_SOLAR_MONTHS = 2;
export const GRACE_PERIOD_DAYS = 30;
export const RENEWAL_REMINDER_DAYS = 30;
export const CALENDAR_ORIGINAL_PRICE_TWD = 99;
export const CALENDAR_PRICE_TWD = 49;
export const CALENDAR_PRICE_LABEL = `限時優惠 NT$${CALENDAR_PRICE_TWD}／年`;
export const CALENDAR_ICS_FILENAME = '天心仙姑行動月曆.ics';

// ==================== ASTROLOGICAL LOOKUP TABLES ====================
const GAN_WUXING: Record<string, Wuxing> = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水',
};

const GAN_YINYANG: Record<string, '陽' | '陰'> = {
  甲: '陽', 乙: '陰',
  丙: '陽', 丁: '陰',
  戊: '陽', 己: '陰',
  庚: '陽', 辛: '陰',
  壬: '陽', 癸: '陰',
};

const ZHI_WUXING: Record<string, Wuxing> = {
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
  申: '金', 酉: '金',
  亥: '水', 子: '水',
};

const GENERATES: Record<Wuxing, Wuxing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<Wuxing, Wuxing> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

// 天干五合（合化貼身）
const STEM_COMBINE: Record<string, string> = {
  甲: '己', 己: '甲',
  乙: '庚', 庚: '乙',
  丙: '辛', 辛: '丙',
  丁: '壬', 壬: '丁',
  戊: '癸', 癸: '戊',
};

// 地支六沖（避開日核心判定）
const BRANCH_CLASH: Record<string, string> = {
  子: '午', 午: '子',
  丑: '未', 未: '丑',
  寅: '申', 申: '寅',
  卯: '酉', 酉: '卯',
  辰: '戌', 戌: '辰',
  巳: '亥', 亥: '巳',
};

// 天乙貴人（依日干查日支）
const TIANYI_NOBLE: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
  辛: ['午', '寅'],
};

// 桃花（咸池，依年支／日支查日支）
const PEACH_BLOSSOM: Record<string, string> = {
  申: '酉', 子: '酉', 辰: '酉',
  寅: '卯', 午: '卯', 戌: '卯',
  巳: '午', 酉: '午', 丑: '午',
  亥: '子', 卯: '子', 未: '子',
};

const JIE_TERMS = [
  '立春',
  '驚蟄',
  '清明',
  '立夏',
  '芒種',
  '小暑',
  '立秋',
  '白露',
  '寒露',
  '立冬',
  '大雪',
  '小寒',
] as const;

const S2T_TERM: Record<string, string> = {
  惊蛰: '驚蟄',
  芒种: '芒種',
};

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function getTenGod(dayMaster: string, targetGan: string): string {
  const dmWx = GAN_WUXING[dayMaster];
  const tgWx = GAN_WUXING[targetGan];
  if (!dmWx || !tgWx) return '比肩';
  const samePolarity = GAN_YINYANG[dayMaster] === GAN_YINYANG[targetGan];
  if (dmWx === tgWx) return samePolarity ? '比肩' : '劫財';
  if (GENERATES[dmWx] === tgWx) return samePolarity ? '食神' : '傷官';
  if (CONTROLS[dmWx] === tgWx) return samePolarity ? '偏財' : '正財';
  if (CONTROLS[tgWx] === dmWx) return samePolarity ? '七殺' : '正官';
  return samePolarity ? '偏印' : '正印';
}

// ==================== EDITABLE MONTHLY FOCUS TEMPLATE TABLE (十神 × 喜忌) ====================
interface MonthTemplate {
  keyword: string;
  goodFor: string[];
  avoid: string[];
}

export const TEN_GOD_MONTH_TEMPLATES: Record<
  string,
  { fav: MonthTemplate; unfav: MonthTemplate; neutral: MonthTemplate }
> = {
  比肩: {
    fav: {
      keyword: '並肩突破月',
      goodFor: ['主動提案爭取主導權', '找同頻夥伴合作', '放大個人專業口碑'],
      avoid: ['過度客氣把功勞讓給別人', '猶豫不決錯失先機'],
    },
    unfav: {
      keyword: '守界防爭月',
      goodFor: ['專注把核心本業做深', '帳目與分工白紙黑字'],
      avoid: ['合夥出錢或借錢給親友', '與同儕意氣用事硬碰硬'],
    },
    neutral: {
      keyword: '穩步累積月',
      goodFor: ['整理作品集與履歷', '維繫核心人脈', '盤點資源'],
      avoid: ['盲目跟風投入不熟領域', '同時開太多戰線'],
    },
  },
  劫財: {
    fav: {
      keyword: '人脈破局月',
      goodFor: ['跨界交流拓展客源', '團隊衝刺業績', '談資源互換'],
      avoid: ['進帳後忘記先留緊急預備金', '答應超出負荷的人情請託'],
    },
    unfav: {
      keyword: '鎖財防漏月',
      goodFor: ['盤點固定開銷做減法', '把資金轉進定存或穩健資產'],
      avoid: ['大額衝動消費或高風險跟風花費', '幫人作保或輕信高報酬話術'],
    },
    neutral: {
      keyword: '篩選隊友月',
      goodFor: ['測試合作默契', '精簡無效社交', '整理財務預算'],
      avoid: ['因愛面子硬撐買單', '未看清條件就簽長約'],
    },
  },
  食神: {
    fav: {
      keyword: '才華變現月',
      goodFor: ['發表作品與品牌曝光', '談輕鬆長尾合作', '安排質感約會'],
      avoid: ['過度追求完美而延後上線', '作息太鬆散拖延進度'],
    },
    unfav: {
      keyword: '收心落地月',
      goodFor: ['替重要任務設定明確截止日', '規律運動排解倦怠'],
      avoid: ['報復性熬夜與情緒性消費', '想太多卻遲遲不動手'],
    },
    neutral: {
      keyword: '品味滋養月',
      goodFor: ['進修有興趣的新技能', '與老友聚會交換靈感', '打磨內容'],
      avoid: ['過度安逸忽略市場變化', '忽略身體警訊'],
    },
  },
  傷官: {
    fav: {
      keyword: '創意翻盤月',
      goodFor: ['大膽端出差異化方案', '面試新跑道或談高客單', '個人曝光'],
      avoid: ['得理不饒人傷到盟友', '沒備案就衝動裸辭'],
    },
    unfav: {
      keyword: '藏鋒避口舌月',
      goodFor: ['把批判力轉成作品細節', '遇爭議先冷靜 24 小時'],
      avoid: ['在公開場合頂撞主管或長輩', '情緒上頭做重大決定'],
    },
    neutral: {
      keyword: '升級轉型月',
      goodFor: ['研究新工具與新副業方向', '重新定位個人優勢'],
      avoid: ['因一時煩躁推翻原本好計畫', '與人爭辯無意義對錯'],
    },
  },
  正財: {
    fav: {
      keyword: '穩健進財月',
      goodFor: ['談加薪與績效獎金', '催收款項與簽訂正式合約', '長期理財'],
      avoid: ['好高騖遠放棄穩定現金流', '過度保守錯失自我升級機會'],
    },
    unfav: {
      keyword: '精打細算守成月',
      goodFor: ['嚴控預算與現金流', '專注高把握度的本業產出'],
      avoid: ['大額支出或高槓桿投機', '為了小利透支健康'],
    },
    neutral: {
      keyword: '踏實收割月',
      goodFor: ['檢視年度財務目標', '固定儲蓄與收款對帳', '穩步推進專案'],
      avoid: ['簽署權責不清的長期合約', '輕忽合約細節'],
    },
  },
  偏財: {
    fav: {
      keyword: '大財機會月',
      goodFor: ['開發副業與跨界合作', '主動談分潤與業務大單', '拓展人脈'],
      avoid: ['順風時過度擴張忘記設停損', '把短期運氣當長期常態'],
    },
    unfav: {
      keyword: '防破財守成月',
      goodFor: ['守住本業與既有客戶', '保守配置資金'],
      avoid: ['聽明牌衝動跟風', '衝動大額花費或情緒買單'],
    },
    neutral: {
      keyword: '試水溫佈局月',
      goodFor: ['用小額成本測試新商機', '多參加異業交流蒐集資訊'],
      avoid: ['一次押滿所有籌碼', '忽略本業基本盤'],
    },
  },
  正官: {
    fav: {
      keyword: '升遷貴人月',
      goodFor: ['面試大平台或談升遷職位', '主動向主管展現成果', '建立信譽'],
      avoid: ['過度自謙不敢要應得頭銜', '替他人背不必要的鍋'],
    },
    unfav: {
      keyword: '抗壓調頻月',
      goodFor: ['先談清權責與界線再接任務', '留出固定喘息與睡眠時間'],
      avoid: ['完美主義硬扛到過勞', '在壓力高峰倉促離職'],
    },
    neutral: {
      keyword: '立規築基月',
      goodFor: ['考取專業證照或建立 SOP', '按部就班累積職涯信用'],
      avoid: ['投機取巧走捷徑', '忽略細節流程'],
    },
  },
  七殺: {
    fav: {
      keyword: '魄力破關月',
      goodFor: ['接下高難度關鍵專案', '果斷止損無效關係或工作', '談判博弈'],
      avoid: ['衝太快忘記預留退路', '忽視團隊溝通節奏'],
    },
    unfav: {
      keyword: '避險沉潛月',
      goodFor: ['放慢腳步顧好身體與睡眠', '把力氣集中在最重要 1 件事'],
      avoid: ['硬碰硬正面衝突', '熬夜過勞或高風險變動'],
    },
    neutral: {
      keyword: '實戰練兵月',
      goodFor: ['解決拖延已久的硬骨頭問題', '強化抗壓與危機處理能力'],
      avoid: ['同時接下過多高壓承諾', '急躁下結論'],
    },
  },
  正印: {
    fav: {
      keyword: '貴人護航月',
      goodFor: ['請教前輩長輩或找伯樂引薦', '進修拿證照', '簽署重要合約'],
      avoid: ['想太周全反而拖延出手', '過度依賴他人替你決定'],
    },
    unfav: {
      keyword: '去蕪存菁月',
      goodFor: ['減少資訊焦慮、先做最小一步', '整理居家與工作空間'],
      avoid: ['陷入反覆內耗與自我懷疑', '聽太多雜音動搖方向'],
    },
    neutral: {
      keyword: '充電蓄力月',
      goodFor: ['系統化學習與閱讀', '修復身心能量', '規劃下一季目標'],
      avoid: ['只規劃不落地執行', '把決定一拖再拖'],
    },
  },
  偏印: {
    fav: {
      keyword: '靈感洞察月',
      goodFor: ['做深度策略與高門檻專業研究', '獨處產出關鍵企劃', '顧問諮詢'],
      avoid: ['過度低調讓別人看不見成果', '對好意過度防備'],
    },
    unfav: {
      keyword: '破除內耗月',
      goodFor: ['找信任的朋友聊聊跳脫鑽牛角尖', '多曬太陽與規律作息'],
      avoid: ['深夜胡思亂想做重大決定', '孤立自己拒絕外界支援'],
    },
    neutral: {
      keyword: '深耕專長月',
      goodFor: ['打磨難以被取代的冷門技能', '靜心覆盤過去得失'],
      avoid: ['過度懷疑他人動機', '半途而廢放棄好點子'],
    },
  },
};

// ==================== DATE HELPERS ====================
export function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function getTaiwanTodayYmd(now: Date = new Date()): string {
  const tw = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return formatYmd(tw.getUTCFullYear(), tw.getUTCMonth() + 1, tw.getUTCDate());
}

export function addDaysToYmd(ymd: string, days: number): string {
  const dt = parseYmdToUtc(ymd);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Adds 1 calendar year inclusively: e.g. 2027-01-06 -> 2028-01-05; 2028-02-29 -> 2029-02-28.
 */
export function addOneYearInclusiveYmd(startYmd: string): string {
  const [y, m, d] = startYmd.split('-').map(Number);
  const dt = new Date(Date.UTC((y || 2027) + 1, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

interface SolarTermInterval {
  name: string;
  startDate: string; // YYYY-MM-DD (inclusive)
  endDate: string;   // YYYY-MM-DD (inclusive)
}

function getSolarTermIntervalsForRange(rangeStart: string, rangeEnd: string): SolarTermInterval[] {
  const startYear = Number(rangeStart.slice(0, 4)) || 2026;
  const endYear = Number(rangeEnd.slice(0, 4)) || startYear + 1;
  // Scan with generous padding (1.5 months before & after) so boundary solar terms are always captured
  const scanStart = new Date(Date.UTC(startYear - 1, 10, 1));
  const scanEnd = new Date(Date.UTC(endYear + 1, 1, 20));

  const markers: Array<{ name: string; dateStr: string }> = [];
  for (let cur = new Date(scanStart); cur <= scanEnd; cur.setUTCDate(cur.getUTCDate() + 1)) {
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth() + 1;
    const d = cur.getUTCDate();
    const solar = Solar.fromYmdHms(y, m, d, 12, 0, 0);
    const rawTerm = solar.getLunar().getJieQi();
    if (!rawTerm) continue;
    const term = S2T_TERM[rawTerm] || rawTerm;
    if ((JIE_TERMS as readonly string[]).includes(term)) {
      markers.push({ name: term, dateStr: formatYmd(y, m, d) });
    }
  }

  const intervals: SolarTermInterval[] = [];
  for (let i = 0; i < markers.length - 1; i++) {
    const startDate = markers[i].dateStr;
    const endDate = prevDayYmd(markers[i + 1].dateStr);
    if (endDate >= rangeStart && startDate <= rangeEnd) {
      intervals.push({ name: markers[i].name, startDate, endDate });
    }
  }
  return intervals;
}

/**
 * Returns the rolling free preview window: current solar-term month start -> next solar-term month end.
 */
export function getFreePreviewRange(todayYmd: string = getTaiwanTodayYmd()): {
  startDate: string;
  endDate: string;
  currentTermName: string;
  nextTermName: string;
} {
  const probeEnd = addDaysToYmd(todayYmd, 75);
  const intervals = getSolarTermIntervalsForRange(todayYmd, probeEnd);
  const currentIdx = intervals.findIndex(
    (iv) => iv.startDate <= todayYmd && iv.endDate >= todayYmd
  );
  const first = currentIdx >= 0 ? intervals[currentIdx] : intervals[0];
  const second = currentIdx >= 0 ? intervals[currentIdx + 1] : intervals[1];

  if (first && second) {
    return {
      startDate: first.startDate,
      endDate: second.endDate,
      currentTermName: first.name,
      nextTermName: second.name,
    };
  }
  return {
    startDate: todayYmd,
    endDate: addDaysToYmd(todayYmd, 59),
    currentTermName: first?.name || '',
    nextTermName: second?.name || '',
  };
}

function parseYmdToUtc(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function prevDayYmd(ymd: string): string {
  const dt = parseYmdToUtc(ymd);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

// ==================== PURE CALENDAR CALCULATION ENGINE (DATE-RANGE BASED) ====================
export function calculateBaziCalendarForRange(
  chart: BaziChart,
  ownerName: string,
  rangeStart: string,
  rangeEnd: string
): CalendarResult {
  const dm = chart.dayMaster;
  const dmWx = chart.dayMasterWuxing;
  const favSet = new Set<Wuxing>(chart.favorableElements);
  const unfavSet = new Set<Wuxing>(chart.unfavorableElements);
  const mainUnfav = chart.unfavorableElements[0];

  const nobleBranches = new Set<string>(TIANYI_NOBLE[dm] || []);
  const peachBranches = new Set<string>(
    [PEACH_BLOSSOM[chart.pillars.year.zhi], PEACH_BLOSSOM[chart.pillars.day.zhi]].filter(Boolean)
  );
  const dayClashBranch = BRANCH_CLASH[chart.pillars.day.zhi] || '';
  const monthClashBranch = BRANCH_CLASH[chart.pillars.month.zhi] || '';
  const stemCombineTarget = STEM_COMBINE[dm] || '';

  const intervals = getSolarTermIntervalsForRange(rangeStart, rangeEnd);
  const months: CalendarMonth[] = [];
  const allLuckyDays: LuckyDay[] = [];
  const allAvoidDays: LuckyDay[] = [];

  for (let i = 0; i < intervals.length; i++) {
    const iv = intervals[i];
    const fullStartDate = iv.startDate;
    const fullEndDate = iv.endDate;
    const startDate = fullStartDate < rangeStart ? rangeStart : fullStartDate;
    const endDate = fullEndDate > rangeEnd ? rangeEnd : fullEndDate;
    const isPartial = startDate !== fullStartDate || endDate !== fullEndDate;
    const solarTermName = iv.name;

    // Sample midpoint of the TRUE solar-term month to get exact lunar-javascript month pillar
    const fullStartUtc = parseYmdToUtc(fullStartDate);
    const midUtc = new Date(fullStartUtc);
    midUtc.setUTCDate(midUtc.getUTCDate() + 10);
    const midEc = Solar.fromYmdHms(
      midUtc.getUTCFullYear(),
      midUtc.getUTCMonth() + 1,
      midUtc.getUTCDate(),
      12,
      0,
      0
    )
      .getLunar()
      .getEightChar();

    const mGan = midEc.getMonthGan();
    const mZhi = midEc.getMonthZhi();
    const mGanZhi = `${mGan}${mZhi}`;
    const mTenGod = getTenGod(dm, mGan);
    const mGanWx = GAN_WUXING[mGan] || '土';
    const mZhiWx = ZHI_WUXING[mZhi] || '土';
    const isFavorable = favSet.has(mGanWx) || favSet.has(mZhiWx);
    const isUnfavorable = !isFavorable && (unfavSet.has(mGanWx) || unfavSet.has(mZhiWx));

    const tplGroup = TEN_GOD_MONTH_TEMPLATES[mTenGod] || TEN_GOD_MONTH_TEMPLATES['正財'];
    const tpl = isFavorable ? tplGroup.fav : isUnfavorable ? tplGroup.unfav : tplGroup.neutral;

    // If month branch itself is peach blossom and not unfavorable, surface 桃花月 nuance
    const keyword =
      peachBranches.has(mZhi) && !isUnfavorable && mTenGod !== '正財' && mTenGod !== '偏財'
        ? `${tpl.keyword.replace('月', '')}・桃花月`
        : tpl.keyword;

    // Scan ONLY days within the clipped [startDate, endDate] range
    const rawLucky: LuckyDay[] = [];
    const rawAvoid: LuckyDay[] = [];
    const scanStartUtc = parseYmdToUtc(startDate);
    const scanEndUtc = parseYmdToUtc(endDate);

    for (let cur = new Date(scanStartUtc); cur <= scanEndUtc; cur.setUTCDate(cur.getUTCDate() + 1)) {
      const y = cur.getUTCFullYear();
      const m = cur.getUTCMonth() + 1;
      const d = cur.getUTCDate();
      const dateStr = formatYmd(y, m, d);
      const weekday = WEEKDAYS[cur.getUTCDay()];

      const ec = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getEightChar();
      const dGan = ec.getDayGan();
      const dZhi = ec.getDayZhi();
      const dGanZhi = `${dGan}${dZhi}`;
      const dTenGod = getTenGod(dm, dGan);
      const dGanWx = GAN_WUXING[dGan] || '土';
      const dZhiWx = ZHI_WUXING[dZhi] || '土';

      // 1. Check Avoid Day (避開日: 日支沖本命日支, or 日干為忌神且沖月支)
      const clashesDay = dZhi === dayClashBranch;
      const clashesMonthWithUnfav = dGanWx === mainUnfav && dZhi === monthClashBranch;
      if (clashesDay || clashesMonthWithUnfav) {
        const reason = clashesDay
          ? `當日地支「${dZhi}」與你的本命日支（夫妻宮／內在核心）「${chart.pillars.day.zhi}」六沖，情緒與局勢易有突發拉扯。`
          : `當日天干「${dGan}」為你的忌神「${mainUnfav}」，且地支「${dZhi}」沖本命月支「${chart.pillars.month.zhi}」，推進大事易遇阻力。`;
        rawAvoid.push({
          dateStr,
          year: y,
          month: m,
          day: d,
          weekday,
          ganZhi: dGanZhi,
          gan: dGan,
          zhi: dZhi,
          types: ['avoid'],
          labels: ['大事緩一天'],
          isAvoid: true,
          score: clashesDay ? 10 : 6,
          title: '大事緩一天',
          goodFor: '宜例行公事、獨處整理、早睡養神；重大簽約、談判、表白或大額支出先緩一天。',
          reason,
        });
        continue; // Avoid days are NEVER merged into lucky days or exported to .ics
      }

      // 2. Check Lucky Day criteria (merge multiple tags into ONE event!)
      const types: LuckyDayType[] = [];
      const labels: string[] = [];
      const goodForParts: string[] = [];
      const reasonParts: string[] = [];
      let score = 0;
      let isStrongWealth = false;

      // 進財日：日干為正財／偏財
      if (dTenGod === '正財' || dTenGod === '偏財') {
        types.push('wealth');
        const combinesDm = dGan === stemCombineTarget;
        if (combinesDm) {
          isStrongWealth = true;
          labels.push('強進財');
          goodForParts.push('適合談錢、收款、報價與簽訂合作');
          reasonParts.push(`${dGan}日為你的${dTenGod}且與日主${dm}${dmWx}五合，財星貼身`);
          score += 50;
        } else {
          labels.push('進財');
          goodForParts.push('適合收款、整理財務、談報價或推進業績');
          reasonParts.push(`${dGan}日為你的「${dTenGod}」星到位，利於金錢與資源流動`);
          score += 24;
        }
      }

      // 貴人日：日支為天乙貴人
      if (nobleBranches.has(dZhi)) {
        types.push('noble');
        labels.push('貴人');
        goodForParts.push('適合見重要的人、面試、提案或尋求協助');
        reasonParts.push(`日支「${dZhi}」為${dm}${dmWx}日主之天乙貴人，關鍵時刻易遇幫手`);
        score += 36;
      }

      // 桃花日：日支為桃花（咸池）
      if (peachBranches.has(dZhi)) {
        types.push('peach');
        labels.push('桃花');
        goodForParts.push('適合約會、社交聚會、個人曝光或談人緣合作');
        const sourceBranch =
          PEACH_BLOSSOM[chart.pillars.day.zhi] === dZhi
            ? `日支「${chart.pillars.day.zhi}」`
            : `年支「${chart.pillars.year.zhi}」`;
        reasonParts.push(`日支「${dZhi}」引動本命${sourceBranch}桃花位，魅力與好人緣放大`);
        score += 28;
      }

      // 官星日：日干為正官／七殺
      if (dTenGod === '正官' || dTenGod === '七殺') {
        types.push('career');
        labels.push('官星');
        goodForParts.push('適合面試、談職位條件、向主管匯報或拍板決策');
        reasonParts.push(`${dGan}日透出「${dTenGod}」，利於展現專業份量與職涯推進`);
        score += 20;
      }

      if (types.length === 0) continue;

      // Boost score for favorable elements & multi-tag synergy
      if (favSet.has(dGanWx)) {
        score += 18;
        reasonParts.push(`天干「${dGan}（${dGanWx}）」正是你的喜用神加分`);
      }
      if (favSet.has(dZhiWx)) {
        score += 14;
      }
      if (types.length >= 2) {
        score += 25;
      }
      if (unfavSet.has(dGanWx) && !isStrongWealth) {
        score -= 10;
      }

      const combinedTag = labels.join('＋');
      const primaryTitle = isStrongWealth
        ? `${combinedTag}｜適合談錢收款`
        : types.includes('noble') && types.includes('career')
        ? `${combinedTag}｜適合面試談條件`
        : types.includes('noble')
        ? `${combinedTag}｜適合見貴人談合作`
        : types.includes('wealth')
        ? `${combinedTag}｜適合收款談合作`
        : types.includes('peach')
        ? `${combinedTag}｜適合約會社交曝光`
        : `${combinedTag}｜適合面試與推進職涯`;

      rawLucky.push({
        dateStr,
        year: y,
        month: m,
        day: d,
        weekday,
        ganZhi: dGanZhi,
        gan: dGan,
        zhi: dZhi,
        types,
        labels,
        isStrongWealth,
        score,
        title: primaryTitle,
        goodFor: Array.from(new Set(goodForParts)).join('；') + '。',
        reason: reasonParts.join('；') + '。',
      });
    }

    // Cap each category to at most 5 strongest days per month so the calendar never feels spammed
    const selectedDateSet = new Set<string>();
    const categories: LuckyDayType[] = ['wealth', 'noble', 'peach', 'career'];
    const CAP_PER_CATEGORY = 5;

    for (const cat of categories) {
      const candidates = rawLucky
        .filter((item) => item.types.includes(cat))
        .sort((a, b) => b.score - a.score || a.dateStr.localeCompare(b.dateStr));
      for (const item of candidates.slice(0, CAP_PER_CATEGORY)) {
        selectedDateSet.add(item.dateStr);
      }
    }

    const luckyDays = rawLucky
      .filter((item) => selectedDateSet.has(item.dateStr))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    const avoidDays = rawAvoid
      .sort((a, b) => b.score - a.score || a.dateStr.localeCompare(b.dateStr))
      .slice(0, 4)
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    months.push({
      index: i + 1,
      year: Number(startDate.slice(0, 4)),
      solarTermName,
      startDate,
      endDate,
      fullStartDate,
      fullEndDate,
      isPartial,
      ganZhi: mGanZhi,
      gan: mGan,
      zhi: mZhi,
      tenGod: mTenGod,
      wuxing: mGanWx,
      isFavorable,
      isUnfavorable,
      keyword,
      goodFor: tpl.goodFor,
      avoid: tpl.avoid,
      luckyDays,
      avoidDays,
    });

    allLuckyDays.push(...luckyDays);
    allAvoidDays.push(...avoidDays);
  }

  return {
    rangeStart,
    rangeEnd,
    ownerName,
    dayMaster: dm,
    dayMasterWuxing: dmWx,
    strength: chart.strength,
    favorableElements: chart.favorableElements,
    unfavorableElements: chart.unfavorableElements,
    months,
    allLuckyDays,
    allAvoidDays,
  };
}

export function isMonthInRange(
  month: CalendarMonth,
  rangeStart: string,
  rangeEnd: string
): boolean {
  return month.endDate >= rangeStart && month.startDate <= rangeEnd;
}
