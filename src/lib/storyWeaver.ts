import type { BaziChart, Wuxing } from '../types/bazi';
import type { ChessLifeStage, ChessPiece, ChessPieceType, CrossAnalysis } from './chessEngine';

interface PieceStoryRole {
  centerPersona: string;
  outerRole: string;
  warning: string;
  remedy: string;
}

const PIECE_STORY_ROLES: Record<ChessPieceType, PieceStoryRole> = {
  general: {
    centerPersona: '你是天生要坐主位、拿決策權的「將帥骨」——就算你不想管事，局勢最後還是會把擔子推到你身上',
    outerRole: '身邊有氣場極強的掌權者、主管或強勢長輩在影響你的節奏',
    warning: '最容易犯的錯是「太愛面子、凡事想自己扛到底」，明明已經快撐不住，嘴上還是說沒問題',
    remedy: '學會把「執行」交出去，你只抓最關鍵的方向與拍板權；授權不是示弱，是把力氣留給真正的大局',
  },
  advisor: {
    centerPersona: '你骨子裡是極度細膩、顧全大局的「軍師型」——你很會替身邊人想後路，卻常常把自己排在最後一位',
    outerRole: '周圍存在需要你不斷協調、安撫情緒或替他把關的對象',
    warning: '太容易因為「怕別人不開心、怕做錯決定」而反覆內耗，最後把機會在猶豫裡讓給比你莽撞的人',
    remedy: '替自己設一條「70 分就出手」的規則：重要決定最多想三天，別再拿完美主義當拖延的藉口',
  },
  elephant: {
    centerPersona: '你表面沉穩有防線，其實內心情緒浪潮極大——你不是沒脾氣，而是一直在壓著不發作',
    outerRole: '環境裡有固定框架、家庭責任或難以直接硬碰硬的舊規矩在牽制你',
    warning: '情緒積壓太久容易在某個小引爆點突然翻桌，或是轉成身體緊繃、失眠與莫名疲憊',
    remedy: '每週固定安排一次「只屬於自己的排壓出口」（重訓、快走、獨處或書寫），不讓委屈過夜',
  },
  chariot: {
    centerPersona: '你是說幹就幹的「直球行動派」——看準目標就想一路衝到底，最恨旁邊有人拖泥帶水、講廢話',
    outerRole: '外在節奏非常快，競爭對手或環境都在逼你加速表態、搶佔先機',
    warning: '衝太快容易忽略暗處的人心與細節，或者因為語氣太直、太急躁，無意間把原本能幫你的盟友推遠',
    remedy: '衝刺前先花 10 分鐘問一句「這件事最壞的退路是什麼？」，把速度配上煞車，你會贏得更穩',
  },
  horse: {
    centerPersona: '你腦袋轉得極快、天生擅長「繞路破局」——別人撞牆的時候，你早就想到三個替代方案',
    outerRole: '身邊充滿跨界機會、變動訊號與各種人脈邀約，局勢變化比你想得更快',
    warning: '點子太多、心又容易軟，常常同時開了三四條戰線，結果每一條都做到七分就累到分散火力',
    remedy: '未來半年只鎖定「回報最高的那一件事」打穿，其他看起來有趣的邀約，全部先說「等我這波做完再談」',
  },
  cannon: {
    centerPersona: '你是懂得「借力打力、出奇制勝」的策略家——你不喜歡硬碰硬苦幹，你更看重站對位置、一擊必中',
    outerRole: '暗處藏著意想不到的轉機或突發變數，事情往往不會照表面劇本走，而是半路殺出關鍵點',
    warning: '心急時容易想走捷徑或賭一把，或者在還沒摸清底牌前就因為焦慮而提前亮出自己的籌碼',
    remedy: '沉住氣、先觀察再出手——把你的企劃與人脈當成「炮架」，借別人的平台與資源放大聲量，勝率翻倍',
  },
  soldier: {
    centerPersona: '你是「一步一腳印、一旦跨過河就不回頭」的韌性派——前期看似慢熱低調，後期爆發力卻最驚人',
    outerRole: '身邊有不少瑣碎事務、基層磨合或需要你親自盯緊的小細節',
    warning: '容易想得太多、把自己看太小，明明已經準備好了卻還在等一個「萬無一失的信號」才敢跨出去',
    remedy: '別等完美才出發！先做最小一步拿到第一個正回饋，你只要一動起來，原本的焦慮會瞬間消散一半',
  },
};

interface FormationActionInsight {
  scene: string;
  warning: string;
  remedy: string;
}

/**
 * Translates internal formation names (which carry the PDF's full logic)
 * into sharp, story-driven user narrative + warnings + concrete remedies.
 * Raw encyclopedia descriptions are NEVER shown verbatim to the user.
 */
function getFormationInsight(formationName: string, favElement: Wuxing, unfavElement: Wuxing): FormationActionInsight {
  if (formationName.includes('雨傘格（黑傘）')) {
    return {
      scene: '你這一段路其實一直有「暗中擋雨的傘」在護著你，很多險關最後都驚險過關；但你內心偏偏最不敢相信自己配得上好運，事情越順你反而越焦慮「是不是等一下要出事？」',
      warning: '最大的敵人不是外面的風雨，而是你自己的「不配得感」與過度悲觀預演，常把本來順手的局自己嚇縮了。',
      remedy: `當好機會上門時，先閉嘴答應、再邊走邊調整；平常多用喜用神「${favElement}」的節奏穩定心神，練習大大方方把福分接進懷裡。`,
    };
  }
  if (formationName.includes('雨傘格（紅傘）')) {
    return {
      scene: '你這段劇情自帶「紅傘庇佑」——關鍵時刻總有貴人遞台階、資源剛好補位，看起來像運氣好，其實是你過去累積的善緣正在兌現。',
      warning: '順風的時候最怕把好運當成理所當然，或者心軟答應太多超出負荷的人情請託，反而消耗掉自己的福報。',
      remedy: '趁運勢有傘罩著的時候，大膽把重要計畫往前推，並記得回饋真正拉過你一把的人，讓這把傘越撐越大。',
    };
  }
  if (formationName.includes('十字天助格')) {
    return {
      scene: '明明前面看起來已經走進死胡同，偏偏在最後一刻突然出現轉機或意想不到的幫手——你這一段是有「無形天助」在托底的。',
      warning: '千萬別在黎明前最暗的那五分鐘自己先放棄，更別因為急躁去碰走偏門的捷徑，那反而會把原本的助力推開。',
      remedy: '卡住的時候先穩住正念、主動向外界開口求助或釋出善意，你的轉機往往藏在「多問那一句」之後。',
    };
  }
  if (formationName.includes('好朋友格')) {
    return {
      scene: '這段關係或合作不是你死我活的零和戰場，而是「互利共生」的局——你會遇到願意跟你並肩扛事的隊友或伴侶，彼此互相補位。',
      warning: '因為能量彼此牽動、凡事都「分一半」，如果沒有把分工與界線講清楚，很容易變成「你好我不好意思講」的委屈局。',
      remedy: '合作前先講清楚利益與底線，把你的真誠留給同樣願意付出的人，這段貴人緣會成為你最強的長期靠山。',
    };
  }
  if (formationName.includes('好人緣格')) {
    return {
      scene: '你在人群裡天生有種讓人想靠近、願意信任你的親和磁場，很多門路都不是硬敲開的，而是別人主動幫你引薦的。',
      warning: '人緣太好反而容易「來者不拒」，把時間浪費在只會蹭你能量、卻毫無貢獻的無效社交上。',
      remedy: '開始做「人脈斷捨離」：把八成心力留給能帶你往上的核心圈，對消耗你的人禮貌保持距離。',
    };
  }
  if (formationName.includes('事業格')) {
    return {
      scene: '車、馬、炮三股戰力同時到位——你有衝鋒的執行力、有轉彎的腦袋、更有看穿全局的策略感，你註定不是領死薪水混日子的人。',
      warning: '能力太全反而容易「什麼都自己盯」，結果累死自己、團隊卻沒跟上，或者因野心太大同時開太多戰場。',
      remedy: '把你的核心專長做成「可複製的作品、品牌或帶隊系統」，聚焦單一主戰場三年，地位與收入會直接翻階。',
    };
  }
  if (formationName.includes('富貴格')) {
    return {
      scene: '將、士、象齊聚，代表你在這段人生裡「命帶扶持與體面資源」——總有長輩、平台或穩定後盾讓你不必從零開始硬拚。',
      warning: '太安穩的保護傘有時會變成溫水煮青蛙，讓你習慣依賴現有資源，反而削弱了自己拍板與獨立破局的狠勁。',
      remedy: '善用你手上的平台與貴人資源去建立「屬於你自己名字的資產」，有靠山又不被靠山綁死，才是真富貴。',
    };
  }
  if (formationName.includes('勝利格（內在）')) {
    return {
      scene: '這一局的贏面牢牢握在你自己手裡——不是靠運氣施捨，而是你過去咬牙練出來的硬實力，終於到了兌現收割的時刻。',
      warning: '最怕在臨門一腳時突然自我懷疑、聽信旁人的潑冷水，把本來穩贏的局硬生生讓出去。',
      remedy: '方向定了就相信自己的判斷直接落地執行，這階段你越果斷、成績就越漂亮。',
    };
  }
  if (formationName.includes('勝利格（外在）')) {
    return {
      scene: '這段時期的東風已經吹起來了！大環境、行業趨勢或身邊貴人正在把機會推到你面前，順著勢走比悶頭苦幹有效十倍。',
      warning: '別死守舊方法或不好意思開口借力——你若硬要一個人閉門造車，反而會錯過這波外在紅利。',
      remedy: '主動站進熱鬧的舞台、接住別人遞來的合作邀約，順勢而為就能事半功倍。',
    };
  }
  if (formationName.includes('正桃花')) {
    return {
      scene: '你的感情場出現了極為難得的「正緣頻率」——對方不是來玩票或消耗你的，而是真正能跟你談未來、講誠意、越相處越安心的人。',
      warning: '別因為過去受過傷就故意端著冷漠、反覆測試對方的底線，那只會把真心想靠近你的人推走。',
      remedy: '卸下一點點刺，用真誠換真誠；遇到節奏穩、說到做到的人，就給彼此一個認真經營的機會。',
    };
  }
  if (formationName.includes('偏桃花')) {
    return {
      scene: '這段時期身邊容易出現「一眼就讓你心跳加速、卻怎麼也抓不穩」的高張力曖昧對象——吸引力極強，但也伴隨滿滿的拉扯與不確定。',
      warning: '千萬別被一時的激情沖昏頭，更別陷入「明知道他給不了承諾，卻還是捨不得放手」的內耗漩渦。',
      remedy: '把界線畫清楚：看行動不聽情話，三個月內不願給你明確定位與尊重的人，直接果斷止損，別把正緣的位子讓給過客。',
    };
  }
  if (formationName.includes('分離格')) {
    return {
      scene: '兩顆本該相呼應的棋子卻各站兩端——翻成生活劇情，就是你跟重要的人「明明心裡都在乎，說出口的話卻總是針鋒相對、越解釋越遠」。',
      warning: '最致命的毒藥是「冷戰」與「覺得你應該懂我」，每一次賭氣沉默都在替彼此築高牆。',
      remedy: '把「指責對方」換成「說出我現在其實很在意／很害怕」，先軟化語氣，只要還願意聽彼此說話，這道裂縫就補得起來。',
    };
  }
  if (formationName.includes('一枝獨秀格')) {
    return {
      scene: '你身上有一股藏不住的獨特氣場，走到哪都跟周圍顯得有點「格格不入」——不是你不合群，是你看的高度跟別人本來就不在同一個頻道。',
      warning: '有時會因為忘不了過去的遺憾，或太執著於「為什麼沒人懂我」而把自己孤立起來，反而錯過眼前伸過來的手。',
      remedy: '把你的「與眾不同」變成個人招牌與專業壁壘，同時把注意力拉回當下生活，孤傲就會變成你最稀缺的魅力。',
    };
  }
  if (formationName.includes('鬱卒格')) {
    return {
      scene: '外人看你風光體面、覺得你過得挺順，只有你自己知道——你心裡壓了一塊好重的石頭，很多委屈吞進肚子裡，連最親近的人都沒說。',
      warning: `壓抑久了不只情緒低谷，還容易引動八字忌神「${unfavElement}」造成睡眠失調、莫名倦怠或在錯的時間突然爆發。`,
      remedy: '停止當那個永遠懂事的大人！找一個能讓你安心卸防的出口（信任的樹洞、運動、療癒或專業諮詢），把情緒倒出來，運勢才會重新流動。',
    };
  }
  if (formationName.includes('眾星拱月格')) {
    return {
      scene: '就算一開始周圍的人不看好、質疑你的選擇，你骨子裡那股核心力量依然能硬生生把局面撐起來，最後讓所有人反過來向你看齊。',
      warning: '內外能量落差大，扛在主位上的壓力極重，若不懂得適度喘口氣，很容易贏了場面卻累垮身體。',
      remedy: '穩住你的核心信念，不必跟雜音爭辯——用結果說話的同時，記得替自己留出充電與放空的時間。',
    };
  }
  if (formationName.includes('困擾格')) {
    return {
      scene: '你眼前根本不是沒有路，而是「兩條路都有牽掛、兩個人情都放不下」——每次要做重大選擇時，你總是卡在顧慮別人的感受而反覆拉扯。',
      warning: '想討好每個人，最後一定會委屈最該被保護的你自己，還會因為猶豫太久而錯失最佳時機。',
      remedy: '拿紙寫下「如果完全不管別人怎麼看，我真正想要什麼？」——先對自己誠實，再做取捨，困擾瞬間解一半。',
    };
  }
  if (formationName.includes('三人同心格')) {
    return {
      scene: '內外條件與人脈資源已經悄悄拼圖完成，你正站在「萬事俱備、只差你跨出第一步」的起跑線上！',
      warning: '最可惜的就是條件都熟了，你卻還停在「再多準備一下」的原地打轉。',
      remedy: '立刻啟動你心裡擱置最久的那個計畫！行動本身就是你這段時期最強的開運開關。',
    };
  }
  if (formationName.includes('破壞格')) {
    return {
      scene: '原本安穩的局面或關係，近期容易因為「外來干擾、第三者插話」或「一時情緒失控的衝動反應」而突然掀起波瀾。',
      warning: '切忌在氣頭上做決定（提離職、提分手、衝動解約），也別把重要私事隨便拿去問八卦的人。',
      remedy: '遇到突發衝突先冷靜 24 小時，守住原則與界線、少聽閒言碎語，就能把外在破壞力降到最低。',
    };
  }
  if (formationName.includes('互相欣賞格')) {
    return {
      scene: '你這段生命劇情裡會出現「一眼就看懂你價值」的伯樂或靈魂隊友——不需要你卑微討好，對方打從心底欣賞你的實力與氣場。',
      warning: '別因為謙虛過度或不好意思表現自己，白白讓貴人看不見你的亮點。',
      remedy: '大方展示你的成果與想法，珍惜那個願意跟你互相抬轎、彼此成就的人。',
    };
  }
  if (formationName.includes('消耗格')) {
    return {
      scene: '你這段時間之所以覺得「明明沒做多少大事，心卻累得要命」，不是因為運氣差，而是你的能量全耗在「反覆內耗、過度用力或鑽牛角尖」上了。',
      warning: '越想靠硬撐去證明自己，越容易把身體和情緒一起掏空，甚至在疲憊時做出錯誤判斷。',
      remedy: `立刻幫生活「減法」：砍掉三件最消耗你卻沒回報的雜事，照著用神「${favElement}」的方式放慢節奏，能量一回正，效率反而翻倍。`,
    };
  }

  return {
    scene: '這段棋局沒有劇烈起伏，走的是「穩紮穩打、靠自己節奏積累」的實力劇本。',
    warning: '平順期最怕因為缺乏危機感而停滯不前，白白浪費掉原本能拉開差距的蓄力時間。',
    remedy: `順著喜用神「${favElement}」方向持續升級核心技能與資產，下一波大運來臨時你就能直接起飛。`,
  };
}

export interface WovenStageStory {
  formationTags: string[];
  centerSummary: string;
  surroundSummary: string;
  storyParagraphs: string[];
  warnings: string[];
  icebergParagraphs: string[];
  remedies: string[];
  balanceSummary: string;
}

/**
 * Weaves a ChessLifeStage (5 or 4 pieces + formations + gains/losses)
 * together with the user's real Bazi chart into vivid, second-person life drama,
 * concrete warnings (注意事項), and actionable countermoves (破解之法).
 */
export function weaveStageStory(
  stage: ChessLifeStage,
  chart: BaziChart,
  userName: string
): WovenStageStory {
  const { analysis } = stage;
  const center: ChessPiece = analysis.pieces[0];
  const outerPieces: ChessPiece[] = analysis.pieces.slice(1);
  const centerRole = PIECE_STORY_ROLES[center.type];

  const fav1 = chart.favorableElements[0] || '火';
  const unfav1 = chart.unfavorableElements[0] || '水';
  const dm = `${chart.dayMaster}${chart.dayMasterWuxing}`;

  const uniqueFormationNames = Array.from(new Set(analysis.formations.map((f) => f.name)));

  // Summarize outer environment based on dominant outer piece
  const strongestOuter = [...outerPieces].sort((a, b) => b.value - a.value)[0] || center;
  const outerRole = PIECE_STORY_ROLES[strongestOuter.type];

  const cmp = analysis.gains > analysis.losses ? '>' : analysis.gains < analysis.losses ? '<' : '=';
  const balanceSummary = `收獲 ${analysis.gains} 分 ${cmp} 付出 ${analysis.losses} 分`;

  // Balance narrative woven with Bazi strength
  let balanceDrama = '';
  if (analysis.gains > analysis.losses) {
    balanceDrama = `從攻守算盤來看，這一格呈現「收獲 ${analysis.gains} > 付出 ${analysis.losses}」的順風態勢——搭配你${dm}（${chart.strength}）的底盤，這代表你只要敢主動出擊、別自己先退縮，你投入的心力都能實打實換回成果與回報。`;
  } else if (analysis.gains < analysis.losses) {
    balanceDrama = `但仙姑必須拉你一把：這一格出現了「付出 ${analysis.losses} > 收獲 ${analysis.gains}」的失衡警訊。翻成你日常的委屈就是——你明明出錢出力、扛得比誰都多，功勞或甜頭卻常常沒先落到你頭上；加上你八字「${chart.dominantTenGod}」的性格慣性，更容易在這種時候悶頭硬扛。`;
  } else {
    balanceDrama = `這一格落在「收獲 ${analysis.gains} = 付出 ${analysis.losses}」的精準平衡線上——老天爺對你非常公平，一分耕耘換一分實得，沒有天上掉下來的白吃午餐，但也絕不會白白辜負你的每一步累積。`;
  }

  // Synthesize formation stories (up to 3 unique formations so it's rich yet focused)
  const insights =
    uniqueFormationNames.length > 0
      ? uniqueFormationNames.slice(0, 3).map((fn) => getFormationInsight(fn, fav1, unfav1))
      : [getFormationInsight('default', fav1, unfav1)];

  const formationTagLine =
    uniqueFormationNames.length > 0
      ? `【${uniqueFormationNames.join(' × ')}】`
      : '【穩健蓄力局】';

  const storyParagraphs: string[] = [
    `${userName}，看你「${stage.title}」的棋面：中央由「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮，這與你八字「${dm}（${chart.strength}）× ${chart.dominantTenGod}」疊合在一起，直接照出你這段時期最真實的模樣——${centerRole.centerPersona}。而外圍由「${outerPieces.map((p) => p.character).join('、')}」環繞（其中以「${strongestOuter.character}」氣場最重），代表${outerRole.outerRole}。`,
    `${balanceDrama}`,
    ...insights.map((ins, i) =>
      i === 0
        ? `更關鍵的是，這格盤面直接觸發了 ${formationTagLine}——翻譯成你生活裡正在發生（或即將上演）的真實劇情：${ins.scene}`
        : `同時盤中還交織著另一層暗線：${ins.scene}`
    ),
  ];

  const warnings: string[] = [
    `【主棋「${center.character}」盲點】${centerRole.warning}。`,
    ...insights.map((ins) => ins.warning),
    `【八字忌神「${unfav1}」提醒】逢${unfav1}氣過旺的流年或高壓月份，特別容易放大上述盲點，切忌在情緒疲憊或賭氣時倉促做重大決定。`,
  ];

  const icebergBase = PIECE_ICEBERG[center.type];
  const icebergParagraphs: string[] = [
    `【水面下你沒說出口的真相】${icebergBase.hiddenFear}`,
  ];
  if (analysis.losses > analysis.gains) {
    icebergParagraphs.push(
      `更深一層來看，這格「付出 ${analysis.losses} > 收獲 ${analysis.gains}」疊加你八字「${dm} × ${chart.dominantTenGod}」，暴露出你潛意識裡的一個舊劇本——你總覺得「我必須扛得比別人多、表現得夠懂事，才配得上被留下或被重視」，結果反而讓身邊的人習慣了你的退讓。`
    );
  } else if (
    uniqueFormationNames.some(
      (n) => n.includes('消耗') || n.includes('鬱卒') || n.includes('困擾') || n.includes('黑傘')
    )
  ) {
    icebergParagraphs.push(
      `同時盤面裡的【${uniqueFormationNames.join('、')}】照出你心底的隱形防禦：真正卡住你的其實已經不是外面的環境，而是你對「失控、被否定或好運會突然消失」的深層不安，讓你手裡明明握著好牌卻不敢放心出招。`
    );
  } else {
    icebergParagraphs.push(
      `再對照你八字忌神「${unfav1}」的慣性，你這段時期最容易陷入的深層盲點，是「把別人的評價當成自己的方向盤」——明明心裡早有答案，卻因為顧慮太多而在原地消耗了最好的時機。`
    );
  }

  const remedies: string[] = [
    `【直破冰山心結】針對上面點出的「${center.character}」深層焦慮：${icebergBase.unlockStep}`,
    `【改寫舊劇本】${
      analysis.losses > analysis.gains
        ? `先斬斷「必須討好硬扛才配得上被看見」的念頭——從今天起把投入與回報講清楚，不再替沒回報的人情兜底。`
        : insights[0]?.remedy || centerRole.remedy
    }`,
    `【八字用神「${fav1}」調頻破局】主動往你的用神「${fav1}」方位、環境與人脈靠攏，把外圍「${strongestOuter.character}」的壓力轉化成替你開路的籌碼。`,
    `【14 天落地破局行動】${icebergBase.action14Days}`,
  ];

  return {
    formationTags: uniqueFormationNames,
    centerSummary: `${center.isRed ? '紅' : '黑'}${center.character}`,
    surroundSummary: outerPieces.map((p) => p.character).join('・'),
    storyParagraphs,
    warnings: Array.from(new Set(warnings)).slice(0, 4),
    icebergParagraphs,
    remedies: Array.from(new Set(remedies)).slice(0, 4),
    balanceSummary,
  };
}

// ==================== QUICK CHESS 3-LAYER DEEP READING ====================

export interface QuickChessDeepReading {
  situationHeadline: string;
  situationParagraphs: string[];
  icebergTitle: string;
  icebergParagraphs: string[];
  remedySteps: { stepLabel: string; text: string }[];
}

const PIECE_ICEBERG: Record<
  ChessPieceType,
  { hiddenFear: string; unlockStep: string; action14Days: string }
> = {
  general: {
    hiddenFear: '你表面在問「這件事會不會成」，其實冰山下真正折磨你的，是「害怕失去主導權、害怕做錯決定讓身邊的人看輕自己」。你太習慣一個人扛住整個場子，連脆弱都不敢露出來。',
    unlockStep: '先承認「這件事不需要你一個人硬撐到底」——把必須由你拍板的核心留著，其餘雜務與情緒包袱立刻放手，你的視野反而會瞬間清晰。',
    action14Days: '列出這件事裡「最關鍵的 1 個底線條件」，跟相關的人直接攤牌對齊，別再私下猜測對方心意。',
  },
  advisor: {
    hiddenFear: '你問的雖然是眼前選擇，但冰山下藏著的是「過度顧慮別人感受、總怕自己不夠周全而被人責怪」的深層緊繃。你一直在腦海裡反覆模擬最壞劇本，還沒出手就先把自己消耗光了。',
    unlockStep: '停止替還沒發生的事提前焦慮，也停止替別人的情緒買單——允許自己只做到 70 分就先推進，不完美依然值得被尊重。',
    action14Days: '把這件事的決定期限壓在 72 小時內，時間一到就照你內心第一個直覺走，別再回頭翻案。',
  },
  elephant: {
    hiddenFear: '你看似理性地來占這一卦，其實冰山下壓著一團「忍了很久卻一直沒說出口的委屈與不甘」。你不是不知道答案，你只是心裡還過不去那道情緒坎。',
    unlockStep: '先把「情緒」跟「局勢」分開處理：承認自己其實很在意、甚至有點委屈，把話講開或找出口釋放，別讓憋著的火氣替你做決定。',
    action14Days: '找一個不被打擾的晚上，把你對這件事最真實的顧慮寫成三句大白話，寫完你就知道該留還是該放。',
  },
  chariot: {
    hiddenFear: '你現在心裡其實已經急到想立刻衝了，冰山下真正推著你走的不是信心，而是「怕再慢一步就被淘汰、怕空等一場」的急躁感。',
    unlockStep: '先把油門收三分——真正贏大局的人不是衝最快的那個，而是看準暗礁再加速的那個；放慢半拍反而能避開冤枉路。',
    action14Days: '行動前先問一個立場客觀、敢說真話的旁觀者：「如果我是你，這步最大的盲點在哪？」聽完再出手。',
  },
  horse: {
    hiddenFear: '你腦中其實同時有兩三個念頭在打架，冰山下的真正卡點是「既想要 A 的安全感、又捨不得 B 的可能性」，加上心軟怕得罪人，結果把心力全分散掉了。',
    unlockStep: '承認「這個階段不能什麼都要」——主動放棄那個次要選項，把 100% 的火力收束回你最在意的主目標上。',
    action14Days: '未來兩週刻意拒絕至少一個「看起來不錯但會分心」的邀約或雜事，專心把這件事推進到下一個里程碑。',
  },
  cannon: {
    hiddenFear: '你內心其實對現狀已經很不安，冰山下藏著一股「好想快點翻盤、最好能有省力捷徑一次解決」的焦慮，反而讓你不敢踏實面對眼前的細碎步驟。',
    unlockStep: '放下「一夕翻盤」的幻想，改用「借力打力」——先盤點你手上已經有的人脈、資源與籌碼，找對能撐起你的「炮架」再出手。',
    action14Days: '主動聯繫一位在這個領域比你資深的人請教實務經驗，你缺的不是努力，是一個能幫你少走彎路的槓桿。',
  },
  soldier: {
    hiddenFear: '你一直在等一個「完全確定會成功」的訊號，冰山下真正困住你的是「把自己看太小、害怕一跨出去就沒有退路」的自我懷疑。',
    unlockStep: '別再把自己當成只能被動配合的小角色——你早就具備過河的實力，只是缺一個「先踏出第一步」的勇氣。',
    action14Days: '把這件事拆成一個今天就能完成、成本最低的小測試（發一封訊、約一次談、做一版草稿），先動起來，答案馬上浮現。',
  },
};

function detectQuestionTheme(topic: string): {
  themeLabel: string;
  gainContext: string;
  lossContext: string;
  balanceContext: string;
  practicalMove: string;
} {
  const t = topic.toLowerCase();
  if (t.includes('感') || t.includes('愛') || t.includes('他') || t.includes('她') || t.includes('復合') || t.includes('婚') || t.includes('曖昧') || t.includes('桃花') || t.includes('對象')) {
    return {
      themeLabel: '感情與關係',
      gainContext: '對方或這段關係其實對你釋出著正面引力，只要你不再刻意端著防備或反覆試探，關係有機會明顯往前推進。',
      lossContext: '你在這段關係裡投入的情緒、等待與遷就，明顯高過對方實際給你的回應——小心不知不覺淪為單方面消耗。',
      balanceContext: '這段關係目前處在「你給多少、對方回多少」的試探平衡期，還沒到徹底定案，接下來的互動方式會直接決定走向。',
      practicalMove: '把「猜對方怎麼想」改成「看對方實際做了什麼」——給出一次清楚的球，對方若接住就繼續，若閃躲就直接止損。',
    };
  }
  if (t.includes('工作') || t.includes('轉職') || t.includes('離職') || t.includes('事業') || t.includes('創業') || t.includes('公司') || t.includes('升') || t.includes('面試')) {
    return {
      themeLabel: '事業與職涯',
      gainContext: '這個職涯方向對你有利，你的實力與表現有機會被看見並換回實質舞台，適合主動爭取更高籌碼。',
      lossContext: '目前的處境容易讓你「扛最多的責、背最多的鍋，卻沒拿到對等的回報或尊重」，繼續用老方式硬撐只會更倦怠。',
      balanceContext: '目前這份工作或選項處於穩健但突破有限的狀態，適合邊累積作品與籌碼、邊佈局下一個跳板。',
      practicalMove: '先談清楚權責、資源與具體回報標準，不要只聽口頭畫大餅；手上握有備案與數據，你談判才有底氣。',
    };
  }
  if (t.includes('錢') || t.includes('財') || t.includes('投資') || t.includes('合作') || t.includes('買') || t.includes('賺') || t.includes('副業')) {
    return {
      themeLabel: '財運與合作',
      gainContext: '這筆機會具備實質進帳潛力，只要控好節奏、別在順風時貪心加碼，有機會穩穩把獲利放進口袋。',
      lossContext: '這件事暗藏漏財、隱性成本或「你出錢出力卻被別人分走利潤」的風險，千萬別因人情壓力或怕錯過而衝動簽字。',
      balanceContext: '投入與回報大致打平，屬於「練兵與累積口碑」的局，短期別期待暴利，長線看合作對象是否靠譜。',
      practicalMove: '所有金錢往來與分潤條件一律白紙黑字、先設好停損線；寧可少賺一點，也絕不把本金押在沒透明度的局上。',
    };
  }
  return {
    themeLabel: '眼前抉擇',
    gainContext: '整體局勢站在你這邊，只要看準方向果斷出手、別自己先退縮，這件事能替你換回實質收穫。',
    lossContext: '這件事目前對你是「付出大於回收」的消耗局，若不調整做法或設下界線，很容易忙到最後一場空。',
    balanceContext: '目前局面處於拉鋸與平衡點，沒有絕對的好壞，關鍵在於你接下來選擇主動破局還是被動等待。',
    practicalMove: '先釐清這件事「對你真正的好處是什麼」，把不必要的顧慮與人情壓力剝掉，照著最務實的路徑推進。',
  };
}

/**
 * Generates the 3-layer deep reading for Quick Chess Divination:
 * 1. 直斷現況 (directly tailored to the user's question + 5 pieces + score)
 * 2. 冰山下的問題 (subconscious root hidden beneath the surface question)
 * 3. 天心破解之法 (explicitly resolves the iceberg root + practical next steps)
 */
export function weaveQuickChessReading(
  topic: string,
  analysis: CrossAnalysis
): QuickChessDeepReading {
  const qLabel = topic.trim() || '你心中所問之事';
  const center = analysis.pieces[0];
  const left = analysis.pieces[1];
  const right = analysis.pieces[2];
  const up = analysis.pieces[3];
  const down = analysis.pieces[4];
  const centerRole = PIECE_STORY_ROLES[center.type];
  const icebergBase = PIECE_ICEBERG[center.type];
  const theme = detectQuestionTheme(qLabel);

  const uniqueFormations = Array.from(new Set(analysis.formations.map((f) => f.name)));
  const cmp = analysis.gains > analysis.losses ? '>' : analysis.gains < analysis.losses ? '<' : '=';

  const balanceLine =
    analysis.gains > analysis.losses
      ? theme.gainContext
      : analysis.gains < analysis.losses
      ? theme.lossContext
      : theme.balanceContext;

  const situationHeadline = `針對「${qLabel}」：中央「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮（收獲 ${analysis.gains} ${cmp} 付出 ${analysis.losses}）`;

  const situationParagraphs: string[] = [
    `針對你問的「${qLabel}」（${theme.themeLabel}），盤面中央落下「${center.isRed ? '紅' : '黑'}${center.character}」，直接點出你此刻在這件事裡的狀態——${centerRole.centerPersona}。`,
    `看你周圍的四顆棋：左右「${left.character}、${right.character}」代表眼前最直接影響你的人際與拉扯；上位「${up.character}」是外在大環境或關鍵人物的態度；下位「${down.character}」則是這件事暗中累積的根基與走向。整體算下來「收獲 ${analysis.gains} 分 ${cmp} 付出 ${analysis.losses} 分」——${balanceLine}`,
  ];

  // Add formation-specific situational sharpness if present
  if (uniqueFormations.length > 0) {
    const primaryInsight = getFormationInsight(uniqueFormations[0], '火', '水');
    situationParagraphs.push(
      `再加上本卦直接浮現【${uniqueFormations.join(' × ')}】的能量訊號：${primaryInsight.scene}`
    );
  }

  // Layer 2: 冰山下的真正問題
  const icebergParagraphs: string[] = [icebergBase.hiddenFear];

  if (analysis.losses > analysis.gains) {
    icebergParagraphs.push(
      `更扎心的一點是，這卦「付出（${analysis.losses}）大於收獲（${analysis.gains}）」揭露了你心底另一個沒說出口的信念——你潛意識裡總覺得「我必須再多忍一點、多給一點，才配得上被留住、被認可」，結果反而讓對方或環境把你的付出當成理所當然。`
    );
  } else if (uniqueFormations.some((n) => n.includes('消耗') || n.includes('鬱卒') || n.includes('困擾') || n.includes('黑傘'))) {
    icebergParagraphs.push(
      `同時盤面藏著明顯的「內耗與防禦暗流」：真正卡住你的其實已經不是外面有多難，而是你心裡對「失控、被否定、或好運會消失」的隱形恐懼，讓你明明手上有牌卻不敢好好打。`
    );
  } else if (uniqueFormations.some((n) => n.includes('分離') || n.includes('破壞') || n.includes('偏桃花'))) {
    icebergParagraphs.push(
      `盤面也照出你內心深處的矛盾：你明知道這件事裡有不對等的拉扯或雜音，卻因為放不下過去投入的沉沒成本，一直在「想走」跟「再給一次機會」之間反覆內耗。`
    );
  } else {
    icebergParagraphs.push(
      `這卦其實沒有致命死局，冰山下真正需要你正視的，是「你到底是在為自己真正想要的未來做選擇，還是只是在回應別人的期待？」想透這句，局立刻就開了。`
    );
  }

  // Layer 3: 破解之法（直接對準冰山下的問題！）
  const primaryRemedy =
    uniqueFormations.length > 0
      ? getFormationInsight(uniqueFormations[0], '火', '水').remedy
      : theme.practicalMove;

  const remedySteps = [
    {
      stepLabel: '第一步｜先破冰山下的心結',
      text: icebergBase.unlockStep,
    },
    {
      stepLabel: `第二步｜針對「${qLabel}」的實戰破解`,
      text: `${theme.practicalMove} ${primaryRemedy}`,
    },
    {
      stepLabel: '第三步｜未來 14 天立刻可做的破局行動',
      text: icebergBase.action14Days,
    },
  ];

  return {
    situationHeadline,
    situationParagraphs,
    icebergTitle: '冰山下的真正問題（你沒說出口的卡點）',
    icebergParagraphs,
    remedySteps,
  };
}
