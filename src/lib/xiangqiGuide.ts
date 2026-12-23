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

/**
 * 結果型格局解說（嚴格軟化措辭：分離格＝價值觀需要磨合、通吃＝要留退路、無小人/靈體/離婚/分數/位置編號）
 */
export function describeFormationOutcome(
  formationName: string,
  domain: 'overall' | 'career' | 'wealth' | 'love' = 'overall'
): string {
  if (formationName.includes('全紅')) {
    return domain === 'love'
      ? '【全紅格】情感能量外放熱烈、容易成為人群焦點，但熱度來得快時更要留心對方是否同樣真誠踏實。'
      : '【全紅格】整體氣場明亮外放、貴人與機會多在公開場合出現，行動積極有衝勁，同時提醒避免因太順手而忽略細節退路。';
  }
  if (formationName.includes('全黑')) {
    return domain === 'love'
      ? '【全黑格】內在防線較深、感情偏向慢熟沉潛，看似冷靜其實藏著很深的情緒；需要時間確認安全感，別一個人默默扛下所有不安。'
      : '【全黑格】整體偏向內斂沉穩、凡事靠自己咬牙扛，抗壓性極高但容易給自己過多壓力；適時向信任的人求助，路會寬很多。';
  }
  if (formationName.includes('鬱卒') || formationName.includes('眾星拱月')) {
    return domain === 'love'
      ? '【眾星拱月／內在鬱悶格】外在看起來身邊不乏人際互動或關注，但內心其實常覺得「沒人真正懂我」；把真實感受溫柔說出口，才不會在熱鬧裡感到孤單。'
      : '【眾星拱月／內在鬱悶格】外圍環境資源與人際環繞，卻常在內心悶著一股說不出的壓力或顧慮；善用身邊願意挺你的助力，別獨自悶頭硬撐。';
  }
  if (formationName.includes('三人同心')) {
    return '【三人同心格】貴人與隊友緣強，適合找理念相合的夥伴分工協力，借眾人之力比單打獨鬥更容易成局。';
  }
  if (formationName.includes('困擾格')) {
    return '【困擾格】容易同時被多件瑣事或兩難選擇牽扯心力，提醒先抓出最核心的一件事解決，其餘暫放，心一清朗局面就會鬆開。';
  }
  if (formationName.includes('事業格')) {
    return '【事業格】衝鋒、靈活與策略三股動能齊聚，代表事業企圖心與成局潛力高，貴人多來自欣賞你執行力與點子的伯樂；重點是聚焦主戰場，別同時開太多線分散能量。';
  }
  if (formationName.includes('富貴格')) {
    return '【富貴格】象徵命帶體面資源、長輩扶持或穩定平台，成局方式偏向「順勢借力、厚積薄發」；善用現有後盾建立屬於自己的長期資產最為穩妥。';
  }
  if (formationName.includes('勝利格（內在）')) {
    return '【勝利格（內在）】成局關鍵握在自己手裡，靠的是日積月累的硬實力與果斷執行，不必等別人施捨機會。';
  }
  if (formationName.includes('勝利格（外在）')) {
    return '【勝利格（外在）】大環境與身邊貴人正在替你順風推一把，主動接住合作邀約、站上舞台最容易放大成果。';
  }
  if (formationName.includes('十字天助')) {
    return '【十字天助格】關鍵時刻常有出乎意料的轉機與外部支援托底，保持正念並勇於開口尋求協助，卡關處往往能逢凶化吉。';
  }
  if (formationName.includes('雨傘格（紅傘）')) {
    return '【紅傘庇佑格】行事自帶善緣與貴人護持，容易遇到替你擋風遮雨的幫手；珍惜這份助力並持續回饋，好運會越走越長。';
  }
  if (formationName.includes('雨傘格（黑傘）')) {
    return '【黑傘庇佑格】其實暗中一直有保護傘在護著你，只是內心偏謹慎、容易過度擔憂；練習信任自己的福分與能力，安穩承接好機會。';
  }
  if (formationName.includes('好朋友')) {
    return domain === 'love'
      ? '【好朋友格】雙方自帶相吸互補的正緣磁場，相處起來有默契、能像知己般互相照應；但記住一句話：問正緣時，有一對好朋友就算正緣，但正緣不一定是好姻緣，仍要看雙方願不願意一起經營。'
      : '【好朋友格】代表合作與人際偏向互利共生，容易遇到願意並肩補位的隊友，事前把分工講清楚就能成為長期靠山。';
  }
  if (formationName.includes('好人緣')) {
    return '【好人緣格】自帶親和力與好口碑，人際互動容易打開門路；提醒篩選真正同頻的圈子，把時間留給不消耗你的人。';
  }
  if (formationName.includes('互相欣賞')) {
    return '【互相欣賞格】彼此在氣質或價值上容易產生好感與共鳴，互動氣氛融洽，適合多花時間交流確認長期步調是否一致。';
  }
  if (formationName.includes('消耗')) {
    return '【消耗格】提醒留意內耗與人際損耗——容易為了迎合期待或反覆糾結而把心力耗乾，把標準放寬一點、遠離消耗型互動就能回血。';
  }
  if (formationName.includes('破壞')) {
    return '【破壞格】提醒留意突如其來的摩擦、外在影響或溝通擦槍走火；遇到分歧先降溫不硬碰硬，守住底線就能把衝擊降到最低。';
  }
  if (formationName.includes('通吃')) {
    return '【通吃提醒（務必留退路）】局面張力高，若一味追求全贏或把籌碼一次押滿反而容易反噬；凡事留三分餘地與退路，進可攻退可守才是最聰明的走法。';
  }
  if (formationName.includes('分離')) {
    return domain === 'love'
      ? '【價值觀需要磨合】兩顆棋氣場各走一端，代表雙方在生活節奏或價值觀上需要多一點溝通與磨合；把「冷戰猜心」換成「溫和說出需求」，就能避免誤會越滾越大。'
      : '【理念需要磨合】代表你與合作夥伴或環境在做法與期待上容易出現落差，把權責與共識提前寫清楚，能大幅減少摩擦。';
  }
  if (formationName.includes('一枝獨秀')) {
    return '【一枝獨秀格】你擁有鮮明的個人特色與獨立眼光，在人群中很亮眼，但也容易因為步調與眾不同而感到孤單；找到真正欣賞你獨特性的同頻圈子與伴侶最關鍵。';
  }
  if (formationName.includes('正桃花')) {
    return '【正桃花格】帶有真誠、願意穩定發展的良性人緣與情感頻率，適合敞開心門認識說話算話、節奏安穩的對象。';
  }
  if (formationName.includes('偏桃花')) {
    return '【偏桃花提醒】身邊容易出現吸引力強卻界線模糊、或缺乏長遠承諾的互動；保持清醒、不介入他人關係，把好運留給真正適合你的人。';
  }
  return '【平穩蓄勢格】盤面呈現自然沉澱與逐步累積的節奏，把基本功與日常狀態顧穩，好機會就會順勢到位。';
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
  const uniqueFormationNames = Array.from(new Set(analysis.formations.map((f) => f.name)));
  const balance = describeBalanceOutcome(analysis.gains, analysis.losses, domain);

  const piecesText = uniquePieces.map((p) => `${p.isRed ? '紅' : '黑'}${p.character}`).join('、');

  const perPieceNotes = uniquePieces.map((p) => {
    const g = getPieceGuide(p);
    const desc =
      domain === 'career'
        ? g.career
        : domain === 'wealth'
        ? g.wealth
        : domain === 'love'
        ? g.love
        : g.overall;
    return `【${g.colorTag}】${desc}`;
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
  const s0Forms = Array.from(new Set(stage0.analysis.formations.map((f) => f.name)));
  const topForms = s0Forms.length > 0 ? s0Forms : chart.allFormationNames.slice(0, 3);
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

  const uniqueFormationNames = Array.from(new Set(analysis.formations.map((f) => f.name)));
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
 * 行動月曆專用：為貴人日／進財日／桃花日／官星日補上象棋棋子意義提示
 * - 若使用者有已封印 32 顆命盤，優先引用該命盤對應格的真實棋子；
 * - 否則引用該日類型最代表性的象棋棋子特質。
 */
export function getCalendarDayXiangqiHint(
  dayTypes: LuckyDayType[],
  chessLifeChart?: ChessLifeChart | null
): string {
  const pickFromStage = (stageIdx: number, fallbackChar: string): PieceInterpretation => {
    const st = chessLifeChart?.stages?.[stageIdx];
    const center = st?.analysis?.pieces?.[0];
    if (center) return getPieceGuide(center);
    return XIANGQI_PIECE_GUIDE[fallbackChar] || XIANGQI_PIECE_GUIDE['仕'];
  };

  if (dayTypes.includes('peach')) {
    const g = pickFromStage(2, '仕');
    return `象棋桃花提示（${g.colorTag}）：${g.calendarHint}`;
  }
  if (dayTypes.includes('wealth')) {
    const g = pickFromStage(3, '兵');
    return `象棋財運提示（${g.colorTag}）：${g.wealth.split('；')[0]}；${g.calendarHint}`;
  }
  if (dayTypes.includes('noble')) {
    const g = pickFromStage(0, '仕');
    return `象棋貴人提示（${g.colorTag}）：${g.calendarHint}`;
  }
  if (dayTypes.includes('career')) {
    const g = pickFromStage(3, '俥');
    return `象棋事業提示（${g.colorTag}）：${g.calendarHint}`;
  }
  return '';
}
