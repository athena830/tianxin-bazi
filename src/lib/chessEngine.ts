export type ChessPieceType = 'general' | 'advisor' | 'elephant' | 'chariot' | 'horse' | 'cannon' | 'soldier';

export interface ChessPiece {
  index: number; // Fixed physical index 0..31
  character: string; // 帥仕相俥傌炮兵 / 將士象車馬包卒
  isRed: boolean;
  type: ChessPieceType;
  value: number; // Target capture score
}

export interface Formation {
  name: string;
  description: string;
}

export interface CaptureRecord {
  attacker: ChessPiece;
  target: ChessPiece;
  attackerPos: number; // 0:中 1:左 2:右 3:上 4:下
  targetPos: number;
  score: number;
  isGain: boolean;
}

export interface CrossAnalysis {
  pieces: ChessPiece[]; // Fixed order: [0:中, 1:左, 2:右, 3:上, 4:下]
  formations: Formation[];
  gains: number;
  losses: number;
  records: CaptureRecord[];
  mySideIsRed: boolean;
  protectedColor: 'red' | 'black' | null;
  hasGoodFriendHalf: boolean;
}

export interface ChessLifeStage {
  stageIndex: number; // 0..7
  shortLabel: string;
  title: string;
  ageRange: string;
  domain: string;
  analysis: CrossAnalysis;
}

export interface ChessLifeChart {
  id: string;
  createdAt: string;
  ownerName: string;
  mode: 'auto' | 'manual';
  pieces32: ChessPiece[];
  stages: ChessLifeStage[];
  totalGains: number;
  totalLosses: number;
  allFormationNames: string[];
}

// Exact 32 physical pieces with fixed indices 0..31 per PDF spec
export const ALL_PIECES: ChessPiece[] = [
  // Red 0..15
  { index: 0, character: '帥', isRed: true, type: 'general', value: 80 },
  { index: 1, character: '仕', isRed: true, type: 'advisor', value: 60 },
  { index: 2, character: '仕', isRed: true, type: 'advisor', value: 60 },
  { index: 3, character: '相', isRed: true, type: 'elephant', value: 40 },
  { index: 4, character: '相', isRed: true, type: 'elephant', value: 40 },
  { index: 5, character: '俥', isRed: true, type: 'chariot', value: 30 },
  { index: 6, character: '俥', isRed: true, type: 'chariot', value: 30 },
  { index: 7, character: '傌', isRed: true, type: 'horse', value: 20 },
  { index: 8, character: '傌', isRed: true, type: 'horse', value: 20 },
  { index: 9, character: '炮', isRed: true, type: 'cannon', value: 15 },
  { index: 10, character: '炮', isRed: true, type: 'cannon', value: 15 },
  { index: 11, character: '兵', isRed: true, type: 'soldier', value: 10 },
  { index: 12, character: '兵', isRed: true, type: 'soldier', value: 10 },
  { index: 13, character: '兵', isRed: true, type: 'soldier', value: 10 },
  { index: 14, character: '兵', isRed: true, type: 'soldier', value: 10 },
  { index: 15, character: '兵', isRed: true, type: 'soldier', value: 10 },
  // Black 16..31
  { index: 16, character: '將', isRed: false, type: 'general', value: 80 },
  { index: 17, character: '士', isRed: false, type: 'advisor', value: 60 },
  { index: 18, character: '士', isRed: false, type: 'advisor', value: 60 },
  { index: 19, character: '象', isRed: false, type: 'elephant', value: 40 },
  { index: 20, character: '象', isRed: false, type: 'elephant', value: 40 },
  { index: 21, character: '車', isRed: false, type: 'chariot', value: 30 },
  { index: 22, character: '車', isRed: false, type: 'chariot', value: 30 },
  { index: 23, character: '馬', isRed: false, type: 'horse', value: 20 },
  { index: 24, character: '馬', isRed: false, type: 'horse', value: 20 },
  { index: 25, character: '包', isRed: false, type: 'cannon', value: 15 },
  { index: 26, character: '包', isRed: false, type: 'cannon', value: 15 },
  { index: 27, character: '卒', isRed: false, type: 'soldier', value: 10 },
  { index: 28, character: '卒', isRed: false, type: 'soldier', value: 10 },
  { index: 29, character: '卒', isRed: false, type: 'soldier', value: 10 },
  { index: 30, character: '卒', isRed: false, type: 'soldier', value: 10 },
  { index: 31, character: '卒', isRed: false, type: 'soldier', value: 10 },
];

export const POSITION_LABELS = ['中', '左', '右', '上', '下'] as const;

function isGoodFriendPair(a: ChessPiece, b: ChessPiece): boolean {
  return a.type === b.type && a.isRed !== b.isRed;
}

function isPeachBlossomPair(a: ChessPiece, b: ChessPiece): boolean {
  const c1 = a.character;
  const c2 = b.character;
  return (
    (c1 === '包' && c2 === '炮') ||
    (c1 === '炮' && c2 === '包') ||
    (c1 === '包' && c2 === '帥') ||
    (c1 === '帥' && c2 === '包') ||
    (c1 === '炮' && c2 === '將') ||
    (c1 === '將' && c2 === '炮')
  );
}

const CONSUME_TYPE_TEXT: Record<ChessPieceType, string> = {
  general: '內在標準極高且習慣獨自承擔，容易因過度要求自己而累積心理負擔。提醒適度放下控制，信任團隊與外在支援',
  advisor: '容易過度思考與顧慮他人感受，內心常出現自我懷疑或擔憂的狀態。有時會因為太在意是否做得正確，而讓自己陷入壓力與不安之中。提醒學習放鬆標準，允許自己不必事事完美。建議你練習正念呼吸，每天肯定自己的價值，你比你想像的更有智慧',
  elephant: '情緒能量較為強烈，內在起伏較大，容易因壓力累積而表現在情緒或脾氣上。當內心感受沒有被適當釋放時，容易形成身心上的緊繃感。提醒透過運動、休息或表達情緒來讓能量流動',
  chariot: '行動力強、太急燥，但容易過於急切或堅持自己的方式，較難接受不同意見。有時會因為想把事情做好，而不自覺承擔過多責任。提醒適時放慢腳步，傾聽他人的想法，讓事情更順利推進',
  horse: '思緒較活躍，內心不易安定，容易同時想做很多事情而失去方向。也可能因為心軟或過度體貼他人，而讓自己感到疲憊。提醒聚焦目標，將心力放在真正重要的事情上',
  cannon: '內心容易出現不安或猶豫，想改變現況卻暫時找不到明確方向。有時會試圖用較省力或取巧的方法解決問題，但反而增加心理負擔。提醒一步一步踏實前進，比快速改變更能帶來穩定成果',
  soldier: '容易想得很多，但行動上較為遲疑，內心可能存在不確定或抗拒的感受。當內在尚未真正認同方向時，行動力自然會受到影響。提醒先釐清內心真正的想法，再開始行動會更加順利',
};

/**
 * Exact 17 formation families in exact PDF order (Section 06).
 * pieces order: [0:中, 1:左, 2:右, 3:上, 4:下]
 */
export function detectFormations(pieces: ChessPiece[]): Formation[] {
  if (pieces.length < 5) return [];
  const [c, l, r, u, d] = pieces;
  const formations: Formation[] = [];

  // 01. 雨傘格: 1,2,3 同色；0,4 同色且與 1,2,3 相反
  if (l.isRed === r.isRed && r.isRed === u.isRed && c.isRed === d.isRed && c.isRed !== l.isRed) {
    if (!l.isRed) {
      formations.push({
        name: '雨傘格（黑傘）',
        description:
          '當卦象中出現「雨傘格局（黑傘）」時，象徵當事人在行事過程中常能獲得某種程度的保護與庇佑，整體而言屬於具備福分的良好格局。然而黑傘同時也反映出內在較為敏感與謹慎的心境。即使外在條件順利，內心仍可能帶著些許不安或憂慮，容易因為過度思考、對未來的不確定感，或對自身價值的懷疑，而難以完全安心地承接這份幸運。此格局提醒當事人，學習信任自己的能力與所擁有的福分，逐漸放下過度的擔憂與不配得感。當內在的安全感提升時，這份庇佑與幸運將更容易被安然地承接，也能帶來更穩定而喜悅的人生體驗。',
      });
    } else {
      formations.push({
        name: '雨傘格（紅傘）',
        description:
          '當卦象中出現「雨傘格局（紅傘）」時，象徵當事人在行事過程中往往能得到良好的助力與庇佑，是一種相對順遂且具福報的吉利格局。此格局通常代表行動時較容易遇到合適的機會與支持力量，使事情能夠順利推展，也顯示當事人累積了一定的善緣與福分。同時，紅傘格局也提醒當事人持續培養善念與善行，珍惜所擁有的順利與幸運。當一個人願意持續為他人帶來正向影響時，這份庇佑與福報往往能夠更加長遠而穩定地延續下去。',
      });
    }
  }

  // 02. 十字天助格: (0,3,4 同色 & 1,2 另一色) 或 (0,1,2 同色 & 3,4 另一色)
  const crossVertical = c.isRed === u.isRed && c.isRed === d.isRed && l.isRed === r.isRed && l.isRed !== c.isRed;
  const crossHorizontal = c.isRed === l.isRed && c.isRed === r.isRed && u.isRed === d.isRed && u.isRed !== c.isRed;
  if (crossVertical || crossHorizontal) {
    formations.push({
      name: '十字天助格',
      description:
        '當卦象中出現「十字天助格」時，象徵當事人在行事過程中往往能獲得來自外在環境或無形助力的支持，是一種帶有明顯庇佑力量的吉利格局。此格局顯示當事人累積了相當程度的福分與善緣，許多事情在推動的過程中容易出現適時的幫助或轉機，使原本困難的局面得以順利化解，如同過去所種下的善因逐漸開花結果。同時，十字天助格也提醒當事人珍惜這份得來不易的助力。持續培養善念與善行，為他人帶來正向的影響，能使這份福報更加穩定長久。當善的種子不斷被播下，未來在人生道路上所獲得的支持與機會，也將自然綿延不斷。',
    });
  }

  // 03. 好朋友格
  // 一般類型(general,advisor,elephant,chariot,soldier): 中央與任一外圍為好朋友配對
  // 馬類: 只看外圍對 (1,3),(2,3),(2,4),(4,1)
  // 炮類: 只看 (1,2),(3,4)
  const generalTypes: ChessPieceType[] = ['general', 'advisor', 'elephant', 'chariot', 'soldier'];
  const hasCenterGoodFriend =
    generalTypes.includes(c.type) && [1, 2, 3, 4].some((idx) => isGoodFriendPair(c, pieces[idx]));
  const horsePairs: [number, number][] = [[1, 3], [2, 3], [2, 4], [4, 1]];
  const hasHorseGoodFriend = horsePairs.some(
    ([a, b]) => pieces[a].type === 'horse' && isGoodFriendPair(pieces[a], pieces[b])
  );
  const cannonPairs: [number, number][] = [[1, 2], [3, 4]];
  const hasCannonGoodFriend = cannonPairs.some(
    ([a, b]) => pieces[a].type === 'cannon' && isGoodFriendPair(pieces[a], pieces[b])
  );
  if (hasCenterGoodFriend || hasHorseGoodFriend || hasCannonGoodFriend) {
    formations.push({
      name: '好朋友格',
      description:
        '當卦象中出現「好朋友」時，象徵彼此之間存在著互助互利的關係能量。這種組合並非競爭或消耗，而是能在互動中形成支持與平衡，使雙方都能有所成長，而不至於一方完全受損。在計分上，好朋友格局採取減半計算的方式，代表力量並非單方面發揮，而是透過彼此協調與分享來產生影響。出現好朋友格局時，通常意味著身邊容易出現願意支持與協助的貴人或夥伴，也反映出當事人本身具備良好的人際互動能力與善緣基礎。建議在日常生活中持續以真誠與善意對待他人，成為他人生命中的助力與良好緣分。當一個人願意成為別人的支持力量時，自然也更容易在需要時得到幫助，使貴人運得以長久延續。',
    });
  }

  // 04. 好人緣格: 外圍六種兩兩配對任一為好朋友配對（不含中央）
  const outerPairs: [number, number][] = [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3], [2, 4]];
  if (outerPairs.some(([a, b]) => isGoodFriendPair(pieces[a], pieces[b]))) {
    formations.push({
      name: '好人緣格',
      description:
        '當卦象中出現同字不同色的棋子相鄰時，形成「好人緣格」，象徵當事人在生活中容易建立良好的人際關係，並獲得他人的支持與協助。此格局顯示當事人具備與人互動的柔軟度與包容力，能在不同立場之間找到平衡點，因此在人群中往往容易被信任與接納。同時也提醒當事人，良好的人緣來自於平時累積的善意與真誠。持續維持正向互動，成為他人的優質上緣，貴人運自然會長久不斷。',
    });
  }

  // 05. 事業格: 至少一個車類、馬類、炮類
  const types = new Set(pieces.map((p) => p.type));
  if (types.has('chariot') && types.has('horse') && types.has('cannon')) {
    formations.push({
      name: '事業格',
      description:
        '當卦象同時出現車、馬、炮時，形成「事業格」，象徵當事人具備發展事業的重要特質。此格局代表行動力（車）、變通力（馬）與策略能力（炮）的結合，顯示當事人做事認真負責，具有規劃能力與遠見，適合發展屬於自己的事業或專業領域。若能持續專注於目標，穩定累積實力，往往能在事業上逐漸建立成果與影響力。',
    });
  }

  // 06. 富貴格: 至少一個將類、士類、象類
  if (types.has('general') && types.has('advisor') && types.has('elephant')) {
    formations.push({
      name: '富貴格',
      description:
        '當卦象同時出現將、士、象時，形成「富貴格」，象徵當事人具備穩定與受扶持的福分。此格局表示當事人在人生道路上容易得到他人的幫助與支持，較少需要單打獨鬥。然而也可能因為依賴外在資源，而讓行動力或效率稍微降低。提醒當事人適度培養自主性與決斷力，當內在力量與外在助力取得平衡時，富貴格將能發揮更大的力量。',
    });
  }

  // 07. 勝利格: 1,2,4 同色且與 0 相反；3 不限制
  if (l.isRed === r.isRed && r.isRed === d.isRed && l.isRed !== c.isRed) {
    const innerVictory = [1, 2, 4].some((idx) => isGoodFriendPair(c, pieces[idx]));
    if (innerVictory) {
      formations.push({
        name: '勝利格（內在）',
        description:
          '呈現V字形同色，且包含好朋友配對時，形成「勝利格（自己）」。此格局象徵事情容易因當事人的能力與努力而成局，是屬於內在力量推動成功的格局。代表當事人具備讓事情落實的能力，只要方向明確，通常能順利推動事情發展。提醒當事人相信自己的能力，穩定前進，成功往往掌握在自己手中。',
      });
    } else {
      formations.push({
        name: '勝利格（外在）',
        description:
          '呈現V字形同色，但沒有好朋友配對時，形成「勝利格（外在）」。此格局象徵事情容易因外在環境或他人的協助而成局。代表成功的契機多半來自於機會、貴人或環境條件，而非完全依賴自身力量。提醒當事人珍惜外在助力，順勢而為，往往能事半功倍。',
      });
    }
  }

  // 08. 桃花格: 正桃花 (1,2) 或 (3,4); 偏桃花 (2,3), (4,1) 或中央與任一外圍
  const zhengPeachPairs: [number, number][] = [[1, 2], [3, 4]];
  if (zhengPeachPairs.some(([a, b]) => isPeachBlossomPair(pieces[a], pieces[b]))) {
    formations.push({
      name: '桃花格（正桃花）',
      description:
        '當卦象出現正緣位置的桃花配對時，形成「正桃花格」。此格局象徵感情中容易出現穩定且正向的緣分，彼此之間較容易建立真誠與長久的關係。代表情感發展具有正面基礎，適合認真經營與投入。只要以真誠相待，關係通常能朝穩定方向發展。',
    });
  }
  const pianPeachPairs: [number, number][] = [[2, 3], [4, 1], [0, 1], [0, 2], [0, 3], [0, 4]];
  if (pianPeachPairs.some(([a, b]) => isPeachBlossomPair(pieces[a], pieces[b]))) {
    formations.push({
      name: '桃花格（偏桃花）',
      description:
        '當桃花配對出現在非正緣位置時，形成「偏桃花格」。此格局象徵感情中容易出現吸引力強烈但不穩定的緣分，可能帶有曖昧或不明確的狀態。提醒當事人保持清明與界線，避免因情感投入過深而影響自身平衡。當能看清自己的真正需求時，桃花緣分才會朝正向發展。',
    });
  }

  // 09. 價值觀磨合格: 好朋友配對在 (1,2) 或 (3,4)，排除炮/包
  const sepPairs: [number, number][] = [[1, 2], [3, 4]];
  if (
    sepPairs.some(
      ([a, b]) => pieces[a].type !== 'cannon' && isGoodFriendPair(pieces[a], pieces[b])
    )
  ) {
    formations.push({
      name: '價值觀磨合格',
      description:
        '當同字不同色的好朋友棋子出現在左右或上下分開的位置時，形成「價值觀磨合格」。此格局象徵彼此之間存在價值觀或情感表達方式的差異，容易產生誤解或距離感。當事人可能感覺彼此明明在乎對方，卻難以真正理解彼此的感受。若能多一分傾聽與理解同理心，關係仍有機會重新靠近。',
    });
  }

  // 10. 一枝獨秀格: 外圍四色 3:1，中央與多數同色，整體 4:1，唯一異色在外圍
  const outerReds = [l, r, u, d].filter((p) => p.isRed).length;
  const isStandout =
    (outerReds === 3 && c.isRed) || (outerReds === 1 && !c.isRed);
  if (isStandout) {
    formations.push({
      name: '一枝獨秀格',
      description:
        '當唯一不同顏色的棋子出現在外圍位置，且計分上不會被吃時，形成「一枝獨秀格」。此格局象徵當事人具有突出的特質或能量，但也容易顯得與周圍環境格格不入。有時可能因為過去的經驗或情感牽引，而較難完全活在當下。提醒當事人將注意力帶回現實生活，當內心穩定時，這份獨特反而會成為優勢。',
    });
  }

  // 11. 鬱卒格與眾星拱月格
  if (!c.isRed && outerReds === 4) {
    formations.push({
      name: '鬱卒格',
      description:
        '當中央位置為黑色棋子且四顆外圍全紅時，形成「鬱卒格」。此格局象徵外在看似順利或被他人看好，但內在情緒可能較為壓抑或沉重。當事人可能習慣將壓力留在心中，而不容易表達出來。當能學會釋放情緒並接納自己的感受，內外將更趨於平衡。',
    });
  } else if (c.isRed && outerReds === 0) {
    formations.push({
      name: '眾星拱月格',
      description:
        '當中央位置為紅色棋子且四顆外圍全黑時，形成「眾星拱月格」。此格局象徵當事人具備核心力量，即使外在環境不一定看好，仍有機會逐漸發展出成果。然而內在與外在能量仍可能存在不平衡，因此容易感受到壓力。若能穩定內在信念，往往能逐步突破限制。',
    });
  }

  // 12. 困擾格: 依索引 0..4 greedy 找不共享棋子的好朋友配對，至少兩對
  const usedForTroubled = new Set<number>();
  let pairCount = 0;
  for (let i = 0; i < 5; i++) {
    if (usedForTroubled.has(i)) continue;
    for (let j = i + 1; j < 5; j++) {
      if (usedForTroubled.has(j)) continue;
      if (isGoodFriendPair(pieces[i], pieces[j])) {
        usedForTroubled.add(i);
        usedForTroubled.add(j);
        pairCount++;
        break;
      }
    }
  }
  if (pairCount >= 2) {
    formations.push({
      name: '困擾格',
      description:
        '當卦象出現兩對以上的好朋友配對時，形成「困擾格」。此格局象徵當事人在做決定時容易受到人際關係或情感因素影響，而感到猶豫或為難。代表事情並非沒有方向，而是選擇之間存在牽掛。當事人需要回到內心，釐清真正想要的是什麼，才能減少困擾。',
    });
  }

  // 13. 三人同心格: 至少 3 顆「卒」或至少 3 顆「兵」
  const zuCount = pieces.filter((p) => p.character === '卒').length;
  const bingCount = pieces.filter((p) => p.character === '兵').length;
  if (zuCount >= 3) {
    formations.push({
      name: '三人同心格',
      description:
        c.character === '卒'
          ? '當卦象出現三隻卒，且其中一隻位於中央位置時，形成「三人同心格（內在）」。此格局象徵當事人已經準備好迎接新的行動或挑戰。代表內在條件與外在環境逐漸到位，只要付諸行動，往往能把事情完成得很好。此格局提醒當事人相信自己，外在世界往往只是內在狀態的映射。'
          : '當卦象出現三隻卒，但沒有該類棋子位於中央位置時，形成「三人同心格（外在）」。此格局象徵外在的人事條件或環境已逐漸成熟，各方面資源逐步到位，是一種萬事俱備、適合向前推進的狀態。代表事情的推動力主要來自外在機會或環境支持，只要順勢而行，往往能順利展開新的階段。提醒當事人把握時機，勇於跨出下一步。當外在條件已經具足時，行動本身就是最好的答案。',
    });
  }
  if (bingCount >= 3) {
    formations.push({
      name: '三人同心格',
      description:
        c.character === '兵'
          ? '當卦象出現三隻兵，且其中一隻位於中央位置時，形成「三人同心格（內在）」。此格局象徵當事人已經準備好迎接新的行動或挑戰。代表內在條件與外在環境逐漸到位，只要付諸行動，往往能把事情完成得很好。此格局提醒當事人相信自己，外在世界往往只是內在狀態的映射。'
          : '當卦象出現三隻兵，但沒有該類棋子位於中央位置時，形成「三人同心格（外在）」。此格局象徵外在的人事條件或環境已逐漸成熟，各方面資源逐步到位，是一種萬事俱備、適合向前推進的狀態。代表事情的推動力主要來自外在機會或環境支持，只要順勢而行，往往能順利展開新的階段。提醒當事人把握時機，勇於跨出下一步。當外在條件已經具足時，行動本身就是最好的答案。',
    });
  }

  // 14. 破壞格: 依兵、士、象、車、馬、炮順序查找；同類 >=3 且一色恰為1、另一色 >=2；找到第一個即停
  const destroyOrder: ChessPieceType[] = ['soldier', 'advisor', 'elephant', 'chariot', 'horse', 'cannon'];
  for (const t of destroyOrder) {
    const group = pieces.filter((p) => p.type === t);
    if (group.length >= 3) {
      const reds = group.filter((p) => p.isRed).length;
      const blacks = group.length - reds;
      if ((reds === 1 && blacks >= 2) || (blacks === 1 && reds >= 2)) {
        const majorityIsRed = reds >= 2;
        const isInner = majorityIsRed === c.isRed;
        formations.push({
          name: '破壞格',
          description: isInner
            ? '當同字棋子出現一對多配置，且中央棋子與兩側同色時，形成「破壞格（內在）」。此格局象徵原本良好的關係或局面，可能因當事人的情緒或行為而受到影響。提醒當事人覺察自身的反應模式，避免因過度消耗或壓力而影響原本的和諧。當能調整自身狀態時，關係通常仍有修復的空間。'
            : '當同字棋子出現一對多配置，且中央棋子與兩側不同色時，形成「破壞格（外在）」。此格局象徵原本穩定的狀態可能受到外在環境或他人的影響而產生變化。提醒當事人留意周圍的人際關係與環境因素，避免過度受到干擾。當能守住自己的原則與界線時，外在影響將會減弱。',
        });
        break;
      }
    }
  }

  // 15. 互相欣賞格: 黑士+紅俥 或 紅仕+黑車
  const hasBlackAdvisor = pieces.some((p) => p.character === '士');
  const hasRedChariot = pieces.some((p) => p.character === '俥');
  const hasRedAdvisor = pieces.some((p) => p.character === '仕');
  const hasBlackChariot = pieces.some((p) => p.character === '車');
  if ((hasBlackAdvisor && hasRedChariot) || (hasRedAdvisor && hasBlackChariot)) {
    formations.push({
      name: '互相欣賞格',
      description:
        '當卦象出現士與車（或仕與俥）的搭配時，形成「互相欣賞格」。此格局象徵彼此之間存在相互理解與欣賞的關係，是一種良好的貴人互動模式。代表雙方能看見彼此的優點，並在互動中互相支持與成長。若能珍惜這份緣分，往往能成為人生道路上的重要助力。',
    });
  }

  // 16. 消耗格: 遍歷所有 i<j，同字且同色即每對加一筆
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      if (pieces[i].character === pieces[j].character && pieces[i].isRed === pieces[j].isRed) {
        const piece = pieces[i];
        const sameAsCenter = piece.isRed === c.isRed;
        const innerText = sameAsCenter ? '與中間同色，屬於自己消耗' : '與中間不同色，屬於外在消耗';
        const visibilityText = piece.isRed
          ? '紅色較不明顯'
          : '黑色較明顯，外在表現容易看得出來';
        formations.push({
          name: '消耗格',
          description: `兩隻同色同字的${piece.character}，${innerText}。${CONSUME_TYPE_TEXT[piece.type]}。${visibilityText}。當卦象中出現兩隻相同棋子且為同色配置時，形成「消耗格」。此格局象徵能量集中在某一種特質上，若未能平衡運用，容易形成內在消耗的狀態。這種消耗往往不是外在造成，而是來自於個人的性格傾向或內在壓力，使事情推動時感到特別費力。提醒當事人適時調整節奏，避免過度用力或陷入慣性的思考模式。當能量回到平衡的位置時，原本的消耗反而能轉化為穩定的力量。`,
        });
      }
    }
  }

  return formations;
}

/**
 * Exact capture rules per PDF Section 05.
 * Positions: 0=中, 1=左, 2=右, 3=上, 4=下
 */
function canCapture(attacker: ChessPiece, attackerPos: number, target: ChessPiece, targetPos: number): boolean {
  switch (attacker.type) {
    case 'cannon': {
      // 左↔右 (1↔2); 上↔下 (3↔4); 中央炮不能吃
      return (
        (attackerPos === 1 && targetPos === 2) ||
        (attackerPos === 2 && targetPos === 1) ||
        (attackerPos === 3 && targetPos === 4) ||
        (attackerPos === 4 && targetPos === 3)
      );
    }
    case 'horse': {
      // 左↔上(1↔3), 右↔上(2↔3), 右↔下(2↔4), 左↔下(1↔4); 中央馬不能吃
      const valid =
        (attackerPos === 1 && (targetPos === 3 || targetPos === 4)) ||
        (attackerPos === 2 && (targetPos === 3 || targetPos === 4)) ||
        (attackerPos === 3 && (targetPos === 1 || targetPos === 2)) ||
        (attackerPos === 4 && (targetPos === 1 || targetPos === 2));
      return valid;
    }
    case 'soldier': {
      // 中→左,右,上; 左→中; 右→中; 下→中; 上不能吃
      if (attackerPos === 0) return targetPos === 1 || targetPos === 2 || targetPos === 3;
      if (attackerPos === 1 || attackerPos === 2 || attackerPos === 4) return targetPos === 0;
      return false;
    }
    case 'chariot':
    case 'general': {
      // 中↔左,右,上,下
      return (attackerPos === 0 && targetPos !== 0) || (attackerPos !== 0 && targetPos === 0);
    }
    case 'advisor': {
      // 中↔左,右,上,下; 不能吃帥/將
      const posOk = (attackerPos === 0 && targetPos !== 0) || (attackerPos !== 0 && targetPos === 0);
      return posOk && target.type !== 'general';
    }
    case 'elephant': {
      // 中↔左,右,上,下; 不能吃帥/將、仕/士
      const posOk = (attackerPos === 0 && targetPos !== 0) || (attackerPos !== 0 && targetPos === 0);
      return posOk && target.type !== 'general' && target.type !== 'advisor';
    }
  }
}

export function analyzeFivePieceCross(pieces: ChessPiece[]): CrossAnalysis {
  if (pieces.length < 5) {
    return {
      pieces,
      formations: [],
      gains: 0,
      losses: 0,
      records: [],
      mySideIsRed: true,
      protectedColor: null,
      hasGoodFriendHalf: false,
    };
  }

  const formations = detectFormations(pieces);
  const mySideIsRed = pieces[0].isRed;

  // Protected color rule (Section 05)
  let protectedColor: 'red' | 'black' | null = null;
  if (formations.some((f) => f.name === '鬱卒格')) {
    protectedColor = 'black';
  } else if (formations.some((f) => f.name === '眾星拱月格')) {
    protectedColor = 'red';
  } else if (formations.some((f) => f.name === '一枝獨秀格')) {
    // 保護外圍唯一異色棋的顏色（即與中央相反之顏色）
    protectedColor = mySideIsRed ? 'black' : 'red';
  }

  const hasGoodFriendHalf = formations.some((f) => f.name === '好朋友格');

  let gains = 0;
  let losses = 0;
  const records: CaptureRecord[] = [];

  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      if (i === j) continue;
      const attacker = pieces[i];
      const target = pieces[j];
      if (attacker.isRed === target.isRed) continue;
      if (protectedColor === 'red' && target.isRed) continue;
      if (protectedColor === 'black' && !target.isRed) continue;

      if (canCapture(attacker, i, target, j)) {
        const rawScore = target.value;
        const score = hasGoodFriendHalf ? Math.floor(rawScore / 2) : rawScore;
        const isGain = attacker.isRed === mySideIsRed;
        if (isGain) gains += score;
        else losses += score;

        records.push({
          attacker,
          target,
          attackerPos: i,
          targetPos: j,
          score,
          isGain,
        });
      }
    }
  }

  return {
    pieces,
    formations,
    gains,
    losses,
    records,
    mySideIsRed,
    protectedColor,
    hasGoodFriendHalf,
  };
}

/**
 * Analyze the final 4-piece T-cross (Stage 8: 71-80歲, [0:中, 1:左, 2:右, 3:上], no 下).
 */
export function analyzeFinalFourPieceCross(pieces: ChessPiece[]): CrossAnalysis {
  if (pieces.length < 4) {
    return {
      pieces,
      formations: [],
      gains: 0,
      losses: 0,
      records: [],
      mySideIsRed: true,
      protectedColor: null,
      hasGoodFriendHalf: false,
    };
  }
  const [c, l, r, u] = pieces;
  const formations: Formation[] = [];
  const types = new Set(pieces.map((p) => p.type));

  // 好朋友格 (subset check for 4 positions)
  const generalTypes: ChessPieceType[] = ['general', 'advisor', 'elephant', 'chariot', 'soldier'];
  const hasCenterGoodFriend =
    generalTypes.includes(c.type) && [1, 2, 3].some((idx) => isGoodFriendPair(c, pieces[idx]));
  const hasHorseGoodFriend = [[1, 3], [2, 3]].some(
    ([a, b]) => pieces[a].type === 'horse' && isGoodFriendPair(pieces[a], pieces[b])
  );
  const hasCannonGoodFriend = pieces[1].type === 'cannon' && isGoodFriendPair(pieces[1], pieces[2]);
  if (hasCenterGoodFriend || hasHorseGoodFriend || hasCannonGoodFriend) {
    formations.push({
      name: '好朋友格',
      description:
        '當卦象中出現「好朋友」時，象徵彼此之間存在著互助互利的關係能量，晚年身邊容易有互相扶持的伴侶、親友或貴人。',
    });
  }
  if (types.has('chariot') && types.has('horse') && types.has('cannon')) {
    formations.push({
      name: '事業格',
      description: '晚年仍保有行動力（車）、變通力（馬）與策略能力（炮），退而不休、精神充沛。',
    });
  }
  if (types.has('general') && types.has('advisor') && types.has('elephant')) {
    formations.push({
      name: '富貴格',
      description: '同時出現將、士、象，象徵晚年具備穩定受扶持的福分與安穩生活。',
    });
  }
  if (isPeachBlossomPair(l, r)) {
    formations.push({
      name: '桃花格（正桃花）',
      description: '象徵晚年感情與人緣依然溫暖正向，身邊有長久陪伴的善緣。',
    });
  }
  const hasBlackAdvisor = pieces.some((p) => p.character === '士');
  const hasRedChariot = pieces.some((p) => p.character === '俥');
  const hasRedAdvisor = pieces.some((p) => p.character === '仕');
  const hasBlackChariot = pieces.some((p) => p.character === '車');
  if ((hasBlackAdvisor && hasRedChariot) || (hasRedAdvisor && hasBlackChariot)) {
    formations.push({
      name: '互相欣賞格',
      description: '象徵與身邊人相互理解欣賞，互動和諧支持。',
    });
  }
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (pieces[i].character === pieces[j].character && pieces[i].isRed === pieces[j].isRed) {
        formations.push({
          name: '消耗格',
          description: `兩隻同色同字的${pieces[i].character}，提醒晚年放慢腳步、適度放鬆心境，避免過度操心而形成內在消耗。`,
        });
      }
    }
  }

  const mySideIsRed = c.isRed;
  const hasGoodFriendHalf = formations.some((f) => f.name === '好朋友格');
  let gains = 0;
  let losses = 0;
  const records: CaptureRecord[] = [];

  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      const attacker = pieces[i];
      const target = pieces[j];
      if (attacker.isRed === target.isRed) continue;
      if (canCapture(attacker, i, target, j)) {
        const score = hasGoodFriendHalf ? Math.floor(target.value / 2) : target.value;
        const isGain = attacker.isRed === mySideIsRed;
        if (isGain) gains += score;
        else losses += score;
        records.push({ attacker, target, attackerPos: i, targetPos: j, score, isGain });
      }
    }
  }

  return {
    pieces,
    formations,
    gains,
    losses,
    records,
    mySideIsRed,
    protectedColor: null,
    hasGoodFriendHalf,
  };
}

/**
 * Draw all 32 unique physical pieces shuffled for a complete life chart
 */
export function draw32LifePieces(): ChessPiece[] {
  const pool = [...ALL_PIECES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/**
 * Extract the 5 Peach Blossom (情感格 / stage 2) pieces in [中, 左, 右, 上, 下] order from a 32-piece chart.
 * Stage k=2 indices: 中=10, 左=9, 右=11, 上=8, 下=12.
 */
export function extractPeachPiecesFrom32(pieces32: ChessPiece[]): ChessPiece[] {
  if (pieces32.length < 13) return [];
  return [pieces32[10], pieces32[9], pieces32[11], pieces32[8], pieces32[12]];
}

/**
 * Draw a 32-piece life chart while preserving the exact 5 locked Peach Blossom (桃花格) pieces
 * in their original [中, 左, 右, 上, 下] positions (indices 10, 9, 11, 8, 12).
 */
export function draw32WithLockedPeach(lockedPeach5: ChessPiece[]): ChessPiece[] {
  if (lockedPeach5.length !== 5) return draw32LifePieces();
  const lockedIds = new Set(lockedPeach5.map((p) => p.index));
  const remaining = ALL_PIECES.filter((p) => !lockedIds.has(p.index));
  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }
  const result: ChessPiece[] = new Array(32);
  // Lock stage 2 (情感格 / 桃花格): [0:中=10, 1:左=9, 2:右=11, 3:上=8, 4:下=12]
  result[10] = lockedPeach5[0];
  result[9] = lockedPeach5[1];
  result[11] = lockedPeach5[2];
  result[8] = lockedPeach5[3];
  result[12] = lockedPeach5[4];

  let cursor = 0;
  for (let idx = 0; idx < 32; idx++) {
    if (result[idx]) continue;
    result[idx] = remaining[cursor++];
  }
  return result;
}

/**
 * Draw 5 unique physical pieces for a quick single-question divination
 */
export function draw5QuickPieces(): ChessPiece[] {
  const pool = [...ALL_PIECES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 5);
}

export const STAGE_META = [
  { shortLabel: '總格', title: '總格｜一生總盤與先天底牌', ageRange: '全生總綱', domain: '核心性格・神助庇佑・一生總氣場' },
  { shortLabel: '學習格', title: '學習格（含 11–20 歲）', ageRange: '11–20 歲', domain: '原生根基・學業成長・思維養成' },
  { shortLabel: '情感格', title: '情感格（含 21–30 歲）', ageRange: '21–30 歲', domain: '正偏桃花・感情婚姻・人際互動' },
  { shortLabel: '事業格', title: '事業格（含 31–40 歲）', ageRange: '31–40 歲', domain: '事業戰場・財富破局・付出收穫' },
  { shortLabel: '41–50歲', title: '41–50 歲流年格', ageRange: '41–50 歲', domain: '中年轉折・資產守成・權力定位' },
  { shortLabel: '51–60歲', title: '51–60 歲流年格', ageRange: '51–60 歲', domain: '熟成收割・貴人提攜・身心調頻' },
  { shortLabel: '61–70歲', title: '61–70 歲流年格', ageRange: '61–70 歲', domain: '福祿承接・健康保養・人生圓融' },
  { shortLabel: '71–80歲', title: '71–80 歲晚運格', ageRange: '71–80 歲', domain: '晚年歸宿・福壽安康・一生總成' },
];

/**
 * Build the complete 8-Stage 32-Piece Chess Life Chart.
 * Stages 0..6 are full 5-piece crosses: 中=4k+2, 左=4k+1, 右=4k+3, 上=4k, 下=4k+4.
 * Stage 7 (71-80歲) is the final 4-piece T-cross: 中=30, 左=29, 右=31, 上=28.
 */
export function buildChessLifeChart(
  pieces32: ChessPiece[],
  ownerName: string,
  mode: 'auto' | 'manual',
  id?: string,
  createdAt?: string
): ChessLifeChart {
  const stages: ChessLifeStage[] = STAGE_META.map((meta, k) => {
    if (k < 7) {
      const crossPieces: ChessPiece[] = [
        pieces32[4 * k + 2], // 0: 中
        pieces32[4 * k + 1], // 1: 左
        pieces32[4 * k + 3], // 2: 右
        pieces32[4 * k],     // 3: 上
        pieces32[4 * k + 4], // 4: 下
      ];
      return {
        stageIndex: k,
        ...meta,
        analysis: analyzeFivePieceCross(crossPieces),
      };
    } else {
      const finalFour: ChessPiece[] = [
        pieces32[30], // 0: 中
        pieces32[29], // 1: 左
        pieces32[31], // 2: 右
        pieces32[28], // 3: 上
      ];
      return {
        stageIndex: 7,
        ...meta,
        analysis: analyzeFinalFourPieceCross(finalFour),
      };
    }
  });

  const totalGains = stages.reduce((acc, s) => acc + s.analysis.gains, 0);
  const totalLosses = stages.reduce((acc, s) => acc + s.analysis.losses, 0);
  const allFormationNames = Array.from(
    new Set(stages.flatMap((s) => s.analysis.formations.map((f) => f.name)))
  );

  return {
    id: id || `chess_life_${Date.now()}`,
    createdAt: createdAt || new Date().toISOString(),
    ownerName,
    mode,
    pieces32,
    stages,
    totalGains,
    totalLosses,
    allFormationNames,
  };
}
