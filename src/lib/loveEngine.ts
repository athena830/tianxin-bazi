import type { BaziChart, BirthInput } from '../types/bazi';
import {
  analyzeFivePieceCross,
  type ChessPiece,
  type CrossAnalysis,
} from './chessEngine';

export interface LoveSectionBlock {
  id: 'style' | 'soulmate' | 'timing' | 'pitfalls' | 'actions';
  badge: string;
  title: string;
  bannerLine1: string;
  bannerLine2: string;
  angelSays: string;
  devilSays: string;
  chartSays: string;
  highlights: string[];
}

export interface LovePreviewResult {
  ownerName: string;
  dayMasterLabel: string;
  spousePalaceZhi: string;
  traitBannerLine1: string;
  traitBannerLine2: string;
  angelSays: string;
  devilSays: string;
  vagueYearWindow: string;
  vagueTimingNote: string;
}

export interface LoveFullReadingResult {
  preview: LovePreviewResult;
  peachAnalysis: CrossAnalysis;
  peachFormationSummary: string;
  overviewNarrative: string;
  peachSlotNotes: Array<{ slot: string; piece: string; meaning: string }>;
  sections: LoveSectionBlock[];
}

interface DayMasterLoveProfile {
  banner1: string;
  banner2: string;
  angelStyle: string;
  devilStyle: string;
  loveStyle: string;
  attractedTo: string;
  soulmatePersonality: string;
  soulmateCareers: string;
  meetingScenes: string;
  pitfallAngel: string;
  pitfallDevil: string;
  pitfallDetail: string;
  avoidType: string;
  actions: [string, string, string];
  bestMonths: string;
}

const DAY_MASTER_LOVE_MAP: Record<string, DayMasterLoveProfile> = {
  甲: {
    banner1: '愛上了就想撐起一把傘',
    banner2: '別忘了你也需要被接住',
    angelStyle: '你不是太認真，你是真的願意把一個人放進未來規劃裡。',
    devilStyle: '但先別急著幫他擋風遮雨，看看他有沒有先幫你撐過一次傘。',
    loveStyle:
      '甲木日主的你在感情裡有很強的責任感與保護欲，一旦認定對方，就會自然把對方放進人生藍圖裡照顧。你不太擅長拐彎抹角，喜歡直白、有擔當的互動。',
    attractedTo: '容易被眼神清澈、懂得欣賞你的付出、且能給你情緒安穩感的人吸引。',
    soulmatePersonality: '溫和有分寸、能接住你的理想與倔強，在你需要喘息時安靜陪在你身邊。',
    soulmateCareers: '教育顧問、設計美學、文字企劃、心理陪伴、醫療照護或穩健型專業管理。',
    meetingScenes: '進修課程、朋友聚會裡聊得來的那一位、或是工作跨部門合作時自然熟起來。',
    pitfallAngel: '你總是先體諒別人，覺得自己多扛一點沒關係。',
    pitfallDevil: '扛久了對方會把你的好當理所當然，醒醒吧，戀愛不是單人負重訓練。',
    pitfallDetail: '容易因為「不想讓對方為難」而把委屈吞進肚子裡，等到累積太滿才一次爆發。',
    avoidType: '只會口頭畫大餅、遇事習慣推託、或把你的體貼視為理所當然的人。',
    actions: [
      '練習在曖昧或相處初期，把一個小小的真實需求說出口，觀察對方如何回應。',
      '每個月留半天給自己參加一個新興趣或線下活動，讓自然認識人的機會多起來。',
      '遇到讓你一直內耗的互動，給自己設 2 週觀察期，不再無限幫對方找藉口。',
    ],
    bestMonths: '農曆二月（卯月）、五月（午月）、十月（亥月）前後',
  },
  乙: {
    banner1: '溫柔是你的天賦',
    banner2: '界線是你的底氣',
    angelStyle: '你不是太黏，你只是認真起來就全心全意，想把所有溫柔都給他。',
    devilStyle: '但全心全意之前，先看他有沒有把你放在心上，別把溫柔浪費在已讀不回上。',
    loveStyle:
      '乙木日主的你細膩、善解人意，總能第一時間察覺對方情緒的微妙變化。你在愛裡像會順著陽光生長的藤蔓，願意為了關係調整自己，但也因此特別容易受對方態度起伏影響。',
    attractedTo: '容易被陽光開朗、有主見、說話帶著篤定感、能給你方向感的人吸引。',
    soulmatePersonality: '情緒穩定、說話算話、懂得回應你的細膩，不會讓你一直猜來猜去。',
    soulmateCareers: '科技工程、建築空間、品牌營運、金融規劃、或需要條理與穩定執行力的領域。',
    meetingScenes: '咖啡廳或展覽空間、共同興趣社團、熟人介紹的輕鬆飯局。',
    pitfallAngel: '你總覺得只要再溫柔一點、再等等，他總有一天會懂你的好。',
    pitfallDevil: '醒醒吧，真正懂你的人不用你委屈求全，一直猜心只會把你耗乾。',
    pitfallDetail: '容易陷入「過度解讀對方一句話」的內耗循環，或在對方忽冷忽熱時反覆懷疑自己。',
    avoidType: '情緒反覆、曖昧不明、只在寂寞時才出現找你聊心事的人。',
    actions: [
      '把「對方主動找你的頻率」與「說到做到的次數」當作觀察指標，不只看當下甜言蜜語。',
      '維持每週至少一次與閨蜜或好友見面，讓生活重心保持多元與自在。',
      '練習直接表達偏好（想吃什麼、想去哪），讓真正適合你的人有機會照顧你。',
    ],
    bestMonths: '農曆正月（寅月）、四月（巳月）、九月（戌月）前後',
  },
  丙: {
    banner1: '你的熱情能照亮別人',
    banner2: '也要留給懂得珍惜的光',
    angelStyle: '你愛得坦蕩又熱烈，和他在一起時整個世界好像都在發光。',
    devilStyle: '但太陽不能只單方面燃燒，如果他只會蹭你的溫度卻不回暖，記得收光。',
    loveStyle:
      '丙火日主的你真誠直率、感染力強，喜歡一個人藏都藏不住，會想把有趣的事第一時間分享給對方。你最在意的是兩個人相處起來開不開心、有沒有火花。',
    attractedTo: '容易被沉穩內斂、有神秘感、或是某個專業領域特別厲害的人吸引。',
    soulmatePersonality: '外冷內熱或細水長流型，欣賞你的爽朗，也懂得在你累的時候把你拉回懷裡休息。',
    soulmateCareers: '數據分析、法務財務、攝影創作、數位產品、或深耕專業技術的職人。',
    meetingScenes: '旅行途中、熱鬧的聚會活動、或是透過社群分享共同話題聊開。',
    pitfallAngel: '你覺得心動就要勇敢衝，錯過了多可惜。',
    pitfallDevil: '剛認識就濾鏡開滿、全速投入，結果對方根本還在慢慢看，醒醒吧！',
    pitfallDetail: '容易因為一時強烈心動而忽略相處節奏與生活習慣的落差，前期投入過快導致後期失落。',
    avoidType: '只享受你的熱情照顧、卻從不主動規劃約會或逃避承諾的人。',
    actions: [
      '剛認識新對象時，刻意把聊天與見面節奏放慢三成，給彼此至少 1 個月的真實相處觀察。',
      '觀察對方在「意見不同」時的溝通方式，這比熱戀期的浪漫更代表長久品質。',
      '把一部分熱情投向自己的創作、運動或工作目標，你的自信本身就是最強桃花磁場。',
    ],
    bestMonths: '農曆二月（卯月）、八月（酉月）、十一月（子月）前後',
  },
  丁: {
    banner1: '你想要的不是轟轟烈烈',
    banner2: '是一盞始終為你亮著的燈',
    angelStyle: '你記得他隨口說過的小事，因為你在乎的從來都是細節裡的偏愛。',
    devilStyle: '但你也檢查看看，他記不記得你討厭吃什麼？別只顧著當他的暖爐。',
    loveStyle:
      '丁火日主的你內心細膩深情，表面看起來冷靜禮貌，真正動心後卻非常專一。你很看重靈魂共鳴與安全感，比起浮誇承諾，更在意對方有沒有把你放在日常細節裡。',
    attractedTo: '容易被氣質溫潤、談吐有深度、懂得傾聽且尊重你步調的人吸引。',
    soulmatePersonality: '真誠踏實、懂得回應你的小劇場，願意花時間陪你聊深夜心事。',
    soulmateCareers: '文化出版、藝文策展、醫護健康、研發顧問、或重視細節品質的專業工作者。',
    meetingScenes: '安靜的書店／咖啡館、深度學習工作坊、或朋友小圈子裡慢慢聊熟的對象。',
    pitfallAngel: '你只是怕太直接會嚇到對方，所以把在意都藏在心裡。',
    pitfallDevil: '你什麼都不說，又期待他自己猜中，猜不中就暗自扣分，這樣誰接得住啦！',
    pitfallDetail: '容易把心事往心裡壓，明明在意卻裝作無所謂，久了讓對方誤以為你不需要他。',
    avoidType: '粗心敷衍、經常失聯消失、或喜歡用冷戰處理衝突的人。',
    actions: [
      '練習用溫和的「我訊息」說出感受，例如「你提早跟我說一聲，我會比較安心」。',
      '別只靠文字訊息談戀愛，多安排輕鬆的面對面散步或喝咖啡，真實互動最能看清一個人。',
      '睡前把胡思亂想寫在備忘錄裡隔天再看，避免在深夜情緒低點做感情決定。',
    ],
    bestMonths: '農曆正月（寅月）、七月（申月）、十月（亥月）前後',
  },
  戊: {
    banner1: '你習慣當最穩的靠山',
    banner2: '但對的人會讓你放心靠著',
    angelStyle: '你不輕易說愛，但只要點頭了，就是打算好好走很久的那種人。',
    devilStyle: '慢熟沒關係，但別因為習慣了就委屈將就，不合適的鞋穿再久還是會磨腳。',
    loveStyle:
      '戊土日主的你沉穩可靠、重信用，談感情走務實長遠路線。你不會隨便暈船，會默默觀察對方的人品與生活態度；一旦信任建立，就是非常專一且有安全感的伴侶。',
    attractedTo: '容易被真誠自然、有生活情調、能帶你看見世界不同風景的人吸引。',
    soulmatePersonality: '開朗好相處、懂得欣賞你的穩重，同時能為平淡日常帶來笑聲與溫度。',
    soulmateCareers: '餐飲美學、旅遊企劃、行銷公關、教育培訓、或需要親和力與創意的領域。',
    meetingScenes: '職場往來、家族或長輩／好友牽線、戶外踏青或美食聚會。',
    pitfallAngel: '你覺得兩個人在一起，本來就需要多一點耐心磨合。',
    pitfallDevil: '磨合是雙向的，只有你在退讓那叫忍耐，別把固執用錯地方。',
    pitfallDetail: '容易因為念舊或怕麻煩，在一段已經停滯的關係裡停留太久，錯過更合適的風景。',
    avoidType: '只看重物質條件、把你的付出當提款機、或完全不尊重你生活節奏的人。',
    actions: [
      '遇到有好感的對象時，主動多跨出半步（例如邀約吃頓飯），別讓對方以為你沒興趣。',
      '偶爾打破固定生活路線，參加一次朋友的新圈子聚會，擴展認識正緣的半徑。',
      '列下你最在意的 3 個伴侶底線，遇到不符合的人能溫柔而堅定地及早止損。',
    ],
    bestMonths: '農曆三月（辰月）、九月（戌月）、十二月（丑月）前後',
  },
  己: {
    banner1: '細水長流的溫柔裡',
    banner2: '藏著你最深的真心',
    angelStyle: '你總是把對方照顧得妥妥貼貼，希望他回到你身邊就能卸下防備。',
    devilStyle: '照顧別人很好，但請先照顧好自己的心情，別把自己活成免費保母。',
    loveStyle:
      '己土日主的你溫潤體貼、包容度高，在感情裡最擅長營造「家的感覺」。你觀察力很細，能記住對方的生活習慣，但內心其實也非常渴望被同樣細膩地回報與肯定。',
    attractedTo: '容易被有責任感、談吐誠懇、能給你明確承諾與穩定陪伴的人吸引。',
    soulmatePersonality: '務實專一、懂得把你的好放在心裡，願意一起經營柴米油鹽的小確幸。',
    soulmateCareers: '財務會計、專案管理、醫療生技、不動產顧問、或穩健經營的專業領域。',
    meetingScenes: '日常生活圈（社區、運動、進修）、熟人介紹、或是長期合作後的日久生情。',
    pitfallAngel: '你覺得他只是最近比較忙，多體諒一下他就會回來陪你。',
    pitfallDevil: '醒醒吧，再忙的人也會抽 30 秒回訊息，別一直幫別人的敷衍找台階下。',
    pitfallDetail: '容易因為過度體貼而模糊自己的底線，甚至在關係裡默默承擔超出負荷的責任。',
    avoidType: '逃避溝通、生活缺乏自理能力、或總讓你獨自消化情緒的人。',
    actions: [
      '練習接受別人的好意與幫忙，讓對方也有機會為你付出，感情才會平衡。',
      '每週安排一段「只屬於自己」的療癒時光，不因戀愛或曖昧而取消自己的行程。',
      '觀察對方在日常小事上是否願意分擔，這最能看出未來一起生活的真實模樣。',
    ],
    bestMonths: '農曆四月（巳月）、七月（申月）、十月（亥月）前後',
  },
  庚: {
    banner1: '嘴上說著無所謂',
    banner2: '心裡其實比誰都講義氣',
    angelStyle: '你看起來很獨立堅強，其實只是想找一個能並肩作戰、不必逞強的人。',
    devilStyle: '嘴硬歸嘴硬，喜歡人家就別老是講反話，小心把真桃花吐槽跑了。',
    loveStyle:
      '庚金日主的你爽快乾脆、重原則，愛恨分明不愛拖泥帶水。你表面酷酷的、很能自己解決問題，但其實對認定的人非常護短、非常講義氣，只希望對方同樣坦白真誠。',
    attractedTo: '容易被溫柔卻有內在力量、不愛計較、能欣賞你直率性格的人吸引。',
    soulmatePersonality: '情緒柔軟、懂得四兩撥千斤化解你的緊繃，在你面前不玩心機。',
    soulmateCareers: '設計藝術、人資公關、健康美學、教育輔導、或擅長協調溝通的角色。',
    meetingScenes: '運動健身、專業交流活動、工作專案合作、或朋友聚會中直來直往的互動。',
    pitfallAngel: '你只是想講道理把事情說清楚，是為了兩個人好。',
    pitfallDevil: '談戀愛不是開檢討會，贏了道理輸了擁抱，醒醒吧！',
    pitfallDetail: '容易在生氣或不安時語氣太硬、用「講道理」取代「說想念」，讓對方覺得你難以靠近。',
    avoidType: '愛玩心理戰、說話拐彎抹角、或遇到問題只會冷暴力逃避的人。',
    actions: [
      '在說出建議之前，先加一句肯定或同理的話，你會發現對方立刻柔軟下來。',
      '對有好感的人適度展現一點可愛的脆弱，讓人知道你其實也需要被疼愛。',
      '篩選對象時看「品格與坦白度」，只要不誠實就果斷放手，別浪費你的好氣場。',
    ],
    bestMonths: '農曆二月（卯月）、五月（午月）、九月（戌月）前後',
  },
  辛: {
    banner1: '你的標準不是挑剔',
    banner2: '是不想將就一份不真誠的愛',
    angelStyle: '你對美感與感覺很敏銳，是因為你真心想找一個靈魂契合的人。',
    devilStyle: '高標準沒錯，但別在人家還沒認識你之前，就用一個小細節把好人判出局。',
    loveStyle:
      '辛金日主的你氣質細緻、自尊心強，對伴侶的品味、談吐與細節互動特別敏感。你不會為了脫單而隨便交往，寧缺勿濫；但一旦遇見真正懂你的人，會全心展現最柔軟的一面。',
    attractedTo: '容易被有質感、有才華、說話溫和有分寸、懂得尊重你邊界的人吸引。',
    soulmatePersonality: '溫暖真誠、包容你的小傲嬌，能用實際行動慢慢融化你的防備心。',
    soulmateCareers: '品牌美學、建築室內、科技產品、金融投資、或具專業品味與職人精神的工作。',
    meetingScenes: '質感聚會、展覽音樂會、進修沙龍、或審美相近的興趣社群。',
    pitfallAngel: '你只是很清楚自己要什麼，不想重蹈覆轍。',
    pitfallDevil: '防衛心築成十米高牆，連對的人敲門你都裝沒聽見，偶爾開個窗吧！',
    pitfallDetail: '容易因為害怕受傷而先表現得冷靜疏離，或者在心動時反而用挑剔來測試對方。',
    avoidType: '愛比較、愛說教、喜歡打壓你自信來獲得優越感的人。',
    actions: [
      '給感覺不錯的新對象「三次見面」的觀察期，不因第一次的小緊張就急著下定論。',
      '收到對方的讚美或善意時，練習大方說「謝謝，我也很開心」，讓正向循環流動。',
      '多出現在讓你感到自在且有美感的場域，同頻的正緣最容易在那裡遇見你。',
    ],
    bestMonths: '農曆三月（辰月）、八月（酉月）、十二月（丑月）前後',
  },
  壬: {
    banner1: '你的世界很寬廣',
    banner2: '對的人會陪你一起看海',
    angelStyle: '你喜歡自由、也喜歡分享，愛上一個人時會想帶他看遍所有好風景。',
    devilStyle: '但別只顧著聊得來就心軟，聊得來很多，能一起把日子過好的才算數。',
    loveStyle:
      '壬水日主的你聰明靈活、適應力強，在感情裡最重視「聊得來」與精神自由。你不喜歡被過度控制或猜忌，渴望的是一段既有空間、又能深度交流的伴侶關係。',
    attractedTo: '容易被眼界開闊、幽默風趣、思想獨立且能給你新鮮感的人吸引。',
    soulmatePersonality: '大器穩重、不限制你的羽翼，同時能成為你玩累了最想回去的港灣。',
    soulmateCareers: '國際貿易、媒體內容、顧問策略、科技創新、或需要視野與跨域整合的領域。',
    meetingScenes: '旅行、講座論壇、跨領域社交聚會、或線上深度討論延伸到線下見面。',
    pitfallAngel: '你覺得感覺對了就先相處看看，不用想太多。',
    pitfallDevil: '感覺對了很好，但如果連基本生活價值觀都不同，醒醒吧，熱度退了只剩累。',
    pitfallDetail: '容易在新鮮感退去後感到乏味，或因為怕衝突而在心裡默默抽離、沒有說開。',
    avoidType: '控制欲強、習慣情緒勒索、或完全不願一起成長的人。',
    actions: [
      '和有好感的人聊聊對未來 2–3 年生活的想像，確認方向大致同路再深交。',
      '在關係裡保留彼此獨處與各自交友的空間，同時約定固定的專屬約會日。',
      '遇到不舒服的事直接溫和溝通，別用「慢慢變淡」代替真誠對話。',
    ],
    bestMonths: '農曆四月（巳月）、七月（申月）、十月（亥月）前後',
  },
  癸: {
    banner1: '你把心交出去的時候',
    banner2: '其實很勇敢',
    angelStyle: '你看似安靜慢熱，其實內心裝滿了溫柔與想像，只等一個懂你的人。',
    devilStyle: '但別把「他偶爾對我好」腦補成「非我不可」，看長期行動才不會暈錯船。',
    loveStyle:
      '癸水日主的你直覺敏銳、感受力極強，像溫柔的雨露一樣默默滋養在乎的人。你很看重「被理解」的感覺，比起熱鬧應酬，更喜歡兩個人安靜相處也能很舒服的默契。',
    attractedTo: '容易被溫暖可靠、有保護力、能讓你安心做自己的人吸引。',
    soulmatePersonality: '真誠有耐心、情緒穩定、懂得安撫你的不安，給你踏實可依靠的陪伴。',
    soulmateCareers: '醫療健康、心理教育、工程研發、企劃設計、或需要細心與穩定性的專業領域。',
    meetingScenes: '朋友介紹、藝文展覽、療癒或興趣課程、以及日常相處中自然萌芽的緣分。',
    pitfallAngel: '你很容易心軟，總覺得對方也有他的苦衷。',
    pitfallDevil: '心軟要有對象，別把自己的底線一退再退，醒醒吧，委屈換不來偏愛。',
    pitfallDetail: '容易因為共情力太強而過度包容，或在曖昧階段就投入太多情緒想像。',
    avoidType: '說話含糊、讓你長期處於焦慮不安、或總是把責任推給你的人。',
    actions: [
      '當腦袋開始小劇場時，先問自己「這是對方實際做的，還是我猜的？」再做回應。',
      '多和能讓你放鬆大笑的朋友互動，記住「在愛裡舒服做自己」的感覺。',
      '遇到願意穩定回應你、尊重你節奏的人，別急著退縮，給彼此一個靠近的機會。',
    ],
    bestMonths: '農曆正月（寅月）、五月（午月）、八月（酉月）前後',
  },
};

function computeVagueYearWindow(chart: BaziChart): {
  vagueWindow: string;
  peakYears: string;
  timingDetail: string;
} {
  const nowYear = new Date().getFullYear();
  const baseYear = Math.max(nowYear, 2026);
  // Deterministic soft offset based on day branch + day master so different charts get tailored windows
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const idx = Math.max(0, stems.indexOf(chart.dayMaster));
  const offset = idx % 2 === 0 ? 1 : 0;
  const y1 = baseYear + offset;
  const y2 = y1 + 1;
  const y3 = y2 + 1;

  return {
    vagueWindow: `${y1}～${y2} 年前後`,
    peakYears: `${y1} 年下半至 ${y2} 年，以及 ${y3} 年春季`,
    timingDetail: `以你的八字日主「${chart.dayMaster}${chart.dayMasterWuxing}」與夫妻宮「${chart.pillars.day.zhi}」對照流年氣場，${y1}～${y2} 年前後是人際流動與情感交流相對活躍的區間，適合多認識新朋友、讓關係自然推進；${y3} 年則偏向沉澱與確認共識。命理時間僅作節奏參考，關鍵仍在你願不願意在對的狀態裡敞開心門。`,
  };
}

export function generateLovePreview(input: BirthInput, chart: BaziChart): LovePreviewResult {
  const profile = DAY_MASTER_LOVE_MAP[chart.dayMaster] || DAY_MASTER_LOVE_MAP['乙'];
  const timing = computeVagueYearWindow(chart);
  const cleanName = input.name.replace(/（[^）]*範例）|\([^)]*範例\)/g, '').trim() || '你';

  return {
    ownerName: cleanName,
    dayMasterLabel: `${chart.dayMaster}${chart.dayMasterWuxing}日主`,
    spousePalaceZhi: chart.pillars.day.zhi,
    traitBannerLine1: profile.banner1,
    traitBannerLine2: profile.banner2,
    angelSays: profile.angelStyle,
    devilSays: profile.devilStyle,
    vagueYearWindow: timing.vagueWindow,
    vagueTimingNote: `從你的八字日主與夫妻宮氣場來看，${timing.vagueWindow}是情感能量相對容易流動的區間（完整版將結合你的「桃花格」展開年份節奏與主動月份）。`,
  };
}

function describePeachOverlay(analysis: CrossAnalysis): {
  summary: string;
  overviewNarrative: string;
  slotNotes: Array<{ slot: string; piece: string; meaning: string }>;
  styleAddOn: string;
  soulmateAddOn: string;
  timingAddOn: string;
  pitfallAddOn: string;
  actionAddOn: string;
} {
  const names = analysis.formations.map((f) => f.name);
  const hasZheng = names.some((n) => n.includes('正桃花'));
  const hasPian = names.some((n) => n.includes('偏桃花'));
  const hasFriend = names.some((n) => n.includes('好朋友') || n.includes('好人緣'));
  const hasSep = names.some((n) => n.includes('分離'));
  const gainsHigher = analysis.gains >= analysis.losses;
  const pCenter = analysis.pieces[0];
  const pLeft = analysis.pieces[1];
  const pRight = analysis.pieces[2];
  const pTop = analysis.pieces[3];
  const pBottom = analysis.pieces[4];
  const centerChar = pCenter?.character || '棋';
  const formationLabel = names.length > 0 ? names.slice(0, 3).join('、') : '平穩蓄勢格';

  const summary = `桃花格以「${centerChar}」坐鎮中宮，呈現【${formationLabel}】（收穫 ${analysis.gains} ／ 付出 ${analysis.losses}）。`;

  const slotNotes: Array<{ slot: string; piece: string; meaning: string }> = [
    {
      slot: '中宮（本心）',
      piece: pCenter?.character || '—',
      meaning: `代表你在愛裡最核心的渴望與底色；「${pCenter?.character || '棋'}」坐鎮中宮，決定了你動心時最在意的安全感來源。`,
    },
    {
      slot: '左宮（外緣）',
      piece: pLeft?.character || '—',
      meaning: `顯示外界對你的第一印象與吸引來的對象類型；「${pLeft?.character || '棋'}」反映別人靠近你時最先感受到的氣場。`,
    },
    {
      slot: '右宮（互動）',
      piece: pRight?.character || '—',
      meaning: `看兩人真正相處後的磨合與互補方式；「${pRight?.character || '棋'}」提醒你關係要走長遠靠的是日常節奏。`,
    },
    {
      slot: '上宮（機遇）',
      piece: pTop?.character || '—',
      meaning: `象徵外部環境與人際牽線帶來的相遇契機；「${pTop?.character || '棋'}」顯示緣分較容易透過自然互動浮現。`,
    },
    {
      slot: '下宮（收成）',
      piece: pBottom?.character || '—',
      meaning: `代表這段情感能量沉澱後的結果與底氣；「${pBottom?.character || '棋'}」提醒你把重心收穩，好緣分才留得住。`,
    },
  ];

  const overviewNarrative =
    `這份感情正緣合參了你的先天八字與專屬桃花格。八字看的是你天生的戀愛體質、夫妻宮氣場與流年節奏；而你親手定下的桃花格，則把當下這段人生階段最真實的情感互動顯影出來。\n\n` +
    `你的桃花格以「${centerChar}」居中，四方由「${pLeft?.character || '—'}、${pRight?.character || '—'}、${pTop?.character || '—'}、${pBottom?.character || '—'}」環繞成【${formationLabel}】，整體呈現「收穫 ${analysis.gains}、付出 ${analysis.losses}」的能量配置。` +
    (gainsHigher
      ? `這代表你在感情裡自帶被看見、被珍惜的磁場，只要別急著委屈自己去遷就錯的人，真正同頻的對象自然會被你的真誠吸引過來。`
      : `這代表你在感情裡往往給得比對方快、想得比對方深；接下來幾頁會陪你把「真心付出」和「過度內耗」分開，讓你的好只留給懂得接住的人。`);

  const styleAddOn = gainsHigher
    ? `對照你的桃花格（收穫 ${analysis.gains} ／ 付出 ${analysis.losses}，中宮「${centerChar}」），你在感情裡其實不需要用力討好就能產生吸引力。很多時候讓你焦慮的，不是你不夠好，而是你在還沒確認對方心意前，就先把自己放在低位。只要保持原本的步調與真誠，反而最容易吸引願意雙向奔赴的人。`
    : `對照你的桃花格（付出 ${analysis.losses} ／ 收穫 ${analysis.gains}，中宮「${centerChar}」），你屬於「一旦動心就容易把全部心思押上去」的類型。你願意體諒、願意等、也願意為對方調整生活節奏，但桃花格也溫柔提醒你：感情要長久，一定要留三成心力愛自己，讓對方有機會為你付出，關係才會真正平衡。`;

  const soulmateAddOn = hasZheng
    ? `桃花格顯現【正桃花】訊號，表示你吸引的正緣偏向真誠、願意給出明確承諾、生活步調踏實的對象。這類對象一開始未必最會講甜言蜜語，但相處起來會讓你明顯感覺「心裡安靜下來、不用一直猜」。`
    : hasFriend
    ? `桃花格帶有【好朋友／好人緣】特質，你的正緣非常容易從「像朋友一樣無話不談」的關係裡萌芽。先有輕鬆的默契與互相幫忙，再自然跨越到戀人，比一開始就轟轟烈烈的戲劇化相遇更適合你。`
    : `桃花格呈現自然蓄勢的節奏（【${formationLabel}】），代表適合你的正緣不是那種只靠第一眼荷爾蒙衝昏頭的類型，而是經得起日常聊天、一起處理小事後，越相處越讓你覺得「有他在真好」的伴侶。`;

  const timingAddOn = `從桃花格上宮「${pTop?.character || '棋'}」與下宮「${pBottom?.character || '棋'}」的呼應來看，你的好緣分特別容易出現在「你把生活過得有光、主動走出固定舒適圈」的時段。與其被動等待奇蹟敲門，不如在桃花較旺的月份與日子裡，多答應幾場輕鬆的邀約或讓自己出現在同好場合。`;

  const pitfallAddOn = hasPian
    ? `桃花格出現【偏桃花】提醒：在感情空窗或心情低落時，特別容易遇到曖昧不明、界線模糊、甚至本身已有伴侶的試探。請牢記原則——不介入他人關係、不替對方的含糊找藉口，果斷把門關上，正緣才有位子走進來。`
    : hasSep
    ? `桃花格帶有【分離格】提醒：你其實很重視這段關係，但遇到價值觀落差或委屈時，容易習慣「先自己吞下去、或是冷下來拉開距離」。越在乎的人越需要溫柔說出真實想法，別讓沒說出口的小失落累積成一道牆。`
    : `桃花格（【${formationLabel}】）提醒你最常踩的雷是「過度腦補與提前焦慮」：對方回訊息慢了一點、語氣平了一點，你心裡就已經演完十集分手戲。把猜測換成一句坦白又溫和的確認，能幫你避開八成以上的感情內耗。`;

  const actionAddOn = hasZheng
    ? `你的桃花格自帶正桃花磁場，今年最重要的練習是「允許自己被好好對待」——遇到誠懇待你、主動靠近的人時，別因為害羞或防備心太重把對方推遠，給彼此多一點真實相處的空間。`
    : `結合你的桃花格氣場，今年最適合把篩選標準落回「日常行動」：觀察對方是否情緒穩定、說到做到、尊重你的時間與感受，把溫柔留給願意雙向回應的人。`;

  return {
    summary,
    overviewNarrative,
    slotNotes,
    styleAddOn,
    soulmateAddOn,
    timingAddOn,
    pitfallAddOn,
    actionAddOn,
  };
}

export function generateLoveFullReading(
  input: BirthInput,
  chart: BaziChart,
  peachPieces5: ChessPiece[]
): LoveFullReadingResult {
  const preview = generateLovePreview(input, chart);
  const profile = DAY_MASTER_LOVE_MAP[chart.dayMaster] || DAY_MASTER_LOVE_MAP['乙'];
  const timing = computeVagueYearWindow(chart);
  const peachAnalysis = analyzeFivePieceCross(peachPieces5);
  const peach = describePeachOverlay(peachAnalysis);

  const strengthLoveNote = chart.strength.includes('強')
    ? `你的八字格局偏向「${chart.strength}」，在感情裡其實內心很有主見與扛事能力，遇到喜歡的人會想主導節奏或保護對方；但真正能走長遠的關係，需要你偶爾卸下盔甲，讓對方也有機會照顧你。`
    : `你的八字格局偏向「${chart.strength}」，在感情裡感受力細膩、很重視安全感與情緒共鳴；你容易因為太在意對方的反應而委屈自己，因此找到一位情緒穩定、能給你篤定支持的伴侶格外重要。`;

  const favText = chart.favorableElements.join('、') || '平衡五行';
  const unfavText = chart.unfavorableElements.join('、') || '過旺之氣';

  const sections: LoveSectionBlock[] = [
    {
      id: 'style',
      badge: '第 3 頁',
      title: '你在愛裡的樣子',
      bannerLine1: profile.banner1,
      bannerLine2: profile.banner2,
      angelSays: profile.angelStyle,
      devilSays: profile.devilStyle,
      chartSays:
        `【日主情感底色】\n${profile.loveStyle}\n\n` +
        `【身強身弱與相處節奏】\n${strengthLoveNote}\n\n` +
        `【你容易被什麼樣的人吸引】\n${profile.attractedTo}同時你的夫妻宮落在「${chart.pillars.day.zhi}」，代表你內心真正渴望的不是短暫刺激，而是能在日常裡互相理解、彼此托底的安穩感。\n\n` +
        `【專屬桃花格合參】\n${peach.styleAddOn}`,
      highlights: [
        `八字日主：${chart.dayMaster}${chart.dayMasterWuxing}（${chart.strength}）`,
        `夫妻宮地支：「${chart.pillars.day.zhi}」｜感情喜用五行：${favText}`,
        peach.summary,
        `互動關鍵：先把界線站穩，你的溫柔與真誠才會變成最迷人的底氣`,
      ],
    },
    {
      id: 'soulmate',
      badge: '第 4 頁',
      title: '正緣檔案',
      bannerLine1: '對的人不必讓你踮腳',
      bannerLine2: '他會剛剛好接住你',
      angelSays: '不用為了迎合誰而縮小自己，適合你的人會喜歡你原本最自然的樣子。',
      devilSays: '但前提是你得先搞清楚自己要什麼樣的人，別只看對方一時順眼就自動幫他開滿濾鏡。',
      chartSays:
        `【對方的性格與氣質傾向】\n${profile.soulmatePersonality}從八字喜用神（${favText}）來看，真正滋養你的對象，相處起來不會讓你長期處於焦慮或自卑，而是會讓你覺得「跟他在一起時，我變得更喜歡自己了」。\n\n` +
        `【常見領域與生活特質】\n${profile.soulmateCareers}這類對象通常在自己的專業裡有穩定的節奏，做事有條理、重視信用，比起花言巧語，更習慣用實際行動表達在乎。\n\n` +
        `【較容易相遇的生活場景】\n${profile.meetingScenes}\n\n` +
        `【專屬桃花格補充】\n${peach.soulmateAddOn}`,
      highlights: [
        `合拍關鍵：情緒穩定、言行一致、氣場補益你喜用五行（${favText}）`,
        `相處體感：不用一直猜心、不必刻意討好，聊得來也能安靜待在一起`,
        `相遇提示：多半出現在讓你自在、能展現真實一面的日常或同好場合`,
      ],
    },
    {
      id: 'timing',
      badge: '第 5 頁',
      title: '正緣時間',
      bannerLine1: '花有花開的節氣',
      bannerLine2: '你只需要在對的時候出現',
      angelSays: '好的緣分不怕晚一點，只要你把狀態養好，相遇時就能一眼認出彼此。',
      devilSays: '話是這樣說，但如果你整天宅在家只滑手機，月老也找不到你的定位喔。',
      chartSays:
        `【流年桃花與推進節奏】\n${timing.timingDetail}\n\n` +
        `【較適合主動與交流的月份】\n${profile.bestMonths}。在這些節氣月份前後，你的個人氣場與人際流動相對順暢，很適合主動約見面、開啟深入話題、參加聚會認識新朋友，或把原本停在曖昧階段的關係往前推一步。\n\n` +
        `【專屬桃花格時機提醒】\n${peach.timingAddOn}\n\n` +
        `（溫馨提醒：命理時間僅供節奏與自我反思參考，不保證特定日期必然遇見，真正讓緣分落地的永遠是你當下的選擇與行動。）`,
      highlights: [
        `桃花較旺區間：${timing.peakYears}`,
        `適合主動月份：${profile.bestMonths}`,
        `節奏建議：旺月多見面交流，平緩期專注充實自己與觀察對方人品`,
      ],
    },
    {
      id: 'pitfalls',
      badge: '第 6 頁',
      title: '避雷指南',
      bannerLine1: '心軟是善良',
      bannerLine2: '看清才不會受傷',
      angelSays: profile.pitfallAngel,
      devilSays: profile.pitfallDevil,
      chartSays:
        `【你最容易踩的感情地雷】\n${profile.pitfallDetail}當你處在情緒疲憊或「${unfavText}」氣場較重的時候，特別容易一時心軟而降低標準，事後又在關係裡獨自消耗。\n\n` +
        `【建議直接避開的對象類型】\n${profile.avoidType}遇到這類訊號時，不需要急著檢討自己是不是不夠好，也不必試圖用愛去感化對方——及早止損，就是對未來正緣最大的善意。\n\n` +
        `【專屬桃花格避雷提醒】\n${peach.pitfallAddOn}`,
      highlights: [
        `三大停損紅旗：忽冷忽熱、承諾只說不做、讓你長期懷疑自己的價值`,
        `守護底線：不猜心、不介入他人關係、不替對方的敷衍找藉口`,
        `清醒口訣：聽他說了什麼，更要看他在平凡日子裡長期做了什麼`,
      ],
    },
    {
      id: 'actions',
      badge: '第 7 頁',
      title: '今年可以做的三件事',
      bannerLine1: '先把日子過成喜歡的樣子',
      bannerLine2: '愛就會順著光走進來',
      angelSays: '每一小步溫柔的改變，都在讓你離更舒服、更雙向的感情更近一點。',
      devilSays: '看完了要真的挑一件去做，不要截圖收藏起來就當作自己努力過了喔！',
      chartSays:
        `依你的八字喜用五行（${favText}）與專屬桃花格，今年不需要大張旗鼓改變自己，只要從以下三個具體的小行動開始，就能把感情磁場調回輕鬆、清醒又吸引正緣的頻率。\n\n` +
        `【桃花格專屬行動叮嚀】\n${peach.actionAddOn}\n\n` +
        `挑一個這週就能開始的小動作，配合下方幫你算好的「本月桃花日」去約會、赴約或好好打扮出門，你會明顯感受到互動氛圍不一樣。`,
      highlights: profile.actions,
    },
  ];

  return {
    preview,
    peachAnalysis,
    peachFormationSummary: peach.summary,
    overviewNarrative: peach.overviewNarrative,
    peachSlotNotes: peach.slotNotes,
    sections,
  };
}
