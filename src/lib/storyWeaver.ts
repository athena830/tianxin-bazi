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
function getFormationInsight(
  formationName: string,
  favElement: Wuxing,
  unfavElement: Wuxing,
  domain: StoryDomain = 'essence'
): FormationActionInsight {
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
    if (domain === 'career') {
      return {
        scene: '你的事業與客戶場出現了極為難得的「正貴人頻率」——會遇到真正欣賞你專業、願意長期合作且講誠意的伯樂、主管或優質客戶。',
        warning: '別因為過度防備或不好意思主動提案，把原本願意挺你的關鍵合作方推到門外。',
        remedy: '主動把代表作與合作方案端上檯面，針對節奏穩、說到做到的合作對象深耕長期關係。',
      };
    }
    return {
      scene: '你的感情場出現了極為難得的「正緣頻率」——對方不是來玩票或消耗你的，而是真正能跟你談未來、講誠意、越相處越安心的人。',
      warning: '別因為過去受過傷就故意端著冷漠、反覆測試對方的底線，那只會把真心想靠近你的人推走。',
      remedy: '卸下一點點刺，用真誠換真誠；遇到節奏穩、說到做到的人，就給彼此一個認真經營的機會。',
    };
  }
  if (formationName.includes('偏桃花')) {
    if (domain === 'career') {
      return {
        scene: '這段職場或財運期容易出現「表面條件很誘人、其實風險與變數極高」的短線合作、副業邀約或高薪畫大餅機會。',
        warning: '千萬別被一時的口頭承諾沖昏頭，更別在還沒看清合約與現金流結構前就倉促投入資金或轉職。',
        remedy: '把界線畫清楚：只看白紙黑字與實際資源，三個月內看不到具體兌現條件的合作直接止損。',
      };
    }
    return {
      scene: '這段時期身邊容易出現「一眼就讓你心跳加速、卻怎麼也抓不穩」的高張力曖昧對象——吸引力極強，但也伴隨滿滿的拉扯與不確定。',
      warning: '千萬別被一時的激情沖昏頭，更別陷入「明知道他給不了承諾，卻還是捨不得放手」的內耗漩渦。',
      remedy: '把界線畫清楚：看行動不聽情話，三個月內不願給你明確定位與尊重的人，直接果斷止損，別把正緣的位子讓給過客。',
    };
  }
  if (formationName.includes('分離格')) {
    if (domain === 'career') {
      return {
        scene: '職場與合作上出現「各走各的路」的訊號——你和團隊、主管或合夥人明明都想把事做好，卻因為理念與權責認知不同而越做越疏離。',
        warning: '最容易出事的是「悶頭各做各的、不把分工與分潤講白」，最後累積成難以挽回的拆夥或離職導火線。',
        remedy: '把期待與權責直接寫成書面共識；若核心目標已明顯背道而馳，提早佈局轉型反而能全身而退。',
      };
    }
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
export type StoryDomain = 'essence' | 'career' | 'love' | 'destiny';

const DOMAIN_ICEBERG: Record<
  StoryDomain,
  Record<ChessPieceType, { root: string; unlock: string; action: string }>
> = {
  essence: {
    general: {
      root: '你總把「扛得住」當成自己唯一的價值證明，冰山下藏著「只要我一示弱，就沒有人會尊重我」的孤傲恐懼。',
      unlock: '練習在信任的人面前說一次「我今天其實很累」，把盔甲卸下來三分鐘，你會發現真正愛你的人不會因此離開。',
      action: '這週刻意把一件原本打算自己硬扛的雜事交給別人處理，感受「不當超人世界也不會塌」。',
    },
    advisor: {
      root: '你在人群裡總是當最周到、最不會出錯的那個人，冰山下其實藏著「只要我讓別人失望，我就會被討厭」的討好型緊繃。',
      unlock: '把「別人滿不滿意」從你的第一順位拿掉，練習把「我舒不舒服」放回人生的圓心。',
      action: '未來 7 天至少溫和但堅定地拒絕一次你其實不想答應的請託，不找藉口、不內疚。',
    },
    elephant: {
      root: '你把所有委屈跟怒氣都鎖在穩重的外表底下，冰山下真正快把你壓垮的，是「覺得說了也沒人真懂」的深層無力感。',
      unlock: '停止假裝雲淡風輕——承認自己會痛、會生氣，情緒被看見的那一刻，內耗就會立刻掉一半。',
      action: '找一個安靜的晚上把心裡最堵的三件事寫下來，寫完直接撕掉或封存，幫情緒清倉。',
    },
    chariot: {
      root: '你習慣用「不斷往前衝、把行程塞滿」來維持掌控感，冰山下其實怕的是「一旦停下來，就得面對內心的空虛與迷茫」。',
      unlock: '給自己留出不追求效率的空白時間，慢下來不是退步，是讓靈魂追上你的腳步。',
      action: '本週排定 2 小時完全不碰工作與進度的獨處放空，單純去散步或喝杯好茶。',
    },
    horse: {
      root: '你外表看起來靈活灑脫、什麼都能聊，冰山下其實藏著「怕被看穿真實脆弱、所以總用幽默和忙碌保持距離」的防禦。',
      unlock: '不必在每個場合都當炒熱氣氛的人，允許自己在少數真正懂你的人面前安靜做自己。',
      action: '約一位最信任的朋友深聊一次近況，這次不講笑話帶過，只說你心裡最真實的感受。',
    },
    cannon: {
      root: '你腦袋轉得極快、總能一眼看穿局勢，但冰山下藏著「因為太早看懂人性算計，反而很難真正相信世界善意」的孤立感。',
      unlock: '防人之心留三分就夠，把剩下的七分留給願意真誠待你的人，別讓過度防備把好運擋在門外。',
      action: '主動對一位平常默默幫過你的人表達具體感謝，重新打開正向能量循環。',
    },
    soldier: {
      root: '你明明比多數人踏實耐打，冰山下卻總有個聲音在貶低自己「我還不夠格、還差得遠」，讓你習慣把舞台讓給別人。',
      unlock: '別再把自己縮在角落！你過去一步步走出來的底氣，早就足夠撐起更大的位置。',
      action: '寫下過去一年你靠自己熬過的三件難事，每天看一眼，把不配得感徹底清掉。',
    },
  },
  career: {
    general: {
      root: '職場上你最怕的不是辛苦，而是「明明我扛了最大責任，決策權跟功勞卻被別人拿走」——冰山下藏著對權力不對等的強烈不甘。',
      unlock: '別再只當默默救火的無名英雄！把你的戰果數據化、主動站上匯報檯面，讓你的不可替代性被看見。',
      action: '這兩週整理一份「你的核心產出與商業貢獻清單」，下次談升遷、分潤或合作直接拿出來談籌碼。',
    },
    advisor: {
      root: '在金錢與事業上，你冰山下最深的是「不敢大膽開價、怕要價太高會把客戶或老闆嚇跑」的價值感焦慮，結果老是做多拿少。',
      unlock: '你的專業值多少錢，是市場給的，不是你委屈打折換來的——停止用廉價配合去換安全感。',
      action: '針對下一個專案或報價，勇敢把條件提高 15–20% 或明確加上超時／修改範圍條款。',
    },
    elephant: {
      root: '你對跳脫現狀其實充滿恐懼，冰山下藏著「萬一換了跑道、失去穩定收入怎麼辦？」的生存焦慮，讓你忍著不開心卻遲遲不敢動。',
      unlock: '安全感不是靠死守一份消耗你的工作換來的，而是靠「帶著現金儲備＋第二技能」走出來的。',
      action: '先存出 6 個月緊急預備金，同時每週撥 4 小時打磨可獨立變現的副業或作品集。',
    },
    chariot: {
      root: '你在賺錢上容易陷入「越急著證明自己、越容易衝動押錯局」的循環，冰山下其實是「怕落後同齡人」的焦慮在逼你狂奔。',
      unlock: '把投資與轉職節奏放慢一拍——只做「看得懂、退路清楚」的局，少踩一次大坑比多賺三次小錢更重要。',
      action: '幫自己立一條鐵律：任何超過月薪兩倍的投資或合夥決定，強制冷靜 7 天再簽字。',
    },
    horse: {
      root: '你眼裡到處都是商機，冰山下真正讓你賺不到大錢的，是「怕押錯寶所以到處淺嚐輒止」，結果每條路都做到七分就換跑道。',
      unlock: '財富來自「單點打穿的複利」，而不是同時開五個副業——砍掉雜枝，把火力全壓在回報最高的主幹。',
      action: '列出手上所有想做的賺錢計畫，只圈出 ROI 最高的 1 個深耕 90 天，其餘全部暫停。',
    },
    cannon: {
      root: '你內心常想找「能一次翻身的大機會」，冰山下藏著對「日復一日慢慢累積」的不耐煩，反而容易在急躁時被高報酬話術吸引。',
      unlock: '把聰明用在「借勢與槓桿（好平台、好合夥人、內容放大）」，而不是賭運氣走偏門。',
      action: '盤點你身邊三位資源最強的職場前輩或合作方，主動約一次深聊尋找可互利的合作切口。',
    },
    soldier: {
      root: '你總是默默把最累的執行做完，冰山下卻藏著「覺得只要夠努力，老闆／市場就會自動給我加薪」的天真期待，結果年復一年被當成好用又便宜的工具人。',
      unlock: '財富不會自動獎勵只會低頭苦幹的人，它獎勵「會把成果換成談判籌碼」的人。',
      action: '這個月主動約主管或關鍵客戶對齊「接下來半年的具體加薪／分紅目標」，把規則講在明處。',
    },
  },
  love: {
    general: {
      root: '在親密關係裡，你冰山下最深的是「害怕一旦交出真心就會被對方拿捏、失去尊嚴」，所以就算愛得要死，表面也要端著高傲與主導權。',
      unlock: '感情不是爭輸贏的戰場——偶爾主動示弱、說一句「我其實很需要你」，不會讓你掉價，反而會讓對的人更想疼你。',
      action: '下次跟重要對象意見不合時，先停掉說教與冷臉，改用「我剛剛其實有點受傷」開頭溝通。',
    },
    advisor: {
      root: '你在感情裡最大的冰山是「總覺得自己要夠體貼、夠不麻煩，對方才會一直愛我」，結果不知不覺把委屈全吞下去，把自己活成對方背後的保母。',
      unlock: '真正愛你的人，愛的是真實有脾氣的你，而不是一個永遠委屈配合的乖寶寶——把討好收起來，關係才會回溫。',
      action: '這週練習直接說出一個你對另一半或曖昧對象的小期待，不再拐彎抹角等對方猜。',
    },
    elephant: {
      root: '你心裡其實還留著過去受過傷的影子，冰山下藏著「怕重蹈覆轍，所以只要對方有一點風吹草動，就先在心裡宣判死刑」的防禦機制。',
      unlock: '別拿前任或過去的傷口，去懲罰眼前想認真對待你的人——把「當下事實」和「腦中恐懼」分開看。',
      action: '當你又開始胡思亂想時，直接問對方一句確認事實，不再一個人在腦海裡演完整場分手戲。',
    },
    chariot: {
      root: '你在愛裡常因為「太快全情投入、想立刻要一個確定答案」，冰山下藏著的是「極度害怕空等與不確定感」的焦躁，反而把慢熱的正緣嚇退。',
      unlock: '把節奏放慢三分：先觀察對方三個月的實際行動再交出全部真心，好的緣分經得起時間檢驗。',
      action: '給自己設下「看行動不聽情話」檢核表——對方說了什麼不計分，實際為你做到什麼才算數。',
    },
    horse: {
      root: '你表面上桃花不斷、好像隨時都能抽身，冰山下其實藏著「害怕真正安定下來後會被綁死或看穿不完美」的承諾逃避。',
      unlock: '真正的親密不是失去自由，而是找到一個能陪你一起看世界、又讓你安心做自己的隊友。',
      action: '誠實問自己：現在這段關係裡，你是在逃避寂寞，還是真心想跟這個人走長遠？寫下答案就不再迷惘。',
    },
    cannon: {
      root: '你很容易被「高張力、若即若離、有點危險又迷人」的對象吸引，冰山下藏著的是「把情緒起伏當成心動、把平淡安穩誤以為不夠愛」的舊習慣。',
      unlock: '讓你整天焦慮猜心的不是真愛，只是腎上腺素——把注意力轉向情緒穩定、說到做到的對象，你才會真正幸福。',
      action: '立刻清點手機裡只會半夜找你、卻從不給明確定位的曖昧對象，把精力從消耗局抽回來。',
    },
    soldier: {
      root: '你在感情裡總習慣先默默付出、等對方回頭看你，冰山下其實藏著「覺得自己不夠耀眼，只能靠死心塌地去換一份偏愛」的不安全感。',
      unlock: '你不需要靠卑微去留住任何人！當你把時間投資在讓自己變美、變強、變開心時，對的人會主動追著你跑。',
      action: '把原本花在等對方回訊息的時間，拿去安排一件只為了取悅自己的約會或課程。',
    },
  },
  destiny: {
    general: {
      root: '走到人生中後半場，你冰山下最難放下的執念是「什麼事都想提前算準、握在手裡」，只要局勢不照劇本走就焦慮到睡不好。',
      unlock: '後半生最高級的智慧是「盡人事後敢交給天」——抓大放小，該給子女、夥伴或時間處理的事，就放心鬆手。',
      action: '盤點生活中讓你最操心的三件事，主動放下其中一件「其實不管也不會怎樣」的控制欲。',
    },
    advisor: {
      root: '前半生你花太多力氣在照顧家庭、顧全所有人的體面，冰山下藏著一句沒說出口的嘆息：「那什麼時候才輪到我為自己活一次？」',
      unlock: '從現在起，你的人生清單第一名必須寫上你自己的名字——好好疼自己不是自私，是後半生開運的起點。',
      action: '替今年安排一趟完全照自己心意走的旅行或進修，不遷就任何人的行程表。',
    },
    elephant: {
      root: '你把太多過去的遺憾、舊人情與未完的執念堆在心底，冰山下背著過重的歷史行李，讓身體與運勢都顯得沉重。',
      unlock: '舊的不斷，新的不來——學會替過去辦一場心裡的告別式，輕裝上陣，後半生反而越走越順。',
      action: '這個週末徹底整理房間與舊物，把三件早已不用卻一直捨不得丟的物品斷捨離。',
    },
    chariot: {
      root: '你前半生習慣了高壓衝刺，冰山下其實藏著「如果不繼續拚、不繼續證明自己，我就沒價值了」的停不下來恐懼，容易把身體透支。',
      unlock: '人生下半場比的不是誰跑最快，而是誰「健康、有錢又有餘裕」——把拚命轉成養生與資產複利。',
      action: '立刻排定年度完整健康檢查與固定運動節奏，把身體當成你後半生最值錢的資產來顧。',
    },
    horse: {
      root: '面對時代變化與年齡增長，你冰山下藏著「怕自己跟不上、怕被新世界淘汰」的隱形不安，反而讓心一直漂泊定不下來。',
      unlock: '你的閱歷與跨界整合力是年輕人拿錢都買不到的護城河——把過往經驗沉澱成屬於自己的系統與口碑。',
      action: '挑一個你最有累積的領域，開始記錄你的方法論或建立固定交流圈，讓經驗替你持續生財。',
    },
    cannon: {
      root: '你總覺得「下一個大轉折還沒來、現在還不是最滿意的狀態」，冰山下藏著對當下不夠滿足的漂浮感，錯過了眼前正在發生的福氣。',
      unlock: '後半生的好運往往藏在「把當下過得有滋味」裡——心一安定，該來的貴人與大運自然準時敲門。',
      action: '每天睡前記下三件今天順利或值得感謝的小事，連續 21 天重塑你的好運磁場。',
    },
    soldier: {
      root: '你習慣把好日子推到「等以後存夠錢、等小孩長大、等忙完這陣子」，冰山下藏著「不敢現在就享福」的匱乏慣性。',
      unlock: '福氣是用出來的，不是等到走不動才用的——在穩健理財的同時，大方享受你應得的生活質感。',
      action: '從本月起每個月提撥一筆「純享樂基金」，規定自己一定要花在讓身心愉悅的體驗上。',
    },
  },
};

export function weaveStageStory(
  stage: ChessLifeStage,
  chart: BaziChart,
  userName: string,
  domain: StoryDomain = 'essence'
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
  const balanceSummary = `收穫 ${analysis.gains} 分 ${cmp} 付出 ${analysis.losses} 分`;

  // Balance narrative woven with Bazi strength
  let balanceDrama = '';
  if (analysis.gains > analysis.losses) {
    balanceDrama = `從攻守算盤來看，這一格呈現「收穫 ${analysis.gains} > 付出 ${analysis.losses}」（我方吃敵棋計收穫、被吃計付出）的順風態勢——搭配你${dm}（${chart.strength}）的底盤，代表只要主動出擊、不先自我退縮，投入的心力都能實打實換回成果與回報。`;
  } else if (analysis.gains < analysis.losses) {
    balanceDrama = `但仙姑必須拉你一把：這一格出現了「付出 ${analysis.losses} > 收穫 ${analysis.gains}」（被敵棋牽制分數高於我方進攻分數）的失衡警訊。翻成你日常的委屈就是——你明明出錢出力、扛得比誰都多，功勞或甜頭卻常常沒先落到你頭上；加上你八字「${chart.dominantTenGod}」的性格慣性，更容易在這種時候悶頭硬扛。`;
  } else {
    balanceDrama = `這一格落在「收穫 ${analysis.gains} = 付出 ${analysis.losses}」的精準平衡線上——一分耕耘換一分實得，沒有天上掉下來的白吃午餐，但也絕不會白白辜負你的每一步累積。`;
  }

  // Synthesize formation stories (up to 3 unique formations so it's rich yet focused)
  const insights =
    uniqueFormationNames.length > 0
      ? uniqueFormationNames.slice(0, 3).map((fn) => getFormationInsight(fn, fav1, unfav1, domain))
      : [getFormationInsight('default', fav1, unfav1, domain)];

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

  const domainIceberg = DOMAIN_ICEBERG[domain][center.type];
  const domainLabelMap: Record<StoryDomain, string> = {
    essence: '性格與自我底牌',
    career: '事業與金錢格局',
    love: '感情與親密關係',
    destiny: '後半生大局與放下',
  };

  const icebergParagraphs: string[] = [
    `【${domainLabelMap[domain]}・水面下沒說出口的真相】${domainIceberg.root}`,
  ];
  if (analysis.losses > analysis.gains) {
    icebergParagraphs.push(
      `再加上這格呈現「付出 ${analysis.losses} > 收穫 ${analysis.gains}」，疊合你八字「${dm} × ${chart.dominantTenGod}」，正好印證你在「${domainLabelMap[domain]}」裡常陷入過度承擔卻不甘心的暗流。`
    );
  } else if (
    uniqueFormationNames.some(
      (n) => n.includes('消耗') || n.includes('鬱卒') || n.includes('困擾') || n.includes('黑傘')
    )
  ) {
    icebergParagraphs.push(
      `同時盤面裡的【${uniqueFormationNames.join('、')}】提醒你：在「${domainLabelMap[domain]}」這條線上，真正耗掉你精力的不是外在難度，而是你心底對失控或不被認可的隱形緊繃。`
    );
  } else {
    icebergParagraphs.push(
      `對照你八字忌神「${unfav1}」的慣性，你在「${domainLabelMap[domain]}」上最需要戒掉的，是太容易被外界聲音干擾而懷疑自己原本看準的方向。`
    );
  }

  const remedies: string[] = [
    `【直破冰山心結】針對上面點出的「${domainLabelMap[domain]}」深層卡點：${domainIceberg.unlock}`,
    `【對症改寫劇本】${
      analysis.losses > analysis.gains
        ? `針對這格「付出大於收穫」的失衡，先替自己劃出明確底線與回報標準，不再為沒有回音的人事繼續透支。`
        : insights[0]?.remedy || centerRole.remedy
    }`,
    `【八字用神「${fav1}」調頻破局】在「${domainLabelMap[domain]}」的關鍵選擇上，優先往喜用神「${fav1}」對應的環境、節奏與人脈靠攏，把外圍「${strongestOuter.character}」的張力轉成助力。`,
    `【立刻可做的落地破局】${domainIceberg.action}`,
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
function extractTimeCue(topic: string): string {
  const nowYear = new Date().getFullYear();
  if (topic.includes('明年')) return `明年（${nowYear + 1} 年）`;
  if (topic.includes('今年')) return `今年（${nowYear} 年）`;
  if (topic.includes('下半年')) return '今年下半年';
  if (topic.includes('上半年')) return '上半年';
  if (topic.includes('下個月') || topic.includes('下月')) return '下個月';
  if (topic.includes('三個月') || topic.includes('3個月') || topic.includes('3 個月')) return '未來三個月內';
  if (topic.includes('半年')) return '未來半年內';
  if (topic.includes('年底')) return '今年底前';
  return '接下來這個階段';
}

function buildDirectVerdict(
  topic: string,
  analysis: CrossAnalysis,
  themeLabel: string,
  uniqueFormations: string[]
): { headline: string; firstParagraph: string } {
  const timeCue = extractTimeCue(topic);
  const qClean = topic.trim() || '你心中所問之事';
  const hasPositiveForm = uniqueFormations.some(
    (f) =>
      f.includes('勝利') ||
      f.includes('事業') ||
      f.includes('富貴') ||
      f.includes('天助') ||
      f.includes('紅傘') ||
      f.includes('同心') ||
      f.includes('正桃花')
  );
  const hasCautionForm = uniqueFormations.some(
    (f) =>
      f.includes('破壞') ||
      f.includes('分離') ||
      f.includes('消耗') ||
      f.includes('鬱卒') ||
      f.includes('困擾')
  );

  let verdictTag = '';
  let timingCondition = '';
  if (analysis.gains > analysis.losses && !hasCautionForm) {
    verdictTag = '適合推進・順勢可行';
    timingCondition = `${timeCue}整體對你有利（收穫 ${analysis.gains} > 付出 ${analysis.losses}），適合主動出擊；關鍵條件是「先談清具體待遇／權責與退路」，一旦條件達標就果斷執行，不必再觀望。`;
  } else if (analysis.gains > analysis.losses || hasPositiveForm) {
    verdictTag = '有條件適合・先穩再動';
    timingCondition = `${timeCue}有機會轉好，但盤面同時藏有變數（收穫 ${analysis.gains} vs 付出 ${analysis.losses}）；建議不要衝動裸辭或一次押滿，等手上握有具體備案、明確承諾或到${timeCue}中後段條件成熟再出手，勝率最高。`;
  } else if (analysis.losses > analysis.gains) {
    verdictTag = '現階段不建議盲動・先止損備籌碼';
    timingCondition = `${timeCue}若直接硬衝，容易出現「付出 ${analysis.losses} 大於收穫 ${analysis.gains}」的白忙與消耗；判斷標準是「新選項是否能給出比現狀高 20% 以上的實質回報與界線」，若還沒看到這組條件，先按兵不動、把實力與退路備齊再換局。`;
  } else {
    verdictTag = '持平可觀望・看條件決定';
    timingCondition = `${timeCue}屬於「收穫 ${analysis.gains} = 付出 ${analysis.losses}」的平盤局，換與不換差異不在運氣，而在你談到的條件；建議先進行小規模試水溫（面試／試談／比價），有明顯升級再動，平換就不必多此一舉。`;
  }

  return {
    headline: `【直接結論】${timeCue}「${qClean}」：${verdictTag}`,
    firstParagraph: `【一句話直斷】針對你問的「${qClean}」（${themeLabel}），仙姑直接給結論：${verdictTag}。${timingCondition}`,
  };
}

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
  const domainForTheme: StoryDomain =
    theme.themeLabel === '事業與職涯'
      ? 'career'
      : theme.themeLabel === '感情與關係'
      ? 'love'
      : 'essence';

  const balanceLine =
    analysis.gains > analysis.losses
      ? theme.gainContext
      : analysis.gains < analysis.losses
      ? theme.lossContext
      : theme.balanceContext;

  const direct = buildDirectVerdict(qLabel, analysis, theme.themeLabel, uniqueFormations);
  const situationHeadline = direct.headline;

  const situationParagraphs: string[] = [
    direct.firstParagraph,
    `【棋局理由】中央由「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮，照出你面對這件事的核心狀態——${centerRole.centerPersona}。左右「${left.character}、${right.character}」是眼前直接牽動你的人際與協商，上位「${up.character}」代表大環境與決策方態度，下位「${down.character}」代表你手上的底氣與後路；整體「收穫 ${analysis.gains} 分 ${cmp} 付出 ${analysis.losses} 分」——${balanceLine}`,
  ];

  // Add formation-specific situational sharpness if present
  if (uniqueFormations.length > 0) {
    const primaryInsight = getFormationInsight(uniqueFormations[0], '火', '水', domainForTheme);
    situationParagraphs.push(
      `再加上本卦浮現【${uniqueFormations.join(' × ')}】的能量訊號：${primaryInsight.scene}`
    );
  }

  // Layer 2: 冰山下的真正問題
  const icebergParagraphs: string[] = [icebergBase.hiddenFear];

  if (analysis.losses > analysis.gains) {
    icebergParagraphs.push(
      `更扎心的一點是，這卦「付出（${analysis.losses}）大於收穫（${analysis.gains}）」揭露了你心底另一個沒說出口的信念——你潛意識裡總覺得「我必須再多忍一點、多給一點，才配得上被留住、被認可」，結果反而讓對方或環境把你的付出當成理所當然。`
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
      ? getFormationInsight(uniqueFormations[0], '火', '水', domainForTheme).remedy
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
