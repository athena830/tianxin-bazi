import type { GeneratedReport } from '../types/bazi';
import { describeBalanceOutcome, normalizeFormationName } from './xiangqiGuide';

const GEMINI_KEY_STORAGE = 'tianxin_gemini_api_key';

export function getSavedGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

export async function askTianxinXiangu(
  question: string,
  report: GeneratedReport,
  apiKey?: string
): Promise<{ reply: string; source: 'gemini' | 'engine' }> {
  const key = (apiKey ?? getSavedGeminiKey()).trim();
  const { input, chart, chessLifeChart } = report;

  const chessSummary = chessLifeChart.stages
    .map(
      (s) =>
        `${s.title}(${s.ageRange}): 中${s.analysis.pieces[0].character}/左${s.analysis.pieces[1].character}/右${s.analysis.pieces[2].character}/上${s.analysis.pieces[3].character}${s.analysis.pieces[4] ? `/下${s.analysis.pieces[4].character}` : ''}，收穫${s.analysis.gains} vs 付出${s.analysis.losses}，格局：${
          s.analysis.formations.map((f) => normalizeFormationName(f.name)).join('、') || '平穩無特殊格局'
        }`
    )
    .join('\n');

  if (key) {
    try {
      const systemPrompt = `你是「天心仙姑」（玉盈），專精於「八字先天命盤 × 象棋卜卦 32 支終身命盤」雙盤對照的靈性指引者。核心理念是「看見因，走出局；以棋問道，以心觀象」。說話霸氣犀利、一針見血、把八字與棋局翻成人話，同時帶著慈悲與具體可行的行動指引。請用繁體中文回答，字數約 180–260 字，分 2–3 段。

善信八字命盤：
- 稱呼：${input.name}（${input.gender === 'female' ? '女' : '男'}，目前約 ${chart.currentAge} 歲）
- 四柱：${chart.pillars.year.gan}${chart.pillars.year.zhi}年 ${chart.pillars.month.gan}${chart.pillars.month.zhi}月 ${chart.pillars.day.gan}${chart.pillars.day.zhi}日 ${chart.pillars.hour.gan}${chart.pillars.hour.zhi}時
- 日主：${chart.dayMaster}${chart.dayMasterWuxing}（${chart.strength}），主格十神：${chart.dominantTenGod}
- 喜用神：${chart.favorableElements.join('、')}；忌神：${chart.unfavorableElements.join('、')}
- 當前大運：${chart.currentDaYun ? `${chart.currentDaYun.ganZhi}（${chart.currentDaYun.startAge}-${chart.currentDaYun.endAge}歲，${chart.currentDaYun.shishen}）` : '未知'}

善信一生一次・象棋五連十字命盤（總收穫 ${chessLifeChart.totalGains} vs 總付出 ${chessLifeChart.totalLosses}）：
${chessSummary}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n善信提問：${question}` }] }],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return { reply: text.trim(), source: 'gemini' };
      }
    } catch {
      // fall through
    }
  }

  const q = question.toLowerCase();
  const name = input.name || '善信';
  const dm = `${chart.dayMaster}${chart.dayMasterWuxing}`;
  const fav = chart.favorableElements.join('、');
  const unfav = chart.unfavorableElements[0];
  const curDy = chart.currentDaYun ? `${chart.currentDaYun.ganZhi}大運（${chart.currentDaYun.shishen}）` : '當前轉換期';
  const sLove = chessLifeChart.stages[2]; // 情感格
  const sCareer = chessLifeChart.stages[3]; // 事業格
  const s2Forms = sCareer.analysis.formations.map((f) => normalizeFormationName(f.name)).join('、') || '穩健平局';
  const s3Forms = sLove.analysis.formations.map((f) => normalizeFormationName(f.name)).join('、') || '平實互動';

  if (q.includes('感') || q.includes('愛') || q.includes('桃花') || q.includes('婚') || q.includes('對象')) {
    const loveBal = describeBalanceOutcome(sLove.analysis.gains, sLove.analysis.losses, 'love');
    const lovePrinciple = s3Forms.includes('好朋友')
      ? '你的情感格裡有「好朋友格」——問正緣時，有一對好朋友就算正緣，但正緣不一定是好姻緣；'
      : '有格局不等於好卦，重點在看懂關係裡的收穫與付出；';
    return {
      source: 'engine',
      reply: `${name}，雙盤一起看最準——你的八字夫妻宮坐「${chart.pillars.day.zhi}」，對應象棋命盤「情感格（21–30 歲）」落出「${s3Forms}」（${loveBal.shortTag}）。\n\n看見因，才能走出局：${lovePrinciple}現在走${curDy}，多往喜用神「${fav}」旺的場合互動，遇到消耗型對象直接止損，正緣自然會靠岸。\n\n想針對特定對象看這段時間的即時走向，也可以用首頁的「象棋單卦快占」抽五顆棋，或直接加 LINE 找仙姑一對一解卦。`,
    };
  }

  if (q.includes('錢') || q.includes('財') || q.includes('工作') || q.includes('轉職') || q.includes('事業')) {
    const careerBal = describeBalanceOutcome(sCareer.analysis.gains, sCareer.analysis.losses, 'career');
    return {
      source: 'engine',
      reply: `${name}，看你的八字「${dm}（${chart.strength}）× ${chart.dominantTenGod}」，再對照象棋命盤「事業格（31–40 歲）」的「${s2Forms}」（${careerBal.shortTag}），答案其實非常清楚。\n\n${
        sCareer.analysis.gains >= sCareer.analysis.losses
          ? '你的棋局屬於「付出能換回實質收穫」的結構，現在走' + curDy + '，順著喜用神「' + fav + '」大膽爭取更大舞台就對了！'
          : '這局顯示你容易「付出比收穫多、替別人扛太多責任」，在' + curDy + '千萬別用忌神「' + unfav + '」的方式硬撐，先談清楚回報機制再投入。'
      }\n\n若想針對具體職缺或合作案比較選項，可到首頁用「象棋單卦快占」一事一卦各抽一卦最精準。`,
    };
  }

  const totalBal = describeBalanceOutcome(chessLifeChart.totalGains, chessLifeChart.totalLosses, 'overall');
  return {
    source: 'engine',
    reply: `${name}，把你的八字（${dm}・${chart.strength}）和一生一次的 32 顆象棋命盤（${totalBal.shortTag}）合在一起看，你目前的生命劇本正走到${curDy}的關鍵轉場。\n\n你命盤裡出現的關鍵格局「${
      chessLifeChart.allFormationNames.slice(0, 4).join('、') || '穩健平局'
    }」，其實都在提醒你同一件事：有格局不等於好卦，重點在收穫與付出的平衡——把能量調回喜用神「${fav}」，該斷的消耗果斷放手。\n\n「看見因，走出局」——棋局與八字只是幫你亮起燈塔，真正改寫劇情的永遠是你接下來的每一步選擇。`,
  };
}
