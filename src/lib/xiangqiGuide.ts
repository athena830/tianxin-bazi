import type { ChessLifeChart, ChessLifeStage, ChessPiece, CrossAnalysis } from './chessEngine';
import type { LuckyDayType } from '../types/calendar';

export type XiangqiDomain = 'overall' | 'career' | 'wealth' | 'love' | 'body';

export interface PieceInterpretation {
  character: string;
  colorSide: '紅' | '黑';
  colorTag: string; // e.g. '紅仕（偏文）'
  archetype: string;
  overall: string;
  career: string;
  wealth: string; // Strictly 財運流通與守財方式, NEVER investment advice
  love: string; // 1-2 sentences with explicit red/black nuance
  calendarHint: string; // Used by Action Calendar lucky-day tips
  bodySymbol: string; // Traditional cultural symbol reference ONLY, never medical advice
}

/**
 * 單一來源：14 顆象棋（紅黑分述）天心仙姑結果型解盤語料庫
 * - 嚴格區分紅黑差異（例：紅仕偏文、黑士偏武）
 * - 財運只講財運流通與守財方式，絕不給投資建議
 * - 身體對應僅作傳統文化象徵參考，絕不作健康診斷或醫療建議
 */
export const XIANGQI_PIECE_GUIDE: Record<string, PieceInterpretation> = {
  帥: {
    character: '帥',
    colorSide: '紅',
    colorTag: '紅帥（溫潤掌局）',
    archetype: '坐鎮主位・以德服人',
    overall: '紅帥坐局代表骨子裡有主見與擔當，習慣扛起責任、照顧身邊人，做事講究體面與全局平衡。',
    career: '適合掌方向、帶團隊或主導核心決策，靠格局與信任感服人，而非硬碰硬壓人。',
    wealth: '正財與管理財為主，財運流通重在「名望帶財」，守財關鍵是別為了顧全場面而承擔過度人情開銷。',
    love: '紅帥在感情裡重承諾、有保護欲，喜歡把伴侶放進長遠藍圖裡照顧；但有時太顧面子，委屈容易往心裡吞。',
    calendarHint: '紅帥主掌全局，今天適合主動拍板、談定重要共識，穩住節奏就能帶動好運。',
    bodySymbol: '傳統象棋象徵對應頭面與心神（僅作文化象徵參考，提醒適度舒緩壓力、規律作息）。',
  },
  將: {
    character: '將',
    colorSide: '黑',
    colorTag: '黑將（果斷鎮場）',
    archetype: '定調拍板・抗壓扛局',
    overall: '黑將坐局代表抗壓性強、臨危不亂，面對複雜局面習慣自己扛到底，內心標準高且不輕易示弱。',
    career: '適合在壓力大的位置定調與收尾，危機處理能力強，但要學會授權，別把所有執行都攬在自己身上。',
    wealth: '財運來自掌控核心資源與專業權威，守財方式重在建立清楚的收支邊界，不替他人盲目兜底。',
    love: '黑將在感情裡外冷內熱、原則分明，一旦認定就極度專一護短；但習慣用強硬語氣掩飾在意，需要多練習溫柔表達。',
    calendarHint: '黑將主鎮場與定奪，今天適合果斷處理懸而未決的事，明確表態反而最省心。',
    bodySymbol: '傳統象棋象徵對應頭腦與筋骨節律（僅作文化象徵參考，提醒別長期緊繃硬扛）。',
  },
  仕: {
    character: '仕',
    colorSide: '紅',
    colorTag: '紅仕（偏文・圓融輔佐）',
    archetype: '文雅細膩・以和成事',
    overall: '紅仕偏文，氣質溫和細膩、善於溝通協調與察言觀色，常在關鍵場合用柔軟身段化解僵局。',
    career: '擅長企劃、顧問、溝通協調、教育或幕僚型角色，貴人多來自欣賞你細心與好口碑的長輩或合作方。',
    wealth: '仕主「財運流通」，靠人脈口碑、專業服務與細水長流的現金流累積；守財重點是定期留存，避免因心軟替人買單。',
    love: '紅仕偏文，在感情裡溫柔體貼、懂得照顧對方情緒，偏愛文雅有禮、能深度聊天互動的對象；留意別因太體諒對方而委屈自己。',
    calendarHint: '紅仕偏文主流通與人和，今天適合溫和溝通、拜訪貴人或把人脈互動轉成實質合作。',
    bodySymbol: '傳統象棋象徵對應肩頸與呼吸舒展（僅作文化象徵參考，提醒適時放鬆緊繃情緒）。',
  },
  士: {
    character: '士',
    colorSide: '黑',
    colorTag: '黑士（偏武・實戰護衛）',
    archetype: '務實把關・守線破局',
    overall: '黑士偏武，做事俐落務實、保護欲與防線都較強，比起空談更重視實際把關與解決眼前問題。',
    career: '擅長執行控管、法務合規、專案把關或一線實戰管理，靠可靠度與硬實力贏得信任。',
    wealth: '士主「財運流通」，黑士更偏向透過實務技能與高效率周轉生財；守財關鍵是帳目清楚、先留備用金再談擴張。',
    love: '黑士偏武，在感情裡重實際行動與安全感，表達愛的方式偏向默默替對方擋掉麻煩；對不真誠的曖昧防線很高。',
    calendarHint: '黑士偏武主把關與流通，今天適合落實合約細節、整理財務流向或把計畫具體推進一步。',
    bodySymbol: '傳統象棋象徵對應腰背支撐力（僅作文化象徵參考，提醒日常留意姿勢與適度伸展）。',
  },
  相: {
    character: '相',
    colorSide: '紅',
    colorTag: '紅相（重家業・穩健守成）',
    archetype: '厚實福氣・重視名望',
    overall: '紅相象徵穩重、重情義與家業根基，行事不愛冒進，重視長期信譽與安穩踏實的生活質感。',
    career: '適合深耕成熟領域、品牌經營、空間美學或長期累積口碑的專業，屬於越做越穩、後勁越強的路線。',
    wealth: '相主「不動產與實體資產」，財運偏向穩紮穩打累積有形基礎與儲蓄，守財能力佳，適合把多餘現金轉為長期穩固的儲備。',
    love: '紅相在感情裡重視「家的感覺」與長久承諾，喜歡步調溫和、能一起過踏實日子的對象；慢熱但一旦信任就很長情。',
    calendarHint: '紅相主根基與安穩，今天適合規劃長期目標、整理居家環境或與信任的親友深度交流。',
    bodySymbol: '傳統象棋象徵對應脾胃與日常節律（僅作文化象徵參考，提醒飲食規律、別把煩惱吞進心裡）。',
  },
  象: {
    character: '象',
    colorSide: '黑',
    colorTag: '黑象（重根基・防線厚實）',
    archetype: '沉潛蓄力・內斂守土',
    overall: '黑象外在沉靜有原則，內在感受力強且重安全感，面對變動會先觀察確認退路，不輕易交出信任。',
    career: '適合專業深耕、資產管理、技術顧問或需要高穩定度的位置，不靠浮誇曝光，而是靠紮實底氣站穩腳步。',
    wealth: '象主「不動產與實體積累」，偏重守財與資產保值，不適合頻繁追逐短線波動，穩健留存最能聚財。',
    love: '黑象在感情裡重視忠誠與情緒安定，不愛高張力拉扯；一旦受過傷會把門關得很緊，需要時間與實際行動慢慢融化。',
    calendarHint: '黑象主守成與根基，今天適合守住既有成果、檢查重要細節，不急著倉促做高風險變動。',
    bodySymbol: '傳統象棋象徵對應下盤循環與情緒沉澱（僅作文化象徵參考，提醒適度活動讓情緒流動）。',
  },
  俥: {
    character: '俥',
    colorSide: '紅',
    colorTag: '紅俥（明快直進・敢衝開局）',
    archetype: '直球推進・高效率開拓',
    overall: '紅俥代表行動力極強、說話做事爽快明朗，看準方向就敢直接推進，最能把停滯的局面打開。',
    career: '適合業務開發、專案衝刺、創業拓荒或需要快速見效的舞台，行動速度就是你最大的競爭優勢。',
    wealth: '俥主「敢衝開源」，財運跟著你的行動力與業績推進走，能很快把機會變現；守財提醒是賺得快也要設好自動存錢防線，避免衝動大額花費。',
    love: '紅俥在感情裡熱情直接、喜歡就想主動靠近，互動爽快不愛拐彎抹角；提醒把節奏放慢半拍，留時間看清對方的長期誠意。',
    calendarHint: '紅俥主敢衝與開局，今天行動力加乘，適合主動提案、約見重要對象或直接把拖延的事推進完成。',
    bodySymbol: '傳統象棋象徵對應行動節奏與循環活力（僅作文化象徵參考，提醒衝刺之餘留出恢復時間）。',
  },
  車: {
    character: '車',
    colorSide: '黑',
    colorTag: '黑車（強攻破局・果決硬派）',
    archetype: '破冰開路・執行鐵腕',
    overall: '黑車象徵強大執行力與破局決心，遇到阻礙習慣正面突破，意志堅定，但也容易因太求快而忽略旁人步調。',
    career: '適合攻堅型任務、轉型改革、高競爭商業戰場或獨立接案主導，越是硬仗越能展現你的價值。',
    wealth: '車主「敢衝進財」，靠主動開闢新財源與實力變現；守財關鍵是先留好安全退路，重大金錢決策前冷靜一天再拍板。',
    love: '黑車在感情裡愛恨分明、保護欲強，對認定的人非常講義氣；但生氣時語氣容易過硬，多一句溫柔緩衝能少掉許多誤會。',
    calendarHint: '黑車主破局與果決，今天適合處理棘手任務、談判條件或果斷切斷消耗你的無效行程。',
    bodySymbol: '傳統象棋象徵對應筋骨與行動力（僅作文化象徵參考，提醒別因急躁而忽略休息與安全）。',
  },
  傌: {
    character: '傌',
    colorSide: '紅',
    colorTag: '紅傌（靈活奔走・人脈活絡）',
    archetype: '跨界串聯・創意轉彎',
    overall: '紅傌象徵思緒靈活、親和力強、擅長跨界連結資源，在變動環境中總能找到巧妙的新路徑。',
    career: '適合行銷公關、業務串聯、異業合作、自媒體或需要靈活走動的領域，貴人常在跨圈互動中出現。',
    wealth: '傌主「奔波與靈活生財」，財運來自多元管道、走動交流與新資訊變現；守財重點是聚焦主力收入，別同時分散太多戰線。',
    love: '紅傌在感情裡重視新鮮感、聊得來與相處自由度，容易在外出、聚會或跨圈社交中擦出火花；提醒留意心定與長期承諾。',
    calendarHint: '紅傌主靈活走動與人脈，今天別悶在原地，多出門交流、赴約或拓展新圈子最容易遇見好機會。',
    bodySymbol: '傳統象棋象徵對應神經節律與四肢活動（僅作文化象徵參考，提醒思緒過忙時適度靜心）。',
  },
  馬: {
    character: '馬',
    colorSide: '黑',
    colorTag: '黑馬（奔波開拓・異地轉折）',
    archetype: '務實奔馳・變中求進',
    overall: '黑馬象徵靠雙腳與實力跑出格局，適應力強、不怕變動，常在出差、換環境或跨領域嘗試中迎來轉機。',
    career: '適合外派、跨區業務、物流營運、技術支援或需要多方協調奔走的職務，動起來比守在原地更容易出成績。',
    wealth: '馬主「奔波財」，越主動走動、跨界合作財路越寬；守財提醒是忙碌時容易忽略零散花費，定期盤點現金流最能守住成果。',
    love: '黑馬在感情裡偏慢熱務實、不太會講浮誇情話，容易出現異地緣分或在奔波忙碌中彼此扶持的伴侶；別因太忙而少了陪伴。',
    calendarHint: '黑馬主奔走開拓，今天適合跑外勤、安排見面拜訪或換個場域思考，轉念就會看到新出路。',
    bodySymbol: '傳統象棋象徵對應體力續航與足部奔走（僅作文化象徵參考，提醒忙碌奔波後留意睡眠修復）。',
  },
  炮: {
    character: '炮',
    colorSide: '紅',
    colorTag: '紅炮（明招策劃・才華曝光）',
    archetype: '借力放大・靈感吸睛',
    overall: '紅炮象徵聰明機敏、點子多且懂得借勢放大影響力，不愛死做苦工，擅長用巧勁與創意打開局面。',
    career: '適合內容創作、品牌企劃、策略顧問、社群曝光或需要靈感與表達力的舞台，懂得借平台之力就能事半功倍。',
    wealth: '炮主「靠頭腦生財」，財運來自創意、企劃力、資訊差與個人品牌影響力；守財重點是把靈感落成穩定流程，避免一時興起過度消費。',
    love: '紅炮在感情裡有魅力、重感覺與心動火花，容易吸引目光也容易一見傾心；提醒在熱度退去後多觀察日常相處是否踏實。',
    calendarHint: '紅炮主靈感與曝光，今天適合公開分享作品、提案簡報或主動釋出魅力訊號，容易被看見。',
    bodySymbol: '傳統象棋象徵對應眼目與心火能量（僅作文化象徵參考，提醒少熬夜滑手機、讓思緒降溫）。',
  },
  包: {
    character: '包',
    colorSide: '黑',
    colorTag: '黑包（暗謀策略・直覺敏銳）',
    archetype: '深思佈局・出奇制勝',
    overall: '黑包象徵觀察力極深、直覺敏銳、習慣先看清局勢再出手，懂得在幕後運籌帷幄，不輕易亮出底牌。',
    career: '適合幕後策略、數據分析、顧問規劃、研發設計或需要深度思考與談判技巧的位置，後發制人勝率高。',
    wealth: '包主「靠頭腦與策略生財」，靠專業洞察與精準判斷換取高價值回報；守財關鍵是不急躁、不聽信來路不明的捷徑話術。',
    love: '黑包在感情裡心思細密、直覺超準，對方的微小敷衍都逃不過你的眼睛；但容易想太多把疑問藏心裡，坦白確認比猜心更安心。',
    calendarHint: '黑包主策略與洞察，今天適合靜心盤點計畫、談判前先摸清底牌，用巧勁比硬衝更有效。',
    bodySymbol: '傳統象棋象徵對應思慮與情緒消化（僅作文化象徵參考，提醒別在深夜反覆鑽牛角尖）。',
  },
  兵: {
    character: '兵',
    colorSide: '紅',
    colorTag: '紅兵（穩健積累・踏實收成）',
    archetype: '步步為營・越走越穩',
    overall: '紅兵象徵踏實勤懇、重信用與細節累積，前期低調耕耘、不急於炫耀，但只要過了關鍵門檻就會越走越順。',
    career: '適合需要耐心打磨的專業技術、長期客戶經營或穩健晉升路線，你的可靠口碑是最難被取代的護城河。',
    wealth: '兵主「現金庫」，財運特色是積少成多、細水長流，存錢紀律好就能慢慢築起厚實現金底氣；守財重點是別因過度保守錯過該升級自己的機會。',
    love: '紅兵在感情裡真誠專一、不玩花招，喜歡日久生情、在生活小事裡互相照顧的細水長流；值得把溫柔留給同樣踏實回應的人。',
    calendarHint: '紅兵主現金庫與踏實積累，今天適合收款入帳、整理儲蓄目標或一步步把關鍵小事做到滿分。',
    bodySymbol: '傳統象棋象徵對應日常體力與末梢循環（僅作文化象徵參考，提醒規律作息、積累元氣）。',
  },
  卒: {
    character: '卒',
    colorSide: '黑',
    colorTag: '黑卒（堅韌守財・後發制人）',
    archetype: '咬牙堅持・滴水穿石',
    overall: '黑卒象徵極強韌性與耐力，習慣默默把基本功練到極致，看似不搶眼，卻常在長跑賽道裡成為笑到最後的人。',
    career: '適合深耕專精領域、長期專案交付、品質控管或需要高度專注與毅力的工作，越到後期實力越凸顯。',
    wealth: '卒主「現金庫與守財底氣」，天生懂得精打細算、守住現金流，不愛虛華浪費；提醒在穩健儲蓄之餘，也允許自己適度享受努力換來的生活質感。',
    love: '黑卒在感情裡慢熟深情、一旦動心就會默默扛下很多事，但常把委屈藏心裡不說；遇到願意主動關心你累不累的人，就是好訊號。',
    calendarHint: '黑卒主守財與韌性，今天適合把資源收攏在手、踏實推進手邊工作，穩扎穩打最有收穫。',
    bodySymbol: '傳統象棋象徵對應元氣儲備與日常節奏（僅作文化象徵參考，提醒別過度操勞透支）。',
  },
};

export function getPieceGuide(piece: ChessPiece): PieceInterpretation {
  return XIANGQI_PIECE_GUIDE[piece.character] || XIANGQI_PIECE_GUIDE['兵'];
}

/**
 * 結果型收穫／付出解說（絕不揭露任何數字分數或吃棋計分算法）
 * 核心原則：「有格局不等於好卦，要看收穫與付出」
 */
export function describeBalanceOutcome(
  gains: number,
  losses: number,
  domain: 'overall' | 'career' | 'wealth' | 'love' = 'overall'
): { shortTag: string; narrative: string } {
  if (gains > losses) {
    const map = {
      overall:
        '整體呈現「收穫高於付出」的順風態勢——你的努力較容易換成看得見的回饋與助力，只要穩住方向、不先自我設限，就能安穩接住這份成果。',
      career:
        '事業與行動面呈現「收穫高於付出」的順風局——付出心血容易轉化為實質成績、口碑或資源回流，適合主動爭取舞台與主導權。',
      wealth:
        '財運面呈現「收穫高於付出」的正向流動——努力較容易轉成實質進帳與留存，重點是順勢把進來的現金流好好守住。',
      love:
        '桃花格呈現「收穫高於付出」的良性互動——代表你在感情裡不必靠委屈討好，只要保持真實自在，就容易吸引願意雙向奔赴、真心回應你的人。',
    };
    return { shortTag: '收穫大於付出（順風收成）', narrative: map[domain] };
  }
  if (gains < losses) {
    const map = {
      overall:
        '要特別留意「付出高於收穫」的提醒——有格局不等於自然順遂，你容易扛得比別人多、替別人想得太周全，卻讓自己默默透支；先收好界線，回饋才會回到你身上。',
      career:
        '事業面出現「付出高於收穫」的提醒——有格局不等於輕鬆得分，你容易承擔過多責任卻把功勞讓給旁人；先談清楚分工與回報，再投入全力才不白忙。',
      wealth:
        '財運面出現「付出高於收穫」的提醒——進帳往往伴隨人情開銷或隱性耗損，先守住現金流與退路，別讓辛苦賺來的資源悄悄漏掉。',
      love:
        '桃花格呈現「付出高於收穫」的提醒——有格局不等於自然輕鬆，你在愛裡往往比對方更快全心投入、替對方找藉口；留三成心力愛自己，讓對方也有機會為你付出，關係才會平衡。',
    };
    return { shortTag: '付出大於收穫（提醒留力）', narrative: map[domain] };
  }
  const map = {
    overall:
      '整體落在「收穫與付出相當」的平衡線上——一分耕耘換一分踏實收成，沒有白吃的午餐，但也絕不會白費你的每一步累積。',
    career:
      '事業面落在「收穫與付出相當」的務實局——投入多少專業就換回多少地位，穩步累積比追求一步登天更可靠。',
    wealth:
      '財運面落在「收穫與付出相當」的平衡節奏——正財穩健、收支平衡，把每一筆進帳有紀律地留存，就能慢慢累積底氣。',
    love:
      '桃花格落在「收穫與付出相當」的對等節奏——這段感情重在彼此尊重、互相回應，你給出多少真誠，也能看清對方回報多少誠意。',
  };
  return { shortTag: '收穫與付出相當（務實平衡）', narrative: map[domain] };
}

export interface FormationThreeLayerGuide {
  title: string;
  whatItLooksLike: string;
  icebergWhy: string;
  actions: string[];
}

/**
 * 統一格局顯示名稱（相容舊版已存檔命盤，全站不顯示舊名）
 */
export function normalizeFormationName(name: string): string {
  return name.replace(/\u5206\u96e2\u683c/g, '價值觀磨合格');
}

/**
 * 每一處格局標籤必備的三層解說（依章節 domain 差異化，絕不整段複製貼上）：
 * 1) 在你身上長什麼樣（生活情境）
 * 2) 冰山下為什麼會這樣（深層卡點、怕什麼、能量漏在哪）
 * 3) 你可以做什麼（1–3 件具體做得到的小事）
 * 嚴格遵守措辭軟化：價值觀磨合格、通吃＝留退路、無離婚/小人/靈體/醫療/投資建議/分數/位置編號。
 */
export function getFormationThreeLayers(
  formationName: string,
  domain: 'overall' | 'career' | 'wealth' | 'love' = 'overall'
): FormationThreeLayerGuide {
  if (formationName.includes('十字天助')) {
    const byDomain = {
      overall: {
        what: '十字天助格在你身上長這樣：每次看似走到卡關邊緣，關鍵時刻總會有人拉你一把、或突然冒出意想不到的轉機，讓事情柳暗花明。',
        why: '冰山下其實藏著「不敢輕易麻煩別人、總想靠自己硬撐到最後一刻」的習慣，常常等到快撐不住才讓外在助力進得來。',
        actions: ['遇到卡點時先開口問一位信任的前輩或朋友，別悶頭硬撐。', '把最近幫過你的人記下來，偶爾主動傳訊致謝，讓善緣持續流動。'],
      },
      career: {
        what: '十字天助格在事業上長這樣：專案看似卡死或資源不足時，往往在最後關頭有主管點頭、跨部門支援或貴人遞台階。',
        why: '冰山下是「怕開口求助會顯得自己不夠專業」的面子壓力，反而讓本來能提早到位的外援晚了好幾拍。',
        actions: ['卡關超過兩天就主動約 15 分鐘對齊需求，開口求助反而加速成局。', '把你的階段性成果公開讓團隊看見，貴人才能準確接手幫忙。'],
      },
      wealth: {
        what: '十字天助格在財運流通上長這樣：每當現金流吃緊或以為案子要飛了，總有新合作、尾款入帳或親友引薦適時補位。',
        why: '冰山下容易因為「總覺得最後會有人或運氣托底」而忽略平常的現金儲備紀律。',
        actions: ['趁順風進帳時先提撥一筆固定備用金，把好運變成真正的安全墊。', '有好資源或合作機會時，主動與拉過你一把的人互惠分享。'],
      },
      love: {
        what: '十字天助格在感情裡長這樣：當你快對關係失去信心時，常會透過朋友牽線、聚會或日常小契機出現願意拉你一把的溫暖對象。',
        why: '冰山下常帶著「怕自己主動會太卑微、乾脆把門關緊」的防禦心，差點把送到眼前的緣分擋在門外。',
        actions: ['別拒絕信任朋友的好意介紹，先當成多認識一位新朋友輕鬆見面。', '遇到讓你卡住的情緒時，找懂你的好友聊聊，別一個人在深夜鑽牛角尖。'],
      },
    }[domain];
    return { title: '十字天助格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('好人緣')) {
    const byDomain = {
      overall: {
        what: '好人緣格在你身上長這樣：你自帶親和力與信任感，走到哪都容易跟人聊開，大家也願意幫你一把、替你說話。',
        why: '冰山下藏著「怕拒絕別人會破壞關係、不好意思說不」的討好慣性，導致你的時間和人情常常花在不該花的地方。',
        actions: ['把人情與時間優先留給真正挺你的核心圈，別對所有邀約來者不拒。', '練習溫和拒絕一個讓你勉為其難的請託，觀察世界其實不會崩塌。'],
      },
      career: {
        what: '好人緣格在事業上長這樣：你的門路多半不是硬敲開的，而是同事、客戶或舊識因為喜歡跟你合作而主動幫你引薦。',
        why: '冰山下容易把「被大家喜歡」當成安全感來源，結果免費幫太多人救火，反而壓縮了自己的核心產出。',
        actions: ['每季整理 5 位最能互相成就的職場夥伴，主動約喝咖啡維繫。', '答應額外幫忙前先確認自己的主責工作進度，把人情用在對的地方。'],
      },
      wealth: {
        what: '好人緣格在財運流通上長這樣：財路往往跟著口碑與人脈走，老客戶轉介紹或朋友牽線最容易帶來穩定的收入流通。',
        why: '冰山下常因「怕談錢傷感情」而不好意思報出合理價格，或替人情買太多單，讓財運漏在面子上。',
        actions: ['合作前先把報價、分潤與付款節奏白紙黑字講清楚，越清楚越不傷感情。', '減少純粹為了捧場而花出去的人情消費，把資源留回自己口袋。'],
      },
      love: {
        what: '好人緣格在感情裡長這樣：你在人群裡很討喜、異性或同性緣都不錯，容易讓人覺得跟你相處起來很輕鬆自在。',
        why: '冰山下常因為「習慣對每個人都友善體貼」，讓不適合的人誤會你也有意思，反而耗掉你認識正緣的精力。',
        actions: ['對沒有發展意願的曖昧對象保持禮貌距離，別因為心軟繼續深夜聊天。', '把多出來的社交能量，留給真正讓你感到安心、願意認真了解你的人。'],
      },
    }[domain];
    return { title: '好人緣格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('消耗')) {
    const byDomain = {
      overall: {
        what: '消耗格在你身上長這樣：明明每天都忙得要命，卻常覺得力氣一直在漏氣——不是自己反覆內耗，就是身邊的人不斷吸走你的情緒與精力。',
        why: '冰山下藏著「總覺得自己做得還不夠好、必須一直承擔才配得上被認可」的緊繃信念，讓你在還沒回血前就先透支。',
        actions: ['學會停損：這週先砍掉一件「做了只會讓你更累、卻沒實質意義」的事。', '每天留 30 分鐘完全不回訊息的獨處時間，把往外散掉的力氣收回來。'],
      },
      career: {
        what: '消耗格在事業上長這樣：工作量與責任越扛越多，但很多心力都耗在無效溝通、反覆重工或替別人收拾殘局上。',
        why: '冰山下怕被說「不配合、不負責任」，於是把原本不屬於自己的責任默默接下來，久了對工作只剩疲憊。',
        actions: ['盤點本週最耗神的三件事，把不屬於你核心價值的部分溫和退回或設下截止線。', '重要專案先對齊目標與驗收標準再動工，別讓無止盡修改耗乾自己。'],
      },
      wealth: {
        what: '消耗格在財運流通上長這樣：錢不是沒進來，而是總在各種零碎開銷、情緒買單、或替家人朋友救急中默默漏掉。',
        why: '冰山下常把「花錢買安心／買人情」當成舒壓或維繫關係的方式，卻在月底看著帳單更焦慮。',
        actions: ['每筆收入一入帳就先轉出固定比例進獨立儲蓄帳戶，先守財再消費。', '大額花費前強制等 48 小時，確認是「真的需要」而不是「情緒累了想買」。'],
      },
      love: {
        what: '消耗格在感情裡長這樣：明明很在乎對方，相處下來卻越來越累——一直在猜他怎麼想、一直配合他的節奏，自己的情緒卻沒人接住。',
        why: '冰山下怕「如果我不這麼體貼配合，對方就會離開」，結果越退讓越委屈，能量全漏在單方面維繫上。',
        actions: ['學會停損：對長期忽冷忽熱、只索取不回應的互動設下明確觀察期，到期就收回心力。', '把原本拿來猜心的時間改去見好友或運動，先把自己的能量補滿。'],
      },
    }[domain];
    return { title: '消耗格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('破壞')) {
    const byDomain = {
      overall: {
        what: '破壞格在你身上長這樣：本來好好的計畫或關係，常因為一時情緒擦槍走火、外在突發干擾或累積太久的小摩擦，突然出現裂痕。',
        why: '冰山下是「平常習慣隱忍不說，忍到受不了時就用最硬的語氣一次攤牌」，連原本想守護的關係都被一起震碎。',
        actions: ['覺察到自己語氣開始變硬時，先暫停對話 10 分鐘降溫，別在氣頭上做決定。', '挑選一段最近被摩擦耗損的重要關係，主動用平靜語氣把誤會講開修復。'],
      },
      career: {
        what: '破壞格在事業上長這樣：合作原本順暢，卻容易因權責不清、突發變動或溝通口氣太衝而擦出火花，甚至影響原本累積的口碑。',
        why: '冰山下是「急著把事做到完美、容不下低效率」，無意間把對事的要求變成了對人的指責。',
        actions: ['合作與分工一律留下文字紀錄，減少事後各說各話的摩擦點。', '給回饋前先肯定對方做得好的地方，再談修正方向，先修復信任再推進。'],
      },
      wealth: {
        what: '破壞格在財運流通上長這樣：原本穩健的財務節奏，容易被突發計畫外支出、人際糾紛或一時衝動決策打亂。',
        why: '冰山下容易在壓力大或想快速翻盤時失去耐心，忽略原本最穩的守財防線。',
        actions: ['重大金錢往來絕不憑口頭信任，務必確認書面條件並保留足夠預備金。', '遇到計畫外破財先止損不硬拗，穩住本業現金流就能很快補回來。'],
      },
      love: {
        what: '破壞格在感情裡長這樣：本來相處很甜蜜的關係，容易因為小誤會沒講開、舊帳重提或外在流言干擾，把彼此的信任一點點磨損。',
        why: '冰山下藏著「怕先低頭就會輸、怕受傷乾脆先說狠話推開對方」的保護機制，其實心裡比誰都捨不得。',
        actions: ['吵架絕不提分手或翻舊帳，先修復當下被消耗的安全感，再談怎麼調整。', '把「你每次都…」換成「我剛剛其實有點難過」，讓對方聽見你的在意而非指責。'],
      },
    }[domain];
    return { title: '破壞格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('價值觀磨合') || formationName.includes('\u5206\u96e2')) {
    const byDomain = {
      overall: {
        what: '【價值觀需要磨合】在你身上長這樣：你跟身邊重要的人明明都想把事情做好，但做事節奏與看事情的角度常各走一端，越解釋越覺得對方不懂你。',
        why: '冰山下藏著「覺得如果對方真的懂我，應該不用我說就知道」的期待，一旦沒被讀懂就轉成冷處理拉開距離。',
        actions: ['把心裡的期待用具體一句話說出來，別讓對方猜謎。', '尊重彼此生活節奏的不同，先找兩個人都同意的最小共識開始。'],
      },
      career: {
        what: '【理念需要磨合】在事業上長這樣：你與主管、團隊或合夥人各自有想法，初期合作順利，後期容易因目標與分工落差而各自為政。',
        why: '冰山下習慣「覺得講不通乾脆自己悶頭做完」，結果合作越走越遠。',
        actions: ['合作初期就把權責邊界與目標寫成共識清單，每兩週簡短對齊一次。', '若核心方向已明顯不同，提早理性溝通調整角色，好聚好散不內耗。'],
      },
      wealth: {
        what: '【金錢觀需要磨合】在財運流通上長這樣：與家人或合作夥伴在花錢、儲蓄與風險承受度上容易看法不同，若混在一起管帳就容易起爭執。',
        why: '冰山下常把「金錢自主權」跟「安全感」綁在一起，對方一干涉就覺得被控制。',
        actions: ['共同開支與個人財務分開記帳、各自透明，既守住安全感也減少摩擦。', '重大財務安排先約定冷靜討論時間，不在情緒緊繃時談錢。'],
      },
      love: {
        what: '【價值觀需要磨合】在感情裡長這樣：兩個人心裡其實都在乎彼此，但表達愛的方式與生活習慣不同，容易一個想靠近、一個想先靜一靜。',
        why: '冰山下怕一溝通就會吵架，所以寧可冷戰或各過各的，反而讓小落差變成大距離。',
        actions: ['約定「不冷戰隔夜」：氣頭上可以先暫停 1 小時，但睡前一定要好好說完一句話。', '練習用「我需要…」取代指責，讓彼此在磨合中學會用對方聽得懂的方式去愛。'],
      },
    }[domain];
    return { title: '價值觀磨合格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('好朋友')) {
    const byDomain = {
      overall: {
        what: '好朋友格在你身上長這樣：你在人際與合作中容易遇到「氣場互補、願意並肩扛事」的知己型夥伴，彼此不是競爭，而是互相補位。',
        why: '冰山下有時因為「太熟了不好意思把界線講明」，反而把原本互助的關係拖進模糊的委屈裡。',
        actions: ['越熟的合作越要把分工與回饋講清楚，界線清楚友誼才長久。', '主動珍惜並回應那位一直挺你的核心夥伴。'],
      },
      career: {
        what: '好朋友格在事業上長這樣：適合找理念一致的隊友或合作方聯手成局，兩邊各展所長比你一個人單打獨鬥快得多。',
        why: '冰山下容易因為顧念交情，在分工不均時不好意思開口調整。',
        actions: ['找一位專業互補的夥伴試跑一個小專案，確認默契再放大合作。', '合作前先定好各自負責項目與驗收標準，讓互助長久穩健。'],
      },
      wealth: {
        what: '好朋友格在財運流通上長這樣：財運多半透過互利合作、資源交換與雙贏模式打開，大家一起把餅做大比單幹更順。',
        why: '冰山下怕談分潤顯得斤斤計較，反而留下日後帳目模糊的隱憂。',
        actions: ['合作專案一律把收支與拆帳比例寫在前面，親兄弟明算帳才能長久共贏。'],
      },
      love: {
        what: '好朋友格在感情裡長這樣：雙方自帶相吸互補的正緣磁場，相處起來像知己一樣聊得來、能互相照應，自然又舒服。',
        why: '冰山下要記住一句話：問正緣時，有一對好朋友就算正緣，但「正緣不一定是好姻緣」——如果只靠緣分不經營，依然可能因為過度依賴或缺乏界線而失衡。',
        actions: ['對這位聊得來的對象多給一點真誠回應，別因為像朋友就忘了表達欣賞。', '確認彼此在生活目標與付出上是否對等，讓好緣分真正長成好姻緣。'],
      },
    }[domain];
    return { title: '好朋友格', whatItLooksLike: byDomain.what, icebergWhy: byDomain.why, actions: byDomain.actions };
  }

  if (formationName.includes('雨傘格（紅傘）')) {
    return {
      title: '雨傘格（紅傘庇佑）',
      whatItLooksLike:
        domain === 'love'
          ? '紅傘格在感情裡長這樣：感情路上自帶善緣庇佑，關鍵時刻容易遇到真心疼惜你、願意替你擋風遮雨的對象或長輩牽線。'
          : '紅傘格在你身上長這樣：行事自帶貴人護持與善緣，常在關鍵時刻有人遞台階、資源剛好補位，讓你走得比想像中順遂。',
      icebergWhy: '冰山下容易在順風時把好運當成理所當然，或因心軟答應太多超出負荷的人情請託，悄悄稀釋了自己的福分。',
      actions: [
        '趁順風助力在線時，把心裡擱置已久的重要計畫勇敢往前推一步。',
        '記得回饋曾幫過你的人，持續累積善緣讓這把保護傘越撐越穩。',
      ],
    };
  }

  if (formationName.includes('雨傘格（黑傘）')) {
    return {
      title: '雨傘格（黑傘庇佑）',
      whatItLooksLike:
        domain === 'love'
          ? '黑傘格在感情裡長這樣：其實暗中一直有護著你的福分，讓你避開不少爛局；但你心裡總帶著一絲擔憂，幸福來了還怕會突然消失。'
          : '黑傘格在你身上長這樣：其實暗中一直有把傘替你擋掉不少風雨，很多險關最後都能驚險過關，只是你內心常覺得還沒安全。',
      icebergWhy: '冰山下藏著「不配得感與過度悲觀預演」，事情越順利越忍不住想「是不是等一下會出事」，自己先把自己嚇縮了。',
      actions: [
        '當好機會或善意上門時，先穩穩接住、別急著推辭或自我懷疑。',
        '每天睡前記下一件今天順利發生的小事，練習相信自己值得擁有好運。',
      ],
    };
  }

  if (formationName.includes('事業格')) {
    return {
      title: '事業格',
      whatItLooksLike: '事業格在你身上長這樣：衝鋒執行、靈活應變與策略佈局三股動能同時到位，貴人多半來自看重你實力的主管、客戶或合作平台。',
      icebergWhy: '冰山下容易因為「覺得自己什麼都能做」而同時開太多戰線，結果每一條都做到七分就累到分散火力。',
      actions: [
        '接下來半年只鎖定一個最核心的主戰場深耕，把代表作做出來。',
        '把重複性事務交給工具或夥伴，你的力氣要留在最能放大價值的決策上。',
      ],
    };
  }

  if (formationName.includes('富貴格')) {
    return {
      title: '富貴格',
      whatItLooksLike: '富貴格在你身上長這樣：命帶體面資源、長輩扶持或成熟平台，成局方式偏向「順勢借力、穩健累積」，不必事事從零硬拚。',
      icebergWhy: '冰山下有時會因為環境相對安穩而習慣依賴現有靠山，反而削弱了自己獨立拍板與開疆闢土的底氣。',
      actions: [
        '善用現有平台與貴人資源，開始累積「掛在你自己名字底下」的口碑與資產。',
        '每個月主動獨立主導一件有挑戰的小任務，把外在資源轉成自己的硬實力。',
      ],
    };
  }

  if (formationName.includes('勝利格（內在）')) {
    return {
      title: '勝利格（內在）',
      whatItLooksLike: '內在勝利格在你身上長這樣：成局的鑰匙牢牢握在你自己手上，靠的是你日積月累的專業與果斷執行，只要出手勝率就高。',
      icebergWhy: '冰山下最怕在臨門一腳時突然懷疑自己、聽信旁人潑冷水，把本來會贏的局讓了出去。',
      actions: [
        '方向確認後給自己設定明確啟動日，不再無止盡觀望。',
        '做決定時以你自己的專業判斷為主，少被外圍雜音動搖。',
      ],
    };
  }

  if (formationName.includes('勝利格（外在）')) {
    return {
      title: '勝利格（外在）',
      whatItLooksLike: '外在勝利格在你身上長這樣：大環境趨勢與身邊貴人正在替你順風推一把，站上舞台或接住合作邀約比悶頭苦幹有效十倍。',
      icebergWhy: '冰山下容易因為不好意思借力或想一個人悶頭做完，白白錯過外在給你的順風車。',
      actions: [
        '主動接住最近出現的合作或曝光邀請，順勢而為就能事半功倍。',
        '把你的想法多分享給同領域前輩，順風時借力最省力。',
      ],
    };
  }

  if (formationName.includes('正桃花')) {
    return {
      title: '正桃花格',
      whatItLooksLike:
        domain === 'career'
          ? '正桃花在事業上長這樣：容易遇到真心欣賞你、講誠意且願意長期合作的優質客戶或伯樂。'
          : '正桃花格在感情裡長這樣：身邊容易出現真誠、說話算話、願意認真談未來的對象，相處起來安穩不消耗。',
      icebergWhy: '冰山下有時因過去受過傷而故意端著冷漠反覆測試對方，差點把真心想靠近你的人推遠。',
      actions: [
        '對誠懇待你、言行一致的人多給一點正向回饋，讓對方知道你有感受到他的用心。',
        '多安排輕鬆的面對面相處，別只隔著手機文字觀察一個人。',
      ],
    };
  }

  if (formationName.includes('偏桃花')) {
    return {
      title: '偏桃花提醒',
      whatItLooksLike:
        domain === 'career'
          ? '偏桃花在事業財運上長這樣：容易遇到表面條件誘人、其實口頭畫大餅或變數極高的短線邀約。'
          : '偏桃花在感情裡長這樣：容易出現吸引力強卻界線模糊、忽冷忽熱、甚至已有伴侶的試探互動。',
      icebergWhy: '冰山下是在孤單或想被肯定時容易一時心軟，明明知道對方給不了承諾卻捨不得果斷抽身。',
      actions: [
        '嚴守界線：不介入他人關係、不替對方的含糊找藉口。',
        '設下三個月觀察線，看對方實際行動而非甜言蜜語，沒誠意就立刻止損。',
      ],
    };
  }

  if (formationName.includes('鬱卒') || formationName.includes('眾星拱月')) {
    return {
      title: '眾星拱月／內在鬱悶格',
      whatItLooksLike:
        domain === 'love'
          ? '眾星拱月／內在鬱悶格在感情裡長這樣：外人看你條件不錯、身邊不缺互動，但你關起門來常覺得「怎麼沒人真正懂我心裡在想什麼」。'
          : '眾星拱月／內在鬱悶格在你身上長這樣：外圍其實有不少人脈或資源環繞，但你內心總悶著一股說不出口的壓力與孤單感。',
      icebergWhy: '冰山下習慣把體面留給外面、把委屈跟擔心全鎖在自己心裡，不讓人看見真實脆弱，別人自然也不知從何接住你。',
      actions: [
        '找一位信任的人，練習把一件最近壓在心裡的小煩惱老實說出口。',
        '把身邊願意幫你的資源用起來，不必什麼都一個人默默扛完。',
      ],
    };
  }

  if (formationName.includes('三人同心')) {
    return {
      title: '三人同心格',
      whatItLooksLike: '三人同心格在你身上長這樣：團隊與貴人凝聚力強，找理念相合的小圈子一起推進，成果遠勝單打獨鬥。',
      icebergWhy: '冰山下有時太習慣靠自己硬拚，忽略了身邊其實早有能與你同頻共振的盟友。',
      actions: [
        '把重要目標分享給兩三位信得過的夥伴，集思廣益一起分工推進。',
      ],
    };
  }

  if (formationName.includes('困擾格')) {
    return {
      title: '困擾格',
      whatItLooksLike: '困擾格在你身上長這樣：同時被兩三件兩難決定或瑣事拉扯，腦袋一直轉卻遲遲下不了手。',
      icebergWhy: '冰山下怕選錯會後悔，想找到「百分百零風險」的答案，結果反而卡在原地最耗神。',
      actions: [
        '把目前煩心的事寫在紙上，只挑「影響最大的一件」先做決定，其餘先放一週。',
        '給自己設 70 分就出手的標準，動起來困擾就解了一半。',
      ],
    };
  }

  if (formationName.includes('互相欣賞')) {
    return {
      title: '互相欣賞格',
      whatItLooksLike: '互相欣賞格在你身上長這樣：與對的人互動時容易彼此看重、聊得投緣，對方欣賞你的特質，你也看得見對方的亮點。',
      icebergWhy: '冰山下容易停在「客氣欣賞」的階段，少了再往前跨出一步確認長期共識的勇氣。',
      actions: [
        '遇到互相欣賞的對象或夥伴，主動提出一次具體見面或合作邀約，把好感落地。',
      ],
    };
  }

  if (formationName.includes('通吃')) {
    return {
      title: '通吃提醒（務必留退路）',
      whatItLooksLike: '這個訊號在你身上長這樣：局面張力偏高，看似有機會一口氣拿滿全部，但也伴隨一不小心就反噬的風險。',
      icebergWhy: '冰山下藏著「要嘛全贏、要嘛乾脆不要」的極端心態，容易在還沒留好安全網前就把籌碼一次押滿。',
      actions: [
        '凡事留三分餘地與退路，絕不在同一件事或同一個人身上押進全部底氣。',
        '重大決定前先問自己：如果結果不如預期，我的備案是什麼？',
      ],
    };
  }

  if (formationName.includes('一枝獨秀')) {
    return {
      title: '一枝獨秀格',
      whatItLooksLike:
        domain === 'love'
          ? '一枝獨秀格在感情裡長這樣：你氣質鮮明、眼光獨立，不願隨便將就，但也容易覺得同頻的人好難找。'
          : '一枝獨秀格在你身上長這樣：你在人群裡很有個人特色與獨立見解，不愛隨波逐流，適合走差異化路線。',
      icebergWhy: '冰山下常在「堅持做自己」和「擔心太特別會孤單」之間拉扯。',
      actions: [
        '不用為了合群而縮小自己的亮點，把時間花在能欣賞你獨特性的同頻圈子。',
      ],
    };
  }

  if (formationName.includes('全紅')) {
    return {
      title: '全紅格',
      whatItLooksLike:
        domain === 'love'
          ? '全紅格在感情裡長這樣：情感能量明亮外放、很有感染力，容易吸引目光，但也容易憑感覺快速投入。'
          : '全紅格在你身上長這樣：整體氣場積極外放、行動俐落，機會多在公開舞台與主動表現中出現。',
      icebergWhy: '冰山下容易衝得太快而忽略暗處細節，或把熱度誤當成穩定度。',
      actions: [
        '熱情推進的同時，刻意把重大決定放慢一天冷靜檢查細節與退路。',
      ],
    };
  }

  if (formationName.includes('全黑')) {
    return {
      title: '全黑格',
      whatItLooksLike:
        domain === 'love'
          ? '全黑格在感情裡長這樣：外表冷靜自持、慢熱謹慎，其實內心感情極深，只是防線築得比較高。'
          : '全黑格在你身上長這樣：整體沉穩抗壓、習慣凡事靠自己咬牙扛，內在思考深、不輕易顯露情緒。',
      icebergWhy: '冰山下太怕失控或被看穿脆弱，習慣一個人消化全部壓力，久了心裡會變得很沉重。',
      actions: [
        '每週給自己一個放鬆出口（運動、獨處或找摯友聊天），不必永遠當最硬的那個人。',
      ],
    };
  }

  return {
    title: '平穩蓄勢格',
    whatItLooksLike: '這組盤面呈現平穩蓄勢的節奏，沒有劇烈大起大落，靠的是穩紮穩打的日常累積。',
    icebergWhy: '冰山下容易因為「暫時看不到戲劇化突破」而感到焦急，其實這段時間正是在替下一個台階打地基。',
    actions: [
      '把眼前的核心基本功顧穩，照自己的節奏前進，機會成熟時自然水到渠成。',
    ],
  };
}

export function formatFormationThreeLayers(
  formationName: string,
  domain: 'overall' | 'career' | 'wealth' | 'love' = 'overall'
): string {
  const g = getFormationThreeLayers(formationName, domain);
  const actionsText = g.actions.map((a, idx) => `${idx + 1}. ${a}`).join('\n');
  return (
    `◆ 【${g.title}】\n` +
    `・在你身上長什麼樣：${g.whatItLooksLike}\n` +
    `・冰山下為什麼會這樣：${g.icebergWhy}\n` +
    `・你可以做什麼：\n${actionsText}`
  );
}

/**
 * 結果型格局解說（保留向下相容，直接輸出完整三層解讀）
 */
export function describeFormationOutcome(
  formationName: string,
  domain: 'overall' | 'career' | 'wealth' | 'love' = 'overall'
): string {
  return formatFormationThreeLayers(formationName, domain);
}

/**
 * 終身命盤各章節專用：依實際棋盤產出「棋子＋格局＋收穫付出」結果型解讀（零分數、零位置編號）
 */
export function buildStageXiangqiSummary(
  stage: ChessLifeStage,
  domain: 'overall' | 'career' | 'wealth' | 'love'
): {
  piecesText: string;
  formationsText: string;
  balanceText: string;
  perPieceNotes: string[];
} {
  const { analysis } = stage;
  const uniquePieces = analysis.pieces;
  const center = uniquePieces[0];
  const centerGuide = getPieceGuide(center);
  const uniqueFormationNames = Array.from(
    new Set(analysis.formations.map((f) => normalizeFormationName(f.name)))
  );
  const balance = describeBalanceOutcome(analysis.gains, analysis.losses, domain);

  const piecesText = uniquePieces.map((p) => `${p.isRed ? '紅' : '黑'}${p.character}`).join('、');

  // Deduplicate identical pieces (e.g. 2x 紅仕 -> 【紅仕 ×2（偏文・圓融輔佐）】) so same piece never repeats twice
  const groupedPieces: Array<{ piece: ChessPiece; count: number }> = [];
  for (const p of uniquePieces) {
    const existing = groupedPieces.find((item) => item.piece.character === p.character);
    if (existing) {
      existing.count += 1;
    } else {
      groupedPieces.push({ piece: p, count: 1 });
    }
  }

  const perPieceNotes = groupedPieces.map(({ piece: p, count }) => {
    const g = getPieceGuide(p);
    const desc =
      domain === 'career'
        ? g.career
        : domain === 'wealth'
        ? g.wealth
        : domain === 'love'
        ? g.love
        : g.overall;
    const tag = count > 1 ? `${g.colorTag} ×${count}` : g.colorTag;
    return `【${tag}】${desc}`;
  });

  const formationLines =
    uniqueFormationNames.length > 0
      ? uniqueFormationNames.slice(0, 4).map((fn) => describeFormationOutcome(fn, domain))
      : [describeFormationOutcome('default', domain)];

  const hasGoodFriend = uniqueFormationNames.some((n) => n.includes('好朋友'));
  const hasZhengTaoHua = uniqueFormationNames.some((n) => n.includes('正桃花'));

  const extraPrinciple =
    domain === 'love'
      ? hasGoodFriend
        ? '\n\n天心提醒：你的桃花格裡確實落出「好朋友格」——問正緣時，有一對好朋友就算正緣，但「正緣不一定是好姻緣」；有格局不等於自然順遂，仍要看雙方在相處中的收穫與付出是否對等。'
        : hasZhengTaoHua
        ? '\n\n天心提醒：你這組桃花格帶有「正桃花」氣息（未落出好朋友格）——有格局不等於自然順遂，重點仍在於彼此的收穫與付出是否平衡，遇到真誠穩定的對象時願意雙向經營才能走得長遠。'
        : '\n\n天心提醒：你這組桃花格未落出「好朋友格」，代表感情不走一開始就天然契合的路線，而更看重相處後的磨合與選擇——有格局不等於好卦，重點永遠在看懂收穫與付出、先把界線站穩。'
      : '\n\n天心提醒：有格局不等於好卦，重點永遠在「收穫與付出」的平衡——看清自己該投入什麼、能換回什麼，才不會白忙一場。';

  return {
    piecesText,
    formationsText: `主棋「${centerGuide.colorTag}」定調本格氣場，同行棋子為「${piecesText}」。\n${formationLines.join('\n')}${extraPrinciple}`,
    balanceText: balance.narrative,
    perPieceNotes,
  };
}

/**
 * 整盤 32 顆全局總論（供終身命盤「總格」章節補強）
 */
export function buildWholeBoardOverallBrief(chart: ChessLifeChart): string {
  const redCount = chart.pieces32.filter((p) => p.isRed).length;
  const stage0 = chart.stages[0];
  const s0Forms = Array.from(
    new Set(stage0.analysis.formations.map((f) => normalizeFormationName(f.name)))
  );
  const topForms =
    s0Forms.length > 0
      ? s0Forms
      : chart.allFormationNames.map(normalizeFormationName).slice(0, 3);
  const centerGuide = getPieceGuide(stage0.analysis.pieces[0]);
  const balance = describeBalanceOutcome(chart.totalGains, chart.totalLosses, 'overall');

  const formSummary =
    topForms.length > 0
      ? topForms.slice(0, 3).map((fn) => describeFormationOutcome(fn, 'overall')).join('\n')
      : describeFormationOutcome('default', 'overall');

  return (
    `【32 顆全盤底色與走向】總格以「${centerGuide.colorTag}」定調一生核心性格——${centerGuide.overall} ` +
    `整副命盤紅黑交錯（紅黑各半相映，${redCount === 16 ? '陰陽動靜兼具' : '氣場互補'}），代表你既有外在打拚的行動力，也有內在沉澱思考的深度。\n\n` +
    `${formSummary}\n\n` +
    `【全盤收穫與付出總評】${balance.narrative} 記住：有格局不等於好卦，看懂這副盤要你修什麼、又會回饋你什麼，人生的主導權就在你手裡。`
  );
}

/**
 * 感情正緣（桃花格五隻）專用：逐隻紅黑解釋 + 命中格局 + 正緣原則（與終身命盤感情章完全同源）
 */
export function buildPeachFiveDetailedGuide(analysis: CrossAnalysis): {
  pieceBreakdown: Array<{ character: string; colorTag: string; isRed: boolean; meaning: string }>;
  formationDetails: string[];
  balanceTag: string;
  balanceNarrative: string;
  zhengyuanPrinciple: string;
} {
  const pieceBreakdown = analysis.pieces.map((p) => {
    const g = getPieceGuide(p);
    return {
      character: p.character,
      colorTag: g.colorTag,
      isRed: p.isRed,
      meaning: g.love,
    };
  });

  const uniqueFormationNames = Array.from(
    new Set(analysis.formations.map((f) => normalizeFormationName(f.name)))
  );
  const formationDetails =
    uniqueFormationNames.length > 0
      ? uniqueFormationNames.map((fn) => describeFormationOutcome(fn, 'love'))
      : [describeFormationOutcome('default', 'love')];

  const balance = describeBalanceOutcome(analysis.gains, analysis.losses, 'love');

  const hasGoodFriend = uniqueFormationNames.some((n) => n.includes('好朋友'));
  const hasZhengTaoHua = uniqueFormationNames.some((n) => n.includes('正桃花'));
  const zhengyuanPrinciple = hasGoodFriend
    ? '天心仙姑提醒：你的桃花格裡確實有「好朋友格」——問正緣時，有一對好朋友就算正緣，但「正緣不一定是好姻緣」；有格局也不等於自然順遂，仍要看兩人在關係裡的收穫與付出是否對等、願不願意互相理解。'
    : hasZhengTaoHua
    ? '天心仙姑提醒：你這組桃花格帶有「正桃花」氣息（未落出好朋友格）——有格局也不等於自然順遂，重點仍在於兩人在關係裡的收穫與付出是否對等、願不願意真誠溝通與互相理解。'
    : '天心仙姑提醒：你這組桃花格沒有「好朋友格」，代表緣分不是走一見就天然契合的捷徑，而是靠日常相處、看清人品慢慢累積出來的——有格局不等於好卦，重點永遠在收穫與付出的平衡。';

  return {
    pieceBreakdown,
    formationDetails,
    balanceTag: balance.shortTag,
    balanceNarrative: balance.narrative,
    zhengyuanPrinciple,
  };
}

/**
 * 行動月曆專用：為多標籤日（貴人日／進財日／桃花日／官星日）回傳完整、不截斷的象棋提示陣列
 * - 每個標籤各給一條完整有句號的棋子意義提示
 * - 若使用者有已封印 32 顆命盤，優先引用該命盤對應格的真實棋子
 */
export function getCalendarDayXiangqiHints(
  dayTypes: LuckyDayType[],
  chessLifeChart?: ChessLifeChart | null
): string[] {
  const pickFromStage = (stageIdx: number, fallbackChar: string): PieceInterpretation => {
    const st = chessLifeChart?.stages?.[stageIdx];
    const center = st?.analysis?.pieces?.[0];
    if (center) return getPieceGuide(center);
    return XIANGQI_PIECE_GUIDE[fallbackChar] || XIANGQI_PIECE_GUIDE['仕'];
  };

  const hints: string[] = [];
  if (dayTypes.includes('noble')) {
    const g = pickFromStage(0, '仕');
    hints.push(`貴人日象棋提示（${g.colorTag}）：${g.calendarHint}`);
  }
  if (dayTypes.includes('wealth')) {
    const g = pickFromStage(3, '兵');
    hints.push(`進財日象棋提示（${g.colorTag}）：${g.wealth}`);
  }
  if (dayTypes.includes('peach')) {
    const g = pickFromStage(2, '仕');
    hints.push(`桃花日象棋提示（${g.colorTag}）：${g.calendarHint}`);
  }
  if (dayTypes.includes('career')) {
    const g = pickFromStage(3, '俥');
    hints.push(`官星日象棋提示（${g.colorTag}）：${g.calendarHint}`);
  }
  return hints;
}

export function getCalendarDayXiangqiHint(
  dayTypes: LuckyDayType[],
  chessLifeChart?: ChessLifeChart | null
): string {
  return getCalendarDayXiangqiHints(dayTypes, chessLifeChart).join('\n');
}
