import { Solar, Lunar } from 'lunar-javascript';
import type { BaziChart, BirthInput, DaYunItem, PillarData, Wuxing } from '../types/bazi';

export const CITY_LONGITUDES: Record<string, number> = {
  // 台灣全部 22 縣市（UTC+8，標準經度 120°E）
  '基隆市': 121.74,
  '台北市': 121.56,
  '新北市': 121.46,
  '桃園市': 121.30,
  '新竹市': 120.97,
  '新竹縣': 121.01,
  '苗栗縣': 120.82,
  '台中市': 120.68,
  '彰化縣': 120.54,
  '南投縣': 120.68,
  '雲林縣': 120.54,
  '嘉義市': 120.45,
  '嘉義縣': 120.29,
  '台南市': 120.21,
  '高雄市': 120.30,
  '屏東縣': 120.49,
  '宜蘭縣': 121.75,
  '花蓮縣': 121.60,
  '台東縣': 121.15,
  '澎湖縣': 119.57,
  '金門縣': 118.32,
  '連江縣（馬祖）': 119.95,
  // 鄰近亞洲地區
  '香港': 114.17,
  '澳門': 113.54,
  '日本（東京）': 139.69,
  '日本（大阪）': 135.50,
  '越南（胡志明市）': 106.66,
  '越南（河內）': 105.85,
  '新加坡': 103.82,
  '馬來西亞（吉隆坡）': 101.69,
  '不校正（標準時間）': 120.0,
};

// Local standard meridian by region (defaults to 120°E for UTC+8)
const CITY_STANDARD_MERIDIANS: Record<string, number> = {
  '日本（東京）': 135.0,
  '日本（大阪）': 135.0,
  '越南（胡志明市）': 105.0,
  '越南（河內）': 105.0,
};

export const GAN_WUXING: Record<string, Wuxing> = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水',
};

export const ZHI_WUXING: Record<string, Wuxing> = {
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
  申: '金', 酉: '金',
  亥: '水', 子: '水',
};

export const GAN_YINYANG: Record<string, '陽' | '陰'> = {
  甲: '陽', 乙: '陰',
  丙: '陽', 丁: '陰',
  戊: '陽', 己: '陰',
  庚: '陽', 辛: '陰',
  壬: '陽', 癸: '陰',
};

// Five elements generating & controlling cycles
const GENERATES: Record<Wuxing, Wuxing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GENERATED_BY: Record<Wuxing, Wuxing> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const CONTROLS: Record<Wuxing, Wuxing> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const CONTROLLED_BY: Record<Wuxing, Wuxing> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };

const S2T_MAP: Record<string, string> = {
  伤: '傷',
  财: '財',
  杀: '殺',
  长: '長',
  带: '帶',
  临: '臨',
  绝: '絕',
  养: '養',
  阳: '陽',
  阴: '陰',
  龙: '龍',
  马: '馬',
  鸡: '雞',
  猪: '豬',
  闰: '閏',
};

function toTraditional(str: string): string {
  return str.replace(/[伤财杀长带临绝养阳阴龙马鸡猪闰]/g, (ch) => S2T_MAP[ch] || ch);
}

export function getTenGod(dayGan: string, targetGan: string): string {
  if (!dayGan || !targetGan || !GAN_WUXING[dayGan] || !GAN_WUXING[targetGan]) return '';
  const me = GAN_WUXING[dayGan];
  const other = GAN_WUXING[targetGan];
  const samePolarity = GAN_YINYANG[dayGan] === GAN_YINYANG[targetGan];

  if (other === me) return samePolarity ? '比肩' : '劫財';
  if (GENERATES[me] === other) return samePolarity ? '食神' : '傷官';
  if (CONTROLS[me] === other) return samePolarity ? '偏財' : '正財';
  if (CONTROLLED_BY[me] === other) return samePolarity ? '七殺' : '正官';
  if (GENERATED_BY[me] === other) return samePolarity ? '偏印' : '正印';
  return '';
}

function getShenShaForZhi(dayGan: string, yearZhi: string, dayZhi: string, zhi: string, isDayPillar: boolean): string[] {
  const tags: string[] = [];
  if (!zhi || zhi === '?') return tags;

  // 天乙貴人 (by Day Gan)
  const tianYiMap: Record<string, string[]> = {
    甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
    乙: ['子', '申'], 己: ['子', '申'],
    丙: ['亥', '酉'], 丁: ['亥', '酉'],
    壬: ['卯', '巳'], 癸: ['卯', '巳'],
    辛: ['午', '寅'],
  };
  if (tianYiMap[dayGan]?.includes(zhi)) tags.push('天乙貴人');

  // 文昌貴人 (by Day Gan)
  const wenChangMap: Record<string, string> = {
    甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申',
    己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯',
  };
  if (wenChangMap[dayGan] === zhi) tags.push('文昌');

  // 祿神 (by Day Gan)
  const luShenMap: Record<string, string> = {
    甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
    己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
  };
  if (luShenMap[dayGan] === zhi) tags.push('祿神');

  // 羊刃 (by Yang Day Gan)
  const yangRenMap: Record<string, string> = {
    甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子',
  };
  if (yangRenMap[dayGan] === zhi) tags.push('羊刃');

  // Helper for Sanhe-based ShenSha (checked against both Year Zhi and Day Zhi)
  const anchors = [yearZhi, dayZhi];
  const checkGroup = (map: Record<string, string>) => anchors.some((a) => map[a] === zhi);

  // 桃花 (咸池)
  const taoHuaMap: Record<string, string> = {
    申: '酉', 子: '酉', 辰: '酉',
    寅: '卯', 午: '卯', 戌: '卯',
    巳: '午', 酉: '午', 丑: '午',
    亥: '子', 卯: '子', 未: '子',
  };
  if (checkGroup(taoHuaMap)) tags.push('桃花');

  // 驛馬
  const yiMaMap: Record<string, string> = {
    申: '寅', 子: '寅', 辰: '寅',
    寅: '申', 午: '申', 戌: '申',
    巳: '亥', 酉: '亥', 丑: '亥',
    亥: '巳', 卯: '巳', 未: '巳',
  };
  if (checkGroup(yiMaMap)) tags.push('驛馬');

  // 華蓋
  const huaGaiMap: Record<string, string> = {
    申: '辰', 子: '辰', 辰: '辰',
    寅: '戌', 午: '戌', 戌: '戌',
    巳: '丑', 酉: '丑', 丑: '丑',
    亥: '未', 卯: '未', 未: '未',
  };
  if (checkGroup(huaGaiMap)) tags.push('華蓋');

  // 將星
  const jiangXingMap: Record<string, string> = {
    申: '子', 子: '子', 辰: '子',
    寅: '午', 午: '午', 戌: '午',
    巳: '酉', 酉: '酉', 丑: '酉',
    亥: '卯', 卯: '卯', 未: '卯',
  };
  if (checkGroup(jiangXingMap)) tags.push('將星');

  // 魁罡 (Day Pillar only)
  if (isDayPillar && ['庚辰', '庚戌', '壬辰', '戊戌'].includes(dayGan + zhi)) {
    tags.push('魁罡');
  }

  return Array.from(new Set(tags)).slice(0, 3);
}

export function calculateBaziChart(input: BirthInput): BaziChart {
  const longitude = CITY_LONGITUDES[input.birthCity] ?? 121.56;
  const standardMeridian = CITY_STANDARD_MERIDIANS[input.birthCity] ?? 120.0;
  const trueSolarOffsetMin =
    input.hour === null ? 0 : Math.round((longitude - standardMeridian) * 4);

  const rawHour = input.hour ?? 12;
  const rawMinute = input.hour === null ? 0 : input.minute;

  // Resolve Solar & Lunar
  let baseSolar: ReturnType<typeof Solar.fromYmdHms>;
  if (input.calendarType === 'lunar') {
    const tmpLunar = Lunar.fromYmdHms(input.year, input.month, input.day, rawHour, rawMinute, 0);
    baseSolar = tmpLunar.getSolar();
  } else {
    baseSolar = Solar.fromYmdHms(input.year, input.month, input.day, rawHour, rawMinute, 0);
  }

  // Apply true solar time offset if birth hour is known
  const jsDate = new Date(
    baseSolar.getYear(),
    baseSolar.getMonth() - 1,
    baseSolar.getDay(),
    baseSolar.getHour(),
    baseSolar.getMinute(),
    0
  );
  if (input.hour !== null && trueSolarOffsetMin !== 0) {
    jsDate.setMinutes(jsDate.getMinutes() + trueSolarOffsetMin);
  }

  const adjustedSolar = Solar.fromYmdHms(
    jsDate.getFullYear(),
    jsDate.getMonth() + 1,
    jsDate.getDate(),
    jsDate.getHours(),
    jsDate.getMinutes(),
    0
  );
  const lunar = adjustedSolar.getLunar();
  const ec = lunar.getEightChar();
  ec.setSect(2);

  const yearGan = ec.getYearGan();
  const yearZhi = ec.getYearZhi();
  const monthGan = ec.getMonthGan();
  const monthZhi = ec.getMonthZhi();
  const dayGan = ec.getDayGan();
  const dayZhi = ec.getDayZhi();
  const hasHour = input.hour !== null;
  const hourGan = hasHour ? ec.getTimeGan() : '?';
  const hourZhi = hasHour ? ec.getTimeZhi() : '?';

  const yearPillar: PillarData = {
    label: '年柱',
    gan: yearGan,
    zhi: yearZhi,
    ganWuxing: GAN_WUXING[yearGan],
    zhiWuxing: ZHI_WUXING[yearZhi],
    ganShishen: toTraditional(ec.getYearShiShenGan()),
    zhiShishen: toTraditional(ec.getYearShiShenZhi()[0] || ''),
    hiddenGans: ec.getYearHideGan(),
    naYin: toTraditional(ec.getYearNaYin()),
    diShi: toTraditional(ec.getYearDiShi()),
    shenSha: getShenShaForZhi(dayGan, yearZhi, dayZhi, yearZhi, false),
  };

  const monthPillar: PillarData = {
    label: '月柱',
    gan: monthGan,
    zhi: monthZhi,
    ganWuxing: GAN_WUXING[monthGan],
    zhiWuxing: ZHI_WUXING[monthZhi],
    ganShishen: toTraditional(ec.getMonthShiShenGan()),
    zhiShishen: toTraditional(ec.getMonthShiShenZhi()[0] || ''),
    hiddenGans: ec.getMonthHideGan(),
    naYin: toTraditional(ec.getMonthNaYin()),
    diShi: toTraditional(ec.getMonthDiShi()),
    shenSha: getShenShaForZhi(dayGan, yearZhi, dayZhi, monthZhi, false),
  };

  const dayPillar: PillarData = {
    label: '日柱',
    gan: dayGan,
    zhi: dayZhi,
    ganWuxing: GAN_WUXING[dayGan],
    zhiWuxing: ZHI_WUXING[dayZhi],
    ganShishen: '日主',
    zhiShishen: toTraditional(ec.getDayShiShenZhi()[0] || ''),
    hiddenGans: ec.getDayHideGan(),
    naYin: toTraditional(ec.getDayNaYin()),
    diShi: toTraditional(ec.getDayDiShi()),
    shenSha: getShenShaForZhi(dayGan, yearZhi, dayZhi, dayZhi, true),
  };

  const hourPillar: PillarData = {
    label: '時柱',
    gan: hourGan,
    zhi: hourZhi,
    ganWuxing: hasHour ? GAN_WUXING[hourGan] : null,
    zhiWuxing: hasHour ? ZHI_WUXING[hourZhi] : null,
    ganShishen: hasHour ? toTraditional(ec.getTimeShiShenGan()) : '未知',
    zhiShishen: hasHour ? toTraditional(ec.getTimeShiShenZhi()[0] || '') : '未知',
    hiddenGans: hasHour ? ec.getTimeHideGan() : [],
    naYin: hasHour ? toTraditional(ec.getTimeNaYin()) : '時辰未定',
    diShi: hasHour ? toTraditional(ec.getTimeDiShi()) : '—',
    shenSha: hasHour ? getShenShaForZhi(dayGan, yearZhi, dayZhi, hourZhi, false) : [],
  };

  // Weighted Five Elements scoring
  const rawWeights: Record<Wuxing, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const addWeight = (wx: Wuxing | null, w: number) => {
    if (wx) rawWeights[wx] += w;
  };
  addWeight(yearPillar.ganWuxing, 10);
  addWeight(yearPillar.zhiWuxing, 12);
  addWeight(monthPillar.ganWuxing, 12);
  addWeight(monthPillar.zhiWuxing, 32); // 月令最重
  addWeight(dayPillar.ganWuxing, 12);
  addWeight(dayPillar.zhiWuxing, 16);
  if (hasHour) {
    addWeight(hourPillar.ganWuxing, 10);
    addWeight(hourPillar.zhiWuxing, 12);
  }

  const totalW = Object.values(rawWeights).reduce((a, b) => a + b, 0) || 1;
  const wuxingScores: Record<Wuxing, number> = {
    木: Math.round((rawWeights.木 / totalW) * 100),
    火: Math.round((rawWeights.火 / totalW) * 100),
    土: Math.round((rawWeights.土 / totalW) * 100),
    金: Math.round((rawWeights.金 / totalW) * 100),
    水: Math.round((rawWeights.水 / totalW) * 100),
  };

  // Day Master strength (比劫 + 印星 vs 食傷 + 財 + 官殺)
  const dmWx = GAN_WUXING[dayGan];
  const resourceWx = GENERATED_BY[dmWx];
  const outputWx = GENERATES[dmWx];
  const wealthWx = CONTROLS[dmWx];
  const powerWx = CONTROLLED_BY[dmWx];

  const supportScore = wuxingScores[dmWx] + wuxingScores[resourceWx];
  let strength: '身強' | '身弱' | '中和' = '中和';
  if (supportScore >= 54) strength = '身強';
  else if (supportScore <= 42) strength = '身弱';

  let favorableElements: Wuxing[];
  let unfavorableElements: Wuxing[];
  if (strength === '身強') {
    favorableElements = [outputWx, wealthWx, powerWx].slice(0, 2);
    unfavorableElements = [dmWx, resourceWx];
  } else if (strength === '身弱') {
    favorableElements = [resourceWx, dmWx];
    unfavorableElements = [powerWx, wealthWx];
  } else {
    // 中和：補最弱的五行並取食傷/財流通
    const sorted = (Object.keys(wuxingScores) as Wuxing[]).sort((a, b) => wuxingScores[a] - wuxingScores[b]);
    favorableElements = [sorted[0], outputWx === sorted[0] ? wealthWx : outputWx];
    unfavorableElements = [sorted[sorted.length - 1], sorted[sorted.length - 2]];
  }

  // Dominant Ten God (prioritize month branch main qi, then visible stems)
  const tenGodCounts: Record<string, number> = {};
  const addTg = (tg: string, w: number) => {
    if (!tg || tg === '日主' || tg === '未知') return;
    tenGodCounts[tg] = (tenGodCounts[tg] || 0) + w;
  };
  addTg(monthPillar.zhiShishen, 3);
  addTg(monthPillar.ganShishen, 2);
  addTg(dayPillar.zhiShishen, 2);
  addTg(yearPillar.ganShishen, 1.5);
  addTg(yearPillar.zhiShishen, 1);
  if (hasHour) {
    addTg(hourPillar.ganShishen, 1.5);
    addTg(hourPillar.zhiShishen, 1);
  }
  const dominantTenGod =
    Object.entries(tenGodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || monthPillar.zhiShishen || '正官';

  // Calculate real DaYun (大運)
  const yun = ec.getYun(input.gender === 'male' ? 1 : 0);
  const rawDaYun = yun.getDaYun(9);
  const daYun: DaYunItem[] = rawDaYun
    .filter((d) => d.getGanZhi() && d.getGanZhi().length === 2)
    .map((d, idx) => {
      const gz = d.getGanZhi();
      const g = gz[0];
      const z = gz[1];
      return {
        index: idx + 1,
        startAge: d.getStartAge(),
        endAge: d.getEndAge(),
        startYear: d.getStartYear(),
        endYear: d.getEndYear(),
        ganZhi: gz,
        gan: g,
        zhi: z,
        ganWuxing: GAN_WUXING[g] || '土',
        zhiWuxing: ZHI_WUXING[z] || '土',
        shishen: getTenGod(dayGan, g),
      };
    });

  const nowYear = new Date().getFullYear();
  const currentAge = Math.max(1, nowYear - adjustedSolar.getYear() + 1);
  const currentDaYun =
    daYun.find((d) => currentAge >= d.startAge && currentAge <= d.endAge) || daYun[0] || null;

  const shenShaAll = Array.from(
    new Set([
      ...yearPillar.shenSha,
      ...monthPillar.shenSha,
      ...dayPillar.shenSha,
      ...hourPillar.shenSha,
    ])
  );

  const hourLabel =
    input.hour === null
      ? '時辰未知'
      : `${String(input.hour).padStart(2, '0')}:${String(input.minute).padStart(2, '0')}`;

  return {
    solarDateStr: `${baseSolar.getYear()}年${baseSolar.getMonth()}月${baseSolar.getDay()}日 ${hourLabel}`,
    lunarDateStr: toTraditional(`農曆 ${lunar.getYearInChinese()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`),
    trueSolarOffsetMin,
    zodiac: toTraditional(lunar.getYearShengXiao()),
    pillars: {
      hour: hourPillar,
      day: dayPillar,
      month: monthPillar,
      year: yearPillar,
    },
    dayMaster: dayGan,
    dayMasterWuxing: dmWx,
    dayMasterYinYang: GAN_YINYANG[dayGan],
    wuxingScores,
    strength,
    strengthScore: supportScore,
    favorableElements,
    unfavorableElements,
    dominantTenGod,
    shenShaAll,
    daYun,
    currentAge,
    currentDaYun,
  };
}
