import type { BaziChart, BirthInput, GeneratedReport, ReportBlock, ReportChapter, Wuxing } from '../types/bazi';
import type { ChessLifeChart } from './chessEngine';
import { weaveStageStory } from './storyWeaver';
import {
  buildStageXiangqiSummary,
  buildWholeBoardOverallBrief,
  describeBalanceOutcome,
  getPieceGuide,
  normalizeFormationName,
} from './xiangqiGuide';

interface DayMasterProfile {
  archetype: string;
  lateNightScene: string;
  coreTruth: string;
  hiddenMask: string;
  insecurity: string;
  wealthStyle: string;
  loveTrap: string;
  loveWeapon: string;
}

const DAY_MASTER_PROFILES: Record<string, DayMasterProfile> = {
  甲: {
    archetype: '寧折不彎的參天棟樑',
    lateNightScene: '你有沒有過這種時候——白天在所有人面前撐住大局、說「沒事交給我」，晚上回到家關上門，連手機都不想滑，只覺得肩膀重到喘不過氣，卻還是找不到一個能讓你安心倒下去的人？',
    coreTruth: '你的日主是「甲木」，天生帶著一股不肯低頭的傲骨。只要是你認定的事，就算撞破頭也要走到底。外人覺得你很有主見、靠得住，只有你自己知道——你其實很怕顯露脆弱，總覺得一旦軟弱就會被看輕。',
    hiddenMask: '你在人群裡總是扮演「撐住場面」的那個大人，但關起門來，你最渴望的其實是有人能直接把擔子從你手上拿走，對你說一句「這次換我扛」。',
    insecurity: '你最深的自卑不是不夠好，而是「太怕辜負期待」。只要覺得自己沒達到標準，你就會在心裡反覆鞭打自己。',
    wealthStyle: '你是靠「長期扎根＋扛起大局」賺大錢的命。短線投機反而容易讓你心浮氣躁，一旦站上管理位、核心專業或自己當老闆，財富會像大樹開枝散葉一樣越滾越大。',
    loveTrap: '太習慣在感情裡當照顧者或指導者，結果吸引來一堆需要你收拾殘局的巨嬰，最後把自己累到心冷。',
    loveWeapon: '你那種「說到做到、關鍵時刻永遠站在對方前面」的安全感，對真正成熟的人來說有致命吸引力。',
  },
  乙: {
    archetype: '柔中帶刺的深宮藤蔓',
    lateNightScene: '你最常上演的內心戲就是：當下笑著說「好呀沒關係」，轉身離開後腦袋卻開始重播剛剛每句話——不是你沒脾氣，是你正在心裡默默把對方從重要名單裡劃掉。',
    coreTruth: '你的日主是「乙木」，別被自己溫和好相處的外表騙了——你骨子裡的韌性比誰都可怕。你很會察言觀色、順勢而為，但心裡有一條極硬的底線，誰踩到了，你表面不翻臉，轉身就把人永久拉黑。',
    hiddenMask: '大家以為你很好說話、脾氣好，其實你內心戲多到能拍八點檔。你不是沒脾氣，只是在評估「這個人值不值得我浪費力氣」。',
    insecurity: '你最怕失去掌控感與歸屬感，當環境動盪時容易過度迎合別人，委屈久了反而會突然失控斷聯。',
    wealthStyle: '你天生懂得「借力使力」，最適合靠人脈整合、美感審美、品牌企劃、顧問或搭上對的平台起飛。選對戰友，你賺錢比硬拚的人輕鬆十倍。',
    loveTrap: '容易因為心軟或習慣陪伴而拖延止損，明明早就看穿對方不合適，卻還抱著一絲「也許他會改」的幻想。',
    loveWeapon: '你那種細膩到能接住對方所有情緒、又帶著獨特品味與神秘感的氣質，讓人一陷進去就戒不掉。',
  },
  丙: {
    archetype: '藏不住鋒芒的熾熱太陽',
    lateNightScene: '你白天像個永遠充滿電的小太陽，誰有事找你你都第一個衝上去照亮人家；可偏偏一到深夜安靜下來，你心裡會突然湧上一陣巨大的孤獨：「我對每個人都這麼真誠，怎麼輪到我累的時候，沒人發現？」',
    coreTruth: '你的日主是「丙火」，走到哪都是自帶光源的存在。你講義氣、反應快、討厭陰陽怪氣和拐彎抹角。只要你燃起熱情，整個場子都會被你帶動；但你三分鐘熱度上來、或覺得不被尊重時，冷掉的速度也一樣快。',
    hiddenMask: '你看起來永遠樂觀、大剌剌，其實深夜裡最容易突然陷入「我付出這麼多，到底誰真正懂我？」的巨大空虛。',
    insecurity: '你最怕被忽視、被當成理所當然。你嘴上說不在乎，其實一句敷衍就能讓你記很久。',
    wealthStyle: '你的財運來自「影響力與舞台」。越曝光、越敢站上檯面主導專案、做個人品牌、業務談判或創意領軍，錢就越往你身上吸。',
    loveTrap: '一開始愛得像火山爆發，把所有好都雙手奉上，結果把對方慣壞，等到你累了想退後，對方反而怪你變了。',
    loveWeapon: '你那種毫不保留的真誠與明亮氣場，能瞬間把陰鬱的人從泥沼裡拉出來，是天生的能量磁鐵。',
  },
  丁: {
    archetype: '黑夜裡最致命的星火',
    lateNightScene: '別人一個眼神的敷衍、一句回得慢了半拍的訊息，你其實第一秒就感覺到了——你沒當場發作，只是在心裡安靜地把期待往回抽一點，等到心徹底涼掉那天，你連吵都懶得吵就直接消失。',
    coreTruth: '你的日主是「丁火」，外表看似文靜細膩、很有分寸，其實內心藏著一團極其炙熱且敏銳的火。你對細節、氣氛和人心變化有雷達般的直覺，別人還沒開口，你早就聞到不對勁的味道。',
    hiddenMask: '你很會替別人著想、顧全體面，但你心裡其實有個極度挑剔的裁判。能真正走進你內心的人，十年可能不超過三個。',
    insecurity: '你最怕「不被堅定選擇」。只要察覺對方有一點敷衍或忽冷忽熱，你的防禦機制就會瞬間拉滿。',
    wealthStyle: '你是「精準狙擊型」的賺錢高手，靠深度專業、高客單服務、內容洞察、金融或幕後策劃最能累積大財。',
    loveTrap: '太容易替對方找藉口，又愛把委屈憋在心裡默默忍耐，等到忍到極限直接頭也不回，讓對方還一頭霧水。',
    loveWeapon: '那種若即若離的神秘感，加上你只在少數人面前展露的滾燙偏愛，根本沒人扛得住。',
  },
  戊: {
    archetype: '沉穩如山的孤傲守門人',
    lateNightScene: '身邊所有人都習慣把你當垃圾桶、當避風港，好像你天生就該情緒穩定、永遠扛得住；只有你自己知道，你不是不會痛，只是覺得「講出來又不能解決問題」，乾脆全部往肚子裡吞。',
    coreTruth: '你的日主是「戊土」，天生自帶厚重氣場與信用背書。你不愛跟風、不輕易承諾，但只要答應的事，拚了命都會扛下來。你討厭輕浮與混亂，心裡有一套自己的秩序。',
    hiddenMask: '所有人都把你當避風港、當樹洞，卻很少有人問你累不累。你不是沒情緒，只是覺得說出來也沒人能解決，乾脆自己消化。',
    insecurity: '你最怕失控與突然的變故。當你覺得腳下不穩時，容易變得固執己見，把關心你的人也推在門外。',
    wealthStyle: '你是天生的「資產累積型」玩家，越走長線、越靠信用口碑、實體資源、不動產或大平台管理，後期財庫越驚人。',
    loveTrap: '慢熱又愛面子，心裡明明在意得要死，嘴巴吐出來的卻像在開檢討會，很容易讓感性的對象誤以為你不愛。',
    loveWeapon: '你那種「天塌下來有我頂著」的定力與忠誠，是經歷過風浪的人最想託付終身的港灣。',
  },
  己: {
    archetype: '深藏不露的幕後操盤手',
    lateNightScene: '你表面上總是在替所有人圓場、照顧每個人的情緒，看起來好相處極了；可其實誰在敷衍、誰在占便宜，你心裡那本帳比誰都清楚，只是你習慣先忍著、默默在背後佈好自己的退路。',
    coreTruth: '你的日主是「己土」，心思細膩、懂得進退，非常擅長在複雜的人際與局勢裡找到最舒服的生存位置。你不愛強出頭，卻總能在關鍵時刻默默把資源收到手裡。',
    hiddenMask: '你表面上總是在配合大家、當和事佬，其實內心對誰有本事、誰在裝模作樣門兒清，只是懶得拆穿。',
    insecurity: '你最怕被嫌棄或失去價值感，因此常常忍不住過度付出、替人操心，最後累出一身內耗。',
    wealthStyle: '你非常適合「資源整合、細水長流＋多管道副業」。別人看不上的細節與服務痛點，到你手裡都能變成穩穩的現金流。',
    loveTrap: '在感情裡太容易操碎心，不小心把戀人當小孩管，或者因為太體貼反而讓對方忘記要反過來疼你。',
    loveWeapon: '你那種把生活打理得有聲有色、又懂人情世故的溫潤魅力，越相處越讓人離不開。',
  },
  庚: {
    archetype: '一刀切斷廢話的鋼鐵戰神',
    lateNightScene: '別人都覺得你果斷強硬、好像刀槍不入，但你心裡其實藏著一個最怕被背叛的小孩——只要你認定一個人，連命都願意幫他扛；所以一旦被踩到底線，你寧願自己痛也不肯回頭。',
    coreTruth: '你的日主是「庚金」，天生帶著刀劍般的果斷與剛毅。你重視效率、講原則、講義氣，面對危機反而越冷靜。別人在哭天喊地時，你已經在想怎麼解決問題。',
    hiddenMask: '大家覺得你很強硬、不好惹，其實你心軟起來比誰都傻——只要對方真誠待你，你連命都願意幫他扛。',
    insecurity: '你最怕「無能為力」與「被背叛」。一旦被人背刺一次，你的信任就再也回不去。',
    wealthStyle: '你是「越戰越勇」的實戰財格。適合高強度競爭、決策管理、金融科技、法務工程或自己開疆闢土，越難啃的硬骨頭越能幫你賺大錢。',
    loveTrap: '太直球、太講道理，對方只是想討個抱抱，你卻開始分析解決方案；加上標準極高，常不小心把人嚇跑。',
    loveWeapon: '你那種乾脆俐落、護短又絕不搞曖昧的霸氣，讓人在你身邊安全感直接爆表。',
  },
  辛: {
    archetype: '自帶貴氣的帶刺珠寶',
    lateNightScene: '你在外面永遠保持體面、優雅、絕不失態，就算心裡已經委屈到眼眶發熱，嘴上還是說「沒關係我很好」——你不是不在乎，你是寧願回家自己消化，也不願在人前掉一滴淚。',
    coreTruth: '你的日主是「辛金」，就像經過精雕細琢的珠寶美玉。你自尊心極強、注重體面與細節，對「質感」有著天生的直覺。你不喜歡粗暴地跟人搶，但你心裡非常清楚自己值得最好的。',
    hiddenMask: '你外表看起來優雅冷靜，其實內心極度敏感，別人一個眼神或一句無心的話，就能讓你在腦中重播十遍。',
    insecurity: '你最怕「落於俗套」或「在人前丟臉」。為了維持完美形象，你常常把焦慮死死藏在心底。',
    wealthStyle: '你千萬別去做低價紅海苦力活！你的財運在「高質感、品牌溢價、美學、專業精品或高端人脈」裡，越精緻越值錢。',
    loveTrap: '嘴硬心軟第一名。明明很想對方哄你，嘴巴卻說「沒關係隨便你」，結果冷戰把彼此都凍傷。',
    loveWeapon: '你舉手投足的高級感、挑剔卻迷人的品味，加上那點讓人想征服又不敢冒犯的距離感，殺傷力極強。',
  },
  壬: {
    archetype: '不甘受困的奔騰江海',
    lateNightScene: '你看起來灑脫、什麼都能聊、好像從來沒煩惱，可只要生活變得一成不變、或有人想用死規則綁住你，你內心就會湧起一股快窒息的焦躁，恨不得立刻打包去一個沒人認識你的地方重來。',
    coreTruth: '你的日主是「壬水」，格局開闊、聰明機變、天生帶著流動與冒險的基因。你看事情總是比別人早兩步，適應力極強，不管丟到哪個陌生環境都能迅速混出名堂。',
    hiddenMask: '你看起來很自由、什麼都無所謂，其實內心最怕「停下來面對空虛」。你不斷尋找新刺激，有時只是在逃避還沒想清楚的承諾。',
    insecurity: '你最怕被綁死、被平庸的生活吞沒。一旦覺得人生失去選擇權，你就會焦躁到想立刻逃離。',
    wealthStyle: '你的財運流通在「流動與跨界」裡！電商、貿易、媒體、科技或自由接案都能讓你如魚得水，但切記要設好現金流停損與存錢機制。',
    loveTrap: '心動很快、冷掉也快，一旦對方變得控制欲太強或毫無成長，你的靈魂就會開始打包行李。',
    loveWeapon: '你帶給對方的眼界、幽默感與源源不斷的新鮮感，跟你在一起永遠不會無聊。',
  },
  癸: {
    archetype: '一眼看穿人心的暗夜清泉',
    lateNightScene: '你常常一句話沒說，卻早就看穿桌上誰在演戲、誰心裡有鬼——你不是愛猜忌，是你的直覺準到連你自己都怕；但偏偏因為看得太透，常常還沒發生就先把自己想累了。',
    coreTruth: '你的日主是「癸水」，天生帶著極強的滲透力與第六感。你不一定愛說話，但你觀察力驚人，誰在說謊、誰有私心，你心裡跟明鏡一樣。你擅長以柔克剛，不動聲色就把事情辦成。',
    hiddenMask: '你很會保護自己，總是先給人看七分溫和、藏住三分真實想法。不是你城府深，是你太早看懂人性的複雜。',
    insecurity: '你最容易陷入「過度思考與情緒內耗」，還沒發生的壞事你已經在腦海裡預演了五種悲劇版本。',
    wealthStyle: '你的財運流通藏在「智慧、策略、洞察與幕後價值」。顧問、心理、設計、數據分析或專業策劃都是你的主場。',
    loveTrap: '太會猜心反而容易胡思亂想，明明只是對方忙了一天，你卻在心裡演完了一整場分手戲。',
    loveWeapon: '你那種安靜卻能直擊靈魂的理解力，會讓對方覺得「全世界只有你真正懂我」。',
  },
};

const TENGOD_DEEP: Record<string, { title: string; darkSide: string; wealthAngle: string }> = {
  比肩: {
    title: '表面合群、骨子裡誰也不服的獨行俠',
    darkSide: '你命局裡「比肩」氣勢很重，翻譯成人話就是：你極度重視平起平坐與自尊。只要有人用高高在上的語氣指揮你，就算對方說得對，你心裡也會立刻升起反抗。',
    wealthAngle: '靠個人硬實力與口碑吃飯最穩，但合夥做生意一定要白紙黑字，最忌諱「都是朋友不好意思算」。',
  },
  劫財: {
    title: '自帶江湖氣魄、敢衝敢賭的破局者',
    darkSide: '你命帶「劫財」當令，天生有種不服輸的狠勁與社交魅力。你很懂得怎麼在人群裡搶佔注意力，但也容易因為好面子、衝動或替人出頭而讓自己吃暗虧。',
    wealthAngle: '你能賺大波段、靠人脈整合來財，但錢在活期戶頭留不住，賺到錢第一時間要轉成不動產或強迫儲蓄。',
  },
  食神: {
    title: '看似佛系、其實對生活品質挑剔到骨子裡',
    darkSide: '你命局裡「食神」透出，天生自帶好人緣與審美雷達。你討厭劍拔弩張的內捲，寧願用聰明優雅的方式把事做好；但一旦懶癌發作，也很容易錯過最佳出手時機。',
    wealthAngle: '你是標準的「食神生財」潛力股，把你的興趣、品味、口才或內容變成作品，能幫你打造超強被動現金流。',
  },
  傷官: {
    title: '聰明反骨、最看不得蠢規則的天才叛逆者',
    darkSide: '你命帶「傷官」主導，眼光毒辣、反應極快、表達一針見血。你這輩子最痛苦的事就是「被不專業的人管」。只要沒把才華用對地方，就容易嘴上不饒人而引發人際損耗。',
    wealthAngle: '別去擠傳統死板跑道！個人 IP、創意、顧問、技術突破或獨立創業，才能把你的才華換成最高單價。',
  },
  正財: {
    title: '極度清醒、看透現實的務實精算師',
    darkSide: '你命局「正財」當權，對安全感與投入產出比極度敏感。你不吃畫大餅那套，誰真心對你好、哪件事能落地變現，你心裡都有一本清楚的帳。',
    wealthAngle: '你天生具備「把小錢滾成大資產」的複利體質，穩健本業＋紀律理財會讓你中年後身價遠超同齡人。',
  },
  偏財: {
    title: '眼裡全是商機、大方愛自由的資源獵人',
    darkSide: '你命帶「偏財」主局，格局大、懂人性、極度討厭被小錢斤斤計較。你很容易看穿市場風口，但有時過於自信或愛享樂，容易在順風時忘記留後路。',
    wealthAngle: '你的財運流通不會只來自固定薪資，副業、業務獎金與跨界合作才是你放寬財路的關鍵來源。',
  },
  正官: {
    title: '自律體面、暗自跟自己較勁的完美主義者',
    darkSide: '你命局「正官」氣盛，非常在意名譽、承諾與體面。你在外人眼裡永遠得體可靠，但內心常常被「我應該做到更好」的無形枷鎖勒得喘不過氣。',
    wealthAngle: '靠專業頭銜、大平台背書、管理職升遷或建立高信譽品牌，你的財富會跟著地位一起水漲船高。',
  },
  七殺: {
    title: '越亂越強、骨子裡藏著野心的孤狼將軍',
    darkSide: '你命帶「七殺」壓陣，天生自帶危機意識與強烈企圖心。平順無聊的日子反而會讓你焦慮，只有當你在解決高難度挑戰、掌控局面時，你才會覺得自己真的活著。',
    wealthAngle: '你是能打硬仗、賺大風險回報的命格。敢扛別人不敢扛的責任，你拿到的籌碼就是別人的好幾倍。',
  },
  正印: {
    title: '自帶護身符與書卷氣的貴人磁鐵',
    darkSide: '你命局「正印」透亮，內心善良、理解力強，關鍵時刻常有長輩或貴人拉你一把。但你的致命弱點是「想得太周全反而拖延行動」，常在觀望中錯過風口。',
    wealthAngle: '靠知識、證照、顧問、教學、品牌口碑或長輩平台資源變現，是最適合你的省力賺錢法。',
  },
  偏印: {
    title: '直覺神準、高冷疏離的深層洞察者',
    darkSide: '你命帶「偏印」主事，思維跳躍、防備心極強、一眼就能看透別人的套路。你很難真正融入膚淺的社交圈，寧願獨處研究自己感興趣的深奧領域。',
    wealthAngle: '越冷門、越需要高階洞察與非標準化思考的領域（策略、設計、研究、顧問、玄學），越能讓你賺到超額利潤。',
  },
};

const SPOUSE_PALACE_PROFILES: Record<
  string,
  { look: string; career: string; personality: string; venue: string }
> = {
  子: { look: '五官清秀靈動、眼神聰明帶點神祕感，皮膚偏白皙或氣質乾淨', career: '科技、媒體、金融、行銷或自由創作者', personality: '腦袋轉得快、重精神交流，外冷內熱且極度護短', venue: '朋友聚會、夜間活動、線上社群或進修課程' },
  丑: { look: '輪廓端正穩重、耐看型，穿著低調有質感', career: '金融財務、工程、醫療、不動產或大企業管理', personality: '慢熱但極重承諾，不愛甜言蜜語卻會用實際行動照顧你', venue: '工作場合、長輩親友介紹或共同合作專案' },
  寅: { look: '身形挺拔、眉眼有神、自帶陽光與行動派氣場', career: '創業家、管理層、業務開發、運動或跨國貿易', personality: '大方果斷、有上進心，喜歡帶你一起成長看世界', venue: '旅行途中、跨界交流、戶外活動或新環境初期' },
  卯: { look: '氣質溫潤優雅、笑容很有親和力，注重穿搭與生活美感', career: '設計、藝文、教育、品牌公關或精品服務業', personality: '細膩貼心、懂得提供情緒價值，重視生活儀式感', venue: '展覽、咖啡廳、興趣社團或共同好友牽線' },
  辰: { look: '氣場大氣、眼神有故事感，看起來比實際年齡更成熟可靠', career: '策略顧問、法律、科技管理、建築或資源整合', personality: '包容度高、格局寬廣，表面沉穩內心其實很有野心', venue: '職場升級場合、專業論壇或搬家/轉職前後' },
  巳: { look: '五官立體精緻、眼神帶電、舉手投足很有自信與魅力', career: '新媒體、商業談判、美學時尚、顧問或策略規劃領域', personality: '聰明機敏、嘴上不饒人但對你極度專情，佔有欲稍強', venue: '異地出差、聚餐派對、網路互動或跨領域合作' },
  午: { look: '亮眼吸睛、自帶聚光燈氣場，笑起來非常有感染力', career: '演藝傳播、主管職、創業、品牌主理人或能源科技', personality: '熱情直爽、愛憎分明，認定你就會高調偏愛你', venue: '熱鬧聚會、公開活動、朋友慶生或職場曝光場合' },
  未: { look: '氣質溫厚柔和、讓人一眼就覺得親切放鬆的暖系長相', career: '餐飲美學、醫療照護、教育、人資或家族事業', personality: '重感情、念舊、極有耐心，把你當家人一樣細水長流地疼', venue: '熟人介紹、溫馨小聚、藝文市集或生活圈重疊處' },
  申: { look: '俐落有型、眼神銳利聰明，自帶都會菁英或酷帥氣場', career: '科技工程、金融交易、法務、顧問或跨國商務', personality: '講效率、幽默風趣、反應極快，能陪你玩也能幫你出主意', venue: '出差旅途、職場交手、朋友飯局或換跑道時期' },
  酉: { look: '顏值與品味都在線、精緻乾淨，對穿搭和細節很講究', career: '金融、精品設計、律師、醫師或高階專業職人', personality: '外冷內熱、標準極高但一旦認定就極其忠誠，有點小傲嬌', venue: '質感餐廳、朋友高端局、專業進修或合作場合' },
  戌: { look: '眉宇間帶著正氣與可靠感，不浮誇但越看越有魅力', career: '管理、法政、科技研發、資安、心理或實體企業', personality: '忠誠護短、原則性強，表面嚴肅私底下對你反差萌', venue: '長期相處的圈子、共同志業、或低潮時拉你一把的場合' },
  亥: { look: '眼神溫柔深邃、氣質帶點文藝與神祕感，給人高度療癒力', career: '企劃、心理、藝術創作、跨國貿易或研究型領域', personality: '聰明包容、共情力強，懂你沒說出口的脆弱與委屈', venue: '水邊旅行、線上深聊、深夜聚會或靈性/藝文活動' },
};

const WUXING_PRESCRIPTION: Record<
  Wuxing,
  {
    direction: string;
    color: string;
    env: string;
    item: string;
    avoidDirection: string;
    avoidColor: string;
    avoidEnv: string;
    avoidHabit: string;
  }
> = {
  木: {
    direction: '東方、東南方（靠窗採光或有綠意處）',
    color: '墨綠、翠青、橄欖綠、原木色',
    env: '親近公園森林、木質調咖啡廳、早晨散步',
    item: '木質手串、綠幽靈／東陵玉、桌上小盆栽、書本筆記',
    avoidDirection: '長期背對東方或久待陰暗無採光角落',
    avoidColor: '整身過多深沉墨綠配雜亂色塊造成視覺壓迫',
    avoidEnv: '長期悶在潮濕不通風、堆滿舊雜物的空間',
    avoidHabit: '過度壓抑委屈不表達、把所有情緒悶在心裡',
  },
  火: {
    direction: '南方（明亮、陽光充足、高樓層）',
    color: '硃砂紅、酒紅、暖橘、暗紫、香檳金',
    env: '白天適度曬太陽、保持室內暖光、參與有正向能量的交流',
    item: '紅繩／硃砂飾品、香氛蠟燭、暖色桌燈、亮眼配件',
    avoidDirection: '長期處於悶熱西曬或強光刺眼的煩躁位置',
    avoidColor: '大面積高飽和螢光紅／橘引發急躁衝動',
    avoidEnv: '長期熬夜、在吵雜高壓且情緒對立的場合久留',
    avoidHabit: '在情緒上頭、睡眠不足時倉促做重大決定',
  },
  土: {
    direction: '中央、西南方、東北方（穩固安靜的空間）',
    color: '琥珀黃、大地棕、米杏、焦糖色、陶土色',
    env: '定期整理房間斷捨離、親近山林步道、建立規律作息',
    item: '黃水晶／琥珀、陶瓷茶具、厚實筆記本、質感皮件',
    avoidDirection: '長期處於動線混亂、堆滿雜物的中央走道或地下室',
    avoidColor: '全身暗沉土灰或過度沉重色系讓節奏變遲滯',
    avoidEnv: '環境一成不變、長期封閉社交而失去外界資訊',
    avoidHabit: '同時開太多戰線分心，或因固執己見拒絕調整計畫',
  },
  金: {
    direction: '西方、西北方（極簡俐落、通風乾爽處）',
    color: '玄白、鉑金、銀灰、香檳金、俐落黑白配',
    env: '保持桌面極簡乾淨、定期做重訓或結構化規劃、親近專業圈',
    item: '金屬腕錶、白水晶／銀飾、俐落金屬鋼筆、極簡質感包',
    avoidDirection: '長期坐在冷氣直吹、尖角對沖或冰冷空曠的位置',
    avoidColor: '整身冰冷純白／死灰且毫無暖色點綴，顯得過於疏離',
    avoidEnv: '過度內捲、只講輸贏與批判的高壓競爭環境',
    avoidHabit: '拖泥帶水不設界線，或語氣過硬傷到原本挺你的盟友',
  },
  水: {
    direction: '北方（靠水、流暢開闊、通風良好處）',
    color: '玄黑、午夜藍、深海靛、煙燻灰',
    env: '適度親近水岸散心、泡澡舒壓、保持跨界學習與流動感',
    item: '黑曜石／海藍寶、保溫隨行杯、深藍絲巾或低調黑金飾品',
    avoidDirection: '長期久待陰冷潮濕的北方角落或背水無靠之處',
    avoidColor: '大面積全黑、暗藍配陰沉色調，容易放大情緒低潮',
    avoidEnv: '長期日夜顛倒、獨自困在潮濕陰暗環境裡反覆胡思亂想',
    avoidHabit: '思慮過度卻遲遲不落地行動，或被不安情緒帶著跑',
  },
};

const DAYUN_SHISHEN_WEALTH: Record<string, { fav: string; unfav: string; neutral: string }> = {
  比肩: {
    fav: '「比肩」助身扛大局，適合靠個人招牌、獨立接案或帶隊衝業績，實力直接換回現金流。',
    unfav: '「比肩」分財考驗期，合夥與借貸最易生爭議；守住個人核心技能、帳目白紙黑字最穩。',
    neutral: '「比肩」穩紮穩打期，適合拉高專業壁壘與口碑，為下一階段談判累積籌碼。',
  },
  劫財: {
    fav: '「劫財」引動跨界人脈與大波段機會，適合資源整合與市場拓荒，但獲利後記得先鎖住本金。',
    unfav: '「劫財」易有人情破財、盲目跟風或衝動花費；務必設好財務底線與強迫儲蓄帳戶。',
    neutral: '「劫財」變動轉換期，人脈進出快，篩選能互利共贏的夥伴比盲目擴張更重要。',
  },
  食神: {
    fav: '「食神生財」黃金期！把作品、專業內容、審美或好口碑產品化，能打造穩定的長尾收入。',
    unfav: '「食神」過鬆易拖延或因過度追求舒適錯過窗口，需替自己設明確業績與產出期限。',
    neutral: '「食神」累積作品期，正財平穩，適合慢慢打磨副業與個人品牌資產。',
  },
  傷官: {
    fav: '「傷官」創意與突破力全開！適合跳脫舊框架、做高客單專業顧問、轉型或自創事業。',
    unfav: '「傷官」易因直言得罪主管或衝動裸辭；先備妥新舞台再換跑道，把鋒芒用在作品上。',
    neutral: '「傷官」技能升級期，適合學習新工具與跨領域能力，拉開與同齡人的差異化。',
  },
  正財: {
    fav: '「正財」到位！本業升遷、調薪與穩健財運流通同步放大，是累積實體資產與儲蓄的好窗口。',
    unfav: '「正財」偏緊期，賺的是辛苦錢，切忌高槓桿投機，守好緊急預備金與穩定現金流。',
    neutral: '「正財」踏實進帳期，收入可預期，適合做長期資產配置與財務健檢。',
  },
  偏財: {
    fav: '「偏財」開庫！獎金、分紅、商業合作與跨界副業機會大增，敢談籌碼就能讓收入跳階。',
    unfav: '「偏財」波動大，提防高報酬話術與過度擴張，資金控管比追高更關鍵。',
    neutral: '「偏財」試水溫期，可撥小額預算測試新商機，有正回饋再逐步加碼。',
  },
  正官: {
    fav: '「正官」名利雙收！適合考取權威資格、進大平台、升任管理職，信譽會直接轉成高薪。',
    unfav: '「正官」壓力偏重，易扛過多責任卻回報延遲；先談清權責與績效標準再接重擔。',
    neutral: '「正官」建立秩序期，規律累積資歷與信用，中後期自然迎來位置升級。',
  },
  七殺: {
    fav: '「七殺」轉化為破局魄力！敢接高難度專案或開疆闢土，能拿到遠超同儕的權力與分紅。',
    unfav: '「七殺」高壓考驗期，職場競爭激烈且易過勞；先穩住健康與退路，不打沒勝算的硬仗。',
    neutral: '「七殺」磨練實戰期，壓力雖在但成長極快，適合把危機處理練成你的核心籌碼。',
  },
  正印: {
    fav: '「正印」貴人護航！長輩、前輩或平台資源主動補位，適合靠知識、證照與顧問變現。',
    unfav: '「正印」過重易想太多而猶豫不決，錯失市場節奏；減少空想、先做小步驗證。',
    neutral: '「正印」沉澱進修期，適合充電、拿關鍵證照與重整長期職涯藍圖。',
  },
  偏印: {
    fav: '「偏印」洞察力變現！冷門專業、策略分析、研究設計與高階顧問能幫你賺到超額利潤。',
    unfav: '「偏印」易陷入孤軍奮戰或過度懷疑，記得多跟業界實務派交流、避免閉門造車。',
    neutral: '「偏印」深度打磨期，適合專注研究高門檻技能，打造難以被取代的專業護城河。',
  },
};

function formatBulletList(items: string[]): string {
  return items
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => `${i + 1}. ${line}`)
    .join('\n');
}

export function generateTianxinReport(
  input: BirthInput,
  chart: BaziChart,
  chessLifeChart: ChessLifeChart
): GeneratedReport {
  const name = input.name.trim() || '善信';
  const isDemo = input.id === 'order_tianxin_demo_001';
  const dm = chart.dayMaster;
  const dmWx = chart.dayMasterWuxing;
  const dmProfile = DAY_MASTER_PROFILES[dm] || DAY_MASTER_PROFILES['丙'];
  const tgProfile = TENGOD_DEEP[chart.dominantTenGod] || TENGOD_DEEP['正官'];
  const spouseProfile = SPOUSE_PALACE_PROFILES[chart.pillars.day.zhi] || SPOUSE_PALACE_PROFILES['午'];

  const fav1 = chart.favorableElements[0] || '火';
  const fav2 = chart.favorableElements[1] || '木';
  const unfav1 = chart.unfavorableElements[0] || '水';
  const favLabel = `喜用神「${fav1}、${fav2}」`;
  const favRx = WUXING_PRESCRIPTION[fav1];
  const unfavRx = WUXING_PRESCRIPTION[unfav1];

  // Weave all 8 chess stages with distinct chapter domains so every chapter's iceberg & remedies are 100% unique
  const w0 = weaveStageStory(chessLifeChart.stages[0], chart, name, 'essence'); // 總格
  const w1 = weaveStageStory(chessLifeChart.stages[1], chart, name, 'essence'); // 學習格 (11-20)
  const w2 = weaveStageStory(chessLifeChart.stages[2], chart, name, 'love');    // 情感格 (21-30)
  const w3 = weaveStageStory(chessLifeChart.stages[3], chart, name, 'career');  // 事業格 (31-40)
  const w4 = weaveStageStory(chessLifeChart.stages[4], chart, name, 'destiny'); // 41-50
  const w5 = weaveStageStory(chessLifeChart.stages[5], chart, name, 'destiny'); // 51-60
  const w6 = weaveStageStory(chessLifeChart.stages[6], chart, name, 'destiny'); // 61-70
  const w7 = weaveStageStory(chessLifeChart.stages[7], chart, name, 'destiny'); // 71-80

  const s2 = chessLifeChart.stages[2]; // 情感格

  // Build real DaYun wealth table rows — every row tailored to its Ten God (never repeating the same template!)
  const activeIdx = Math.max(
    0,
    chart.daYun.findIndex((d) => chart.currentAge <= d.endAge)
  );
  const selectedDaYuns = chart.daYun.slice(Math.max(0, activeIdx - 1), Math.max(0, activeIdx - 1) + 4);
  const wealthRows = selectedDaYuns.map((dy, rowIdx) => {
    const isFav = chart.favorableElements.includes(dy.ganWuxing) || chart.favorableElements.includes(dy.zhiWuxing);
    const isUnfav = chart.unfavorableElements.includes(dy.ganWuxing) && chart.unfavorableElements.includes(dy.zhiWuxing);
    const tag =
      chart.currentAge >= dy.startAge && chart.currentAge <= dy.endAge ? '（當前大運）' : '';
    const ssCopy = DAYUN_SHISHEN_WEALTH[dy.shishen] || DAYUN_SHISHEN_WEALTH['正財'];
    const baseDesc = isFav
      ? `喜用神到位！${ssCopy.fav}`
      : isUnfav
      ? `忌神壓力期：${ssCopy.unfav}`
      : `平穩轉換期：${ssCopy.neutral}`;
    const elementNote = `（大運五行：${dy.ganWuxing}${dy.zhiWuxing}，第 ${rowIdx + 1} 段檢視）`;
    return [
      `${dy.startAge}–${dy.endAge} 歲（虛歲）\n${dy.startYear}–${dy.endYear} 年`,
      `${dy.ganZhi}大運 · ${dy.shishen}${tag}`,
      `${baseDesc}${elementNote}`,
    ];
  });

  // 80-year full life script table combining all 8 Chess Stages + exact overlapping Bazi DaYun ages/years
  const stageBounds: Array<[number, number] | null> = [
    null,
    [11, 20],
    [21, 30],
    [31, 40],
    [41, 50],
    [51, 60],
    [61, 70],
    [71, 80],
  ];
  const life80Rows = chessLifeChart.stages.map((st, idx) => {
    const bounds = stageBounds[idx];
    let dyText = '流轉期';
    if (!bounds) {
      const cur = chart.currentDaYun || chart.daYun[0];
      dyText = cur
        ? `現走 ${cur.ganZhi}大運（${cur.shishen}）\n${cur.startAge}–${cur.endAge} 歲 · ${cur.startYear}–${cur.endYear}`
        : '全盤底色';
    } else {
      const [sStart, sEnd] = bounds;
      const overlapping = chart.daYun.filter((d) => d.endAge >= sStart && d.startAge <= sEnd);
      if (overlapping.length > 0) {
        dyText = overlapping
          .map((d) => `${d.ganZhi}（${d.shishen}｜${d.startAge}–${d.endAge}歲・${d.startYear}–${d.endYear}）`)
          .join('\n');
      } else {
        const fallbackDy = chart.daYun[Math.min(idx - 1, chart.daYun.length - 1)];
        dyText = fallbackDy
          ? `${fallbackDy.ganZhi}（${fallbackDy.shishen}｜${fallbackDy.startAge}–${fallbackDy.endAge}歲・${fallbackDy.startYear}–${fallbackDy.endYear}）`
          : '流轉期';
      }
    }
    const forms =
      Array.from(new Set(st.analysis.formations.map((f) => normalizeFormationName(f.name)))).join(
        '、'
      ) || '穩健平局';
    const bal = describeBalanceOutcome(st.analysis.gains, st.analysis.losses, 'overall');
    const centerGuide = getPieceGuide(st.analysis.pieces[0]);
    return [
      `${st.shortLabel}（${st.ageRange}）`,
      dyText,
      `主棋「${centerGuide.colorTag}」｜${bal.shortTag}\n格局：${forms}`,
    ];
  });

  // Rich Xiangqi interpretation layers (parallel with Bazi across 總格 / 事業 / 財運 / 感情)
  const xqOverallBoard = buildWholeBoardOverallBrief(chessLifeChart);
  const xqStage0 = buildStageXiangqiSummary(chessLifeChart.stages[0], 'overall');
  const xqCareer = buildStageXiangqiSummary(chessLifeChart.stages[3], 'career');
  const xqWealth = buildStageXiangqiSummary(chessLifeChart.stages[3], 'wealth');
  const xqLove = buildStageXiangqiSummary(s2, 'love');
  const totalBalance = describeBalanceOutcome(chessLifeChart.totalGains, chessLifeChart.totalLosses, 'overall');
  const centerBodyGuide = getPieceGuide(chessLifeChart.stages[0].analysis.pieces[0]);

  const curDy = chart.currentDaYun || chart.daYun[0];
  const bestFutureDy =
    chart.daYun.find(
      (d) =>
        d.endAge >= chart.currentAge &&
        (chart.favorableElements.includes(d.ganWuxing) || chart.favorableElements.includes(d.zhiWuxing))
    ) || chart.daYun[chart.daYun.length - 1];

  const sensitiveBlocks: ReportBlock[] = input.revealSensitiveWarnings
    ? [
        {
          type: 'callout',
          label: '⚠️ 特別揭露｜感情關卡與人生大劫破解法',
          tone: 'crimson',
          text: `${
            isDemo
              ? '以下示範完整終身命盤中「關卡與化解」的呈現方式，把最該留意預防的兩道關卡直接講明：'
              : '依你選擇願意面對完整真相，仙姑把最該防的兩道關卡直接講明：'
          }\n\n1. 感情與婚姻防線：${
            s2.analysis.formations.some(
              (f) =>
                f.name.includes('價值觀磨合') ||
                f.name.includes('\u5206\u96e2') ||
                f.name.includes('破壞') ||
                f.name.includes('偏桃花')
            )
              ? `情感格落出「${w2.formationTags.join('、')}」，疊加八字忌神「${unfav1}」流年時，極容易因為誤解、冷戰或外來干擾讓關係瞬間結冰。破解法：絕對不冷戰隔夜、重大財務各自透明、吵架不把第三人（親友／閨蜜）拉進來當裁判。`
              : `情感格沒有致命破局，真正的危機是「把委屈憋到極限突然斷聯」。破解法：不開心 24 小時內用平靜語氣講出口，別等心死了才攤牌。`
          }\n\n2. 身心節奏提醒（傳統象徵參考）：32 顆全盤總評為「${totalBalance.shortTag}」，${centerBodyGuide.bodySymbol} 逢忌神「${unfav1}」過旺的年份特別留意過勞、睡眠與情緒急躁，保留規律休息與日常排汗運動，並照第四章${favLabel}調頻，就能穩健度過。（本段僅作傳統文化與生活節奏參考，不作健康診斷或醫療建議。）`,
        },
      ]
    : [
        {
          type: 'callout',
          label: '🕊️ 依約封存｜感情重大磨合與人生關卡不揭露',
          tone: 'gold',
          text: '遵循天心仙姑排命盤守則第六條：你選擇「不想知道」感情重大磨合與人生關卡細節，仙姑尊重你的心念，此處僅保留正向開運與日常避雷指引。',
        },
      ];

  const chapters: ReportChapter[] = [
    // ================= CHAPTER 1 (3 STORY SECTIONS) =================
    {
      chapterNum: 1,
      badge: '第一章',
      title: '雙盤掀底：你演得越體面，心裡就越孤獨',
      hook: `「${name}，坐好。別拿你在外人面前那套懂事體面敷衍我——八字照出你的骨，32 顆象棋照出你的局，今天我一句不留情，全攤開給你看。」`,
      previewBullets: [
        { tag: '雙盤總覽 ☯️', text: `${dm}${dmWx}日主（${chart.strength}）× 32 顆象棋終身命盤全開` },
        { tag: '真實處境 🎭', text: `總格中央「${w0.centerSummary}」× 學習格「${w1.centerSummary}」揭露你反覆內耗的根源` },
        { tag: '注意與破解 🗡️', text: '點破你最容易吃暗虧的性格盲點，與天心親授破解之法' },
      ],
      summaryCard: {
        headline: `${dm}${dmWx}（${chart.strength}）× 總格中央「${w0.centerSummary}」`,
        takeaway: `你是「${dmProfile.archetype}」，別再替別人的情緒買單；守住界線並順著${favLabel}行動，局就會開始替你轉。`,
      },
      sections: [
        {
          id: 'ch1-s1',
          chapterNum: 1,
          sectionNum: 1,
          title: '四柱八字盤 × 32 顆象棋命盤：仙姑第一眼看到的你',
          speechBubble: `${dm}${dmWx}配總格中央「${w0.centerSummary}」…你這幾年，應該忍了不少委屈吧？`,
          subBubble: '四柱文字可點看辭典；下方 32 顆象棋命盤可點擊各階段切換檢視',
          image: '/images/ch1-essence.jpg',
          blocks: [
            { type: 'bazi_chart' },
            { type: 'chess_life_chart', initialStage: 0 },
            { type: 'heading', text: '先講一件你可能連好友都沒說過的事' },
            { type: 'paragraph', text: dmProfile.lateNightScene },
            { type: 'paragraph', text: dmProfile.coreTruth },
            ...(input.worryNote.trim()
              ? [
                  {
                    type: 'callout' as const,
                    label: isDemo ? '✦ 範例提問切入點' : '✦ 仙姑收下你的心事',
                    tone: 'crimson' as const,
                    text: isDemo
                      ? `本範例以「${input.worryNote.trim()}」為切入點——對照總格棋面，卡住的往往不是不夠努力，而是用「消耗自己」的方式打牌。完整終身命盤會依你的真實提問逐章拆局。`
                      : `你進壇前寫下的那句話（「${input.worryNote.trim()}」），跟你的總格棋面幾乎完全吻合——你現在卡住的點，不是你不夠努力，而是你一直在用「消耗自己」的方式打這副牌。往下看，仙姑一步步幫你拆局。`,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'ch1-s2',
          chapterNum: 1,
          sectionNum: 2,
          title: `你從不讓外人看穿的內心戲（總格 × 學習格深解）`,
          speechBubble: '別裝了，總格跟 11–20 歲學習格早就把你怎麼長成今天的樣子寫清楚了。',
          image: '/images/ch1-essence.jpg',
          blocks: [
            { type: 'heading', text: `1. 八字「${chart.dominantTenGod}」× 象棋「總格」：你的底層劇本` },
            { type: 'paragraph', text: tgProfile.darkSide },
            { type: 'paragraph', text: xqOverallBoard },
            ...w0.storyParagraphs.map((text): ReportBlock => ({ type: 'paragraph', text })),
            {
              type: 'callout',
              label: `♟️ 總格五棋逐隻解讀（${xqStage0.piecesText}）`,
              tone: 'gold',
              text: `${xqStage0.perPieceNotes.join('\n')}\n\n${xqStage0.formationsText}`,
            },
            { type: 'heading', text: `2. 回看 11–20 歲「學習格」：你防衛機制的起點` },
            {
              type: 'paragraph',
              text: `你的「學習格（11–20 歲）」中央坐著「${w1.centerSummary}」（${w1.balanceSummary}），外圍環繞「${w1.surroundSummary}」。${w1.storyParagraphs[2] || w1.storyParagraphs[0]} 這也是為什麼你長大之後，明明渴望被理解，卻總是在關鍵時刻先武裝起來——${dmProfile.insecurity}`,
            },
          ],
        },
        {
          id: 'ch1-s3',
          chapterNum: 1,
          sectionNum: 3,
          title: '第一章深挖：冰山下的真正問題 × 天心破解之法',
          speechBubble: '表面問題只是冰山一角——先看見水面下真正的卡點，破解才會真的見效。',
          image: '/images/ch1-essence.jpg',
          blocks: [
            {
              type: 'callout',
              label: '⚠️ 第一章注意事項（性格與人際地雷）',
              tone: 'crimson',
              text: formatBulletList(w0.warnings),
            },
            {
              type: 'callout',
              label: '🧊 冰山下的真正問題（你沒說出口的深層卡點）',
              tone: 'iceberg',
              text: w0.icebergParagraphs.join('\n\n'),
            },
            {
              type: 'callout',
              label: '🗡️ 天心仙姑破解之法（對準冰山根源拆局）',
              tone: 'gold',
              text: formatBulletList(w0.remedies),
            },
          ],
        },
      ],
    },

    // ================= CHAPTER 2 (3 STORY SECTIONS) =================
    {
      chapterNum: 2,
      badge: '第二章',
      title: '財富與事業戰場：為什麼你拚命扛，錢卻總在最後溜走？',
      hook: `「談錢不俗氣，白忙才委屈。八字看你天生財庫多大，象棋『事業格』直接照出你在職場與財運上，到底是自己贏局，還是替別人做嫁衣。」`,
      previewBullets: [
        { tag: '事業格直擊 ♟️', text: `事業格中央「${w3.centerSummary}」× ${w3.balanceSummary}` },
        { tag: '大運財運表 📈', text: '真實十年大運轉折時間軸——何時該放大佈局、何時該鎖財' },
        { tag: '漏財與破解 💰', text: '職場人際損耗、漏財盲點與穩健守財的天心破局法' },
      ],
      summaryCard: {
        headline: `${favLabel}生財｜事業格 ${w3.balanceSummary}`,
        takeaway: `順著${favLabel}放大核心籌碼，避開忌神「${unfav1}」流年的人情破財，財務節奏就能站穩。`,
      },
      sections: [
        {
          id: 'ch2-s1',
          chapterNum: 2,
          sectionNum: 1,
          title: `象棋「事業格（31–40 歲）」× 八字財富引擎`,
          speechBubble: '別再傻傻苦幹了——先看清楚你的事業格，到底怎麼打才能賺到大錢。',
          image: '/images/ch2-wealth.jpg',
          blocks: [
            { type: 'chess_life_chart', initialStage: 3 },
            { type: 'heading', text: '1. 你的先天賺錢體質（別走錯跑道）' },
            { type: 'paragraph', text: dmProfile.wealthStyle },
            { type: 'paragraph', text: `再加上你八字以「${chart.dominantTenGod}」當令：${tgProfile.wealthAngle}` },
            { type: 'heading', text: `2. 象棋「事業格」解讀：態度、貴人來源與成局方式` },
            { type: 'paragraph', text: xqCareer.formationsText },
            ...w3.storyParagraphs.map((text): ReportBlock => ({ type: 'paragraph', text })),
            {
              type: 'callout',
              label: `♟️ 事業格五棋與財運流通解讀（${xqWealth.piecesText}）`,
              tone: 'gold',
              text: `【事業態度與棋子特質】\n${xqCareer.perPieceNotes.join('\n')}\n\n【財運流通與守財方式（不作投資建議）】\n${xqWealth.perPieceNotes.join('\n')}\n\n【事業財運收穫與付出】${xqWealth.balanceText}`,
            },
          ],
        },
        {
          id: 'ch2-s2',
          chapterNum: 2,
          sectionNum: 2,
          title: '你的真實十年大運・財運轉折時間表',
          speechBubble: '努力要踩在風口上才值錢——把你這幾十年最能賺錢的窗口圈起來。',
          image: '/images/ch2-wealth.jpg',
          blocks: [
            {
              type: 'table',
              caption: '📊 八字真實大運・財運轉折時間表',
              headers: ['年齡・年份', '大運・十神', '財運進來的形式'],
              rows: wealthRows,
            },
            { type: 'heading', text: '誰是你的真貴人？誰在暗中分走你的財？' },
            {
              type: 'paragraph',
              text: `你的財運貴人自帶「${fav1}／${fav2}」氣場——他們不講虛假捧殺，會直接給你資源、幫你介紹大單或點破你的商業盲點。相對地，逢忌神「${unfav1}」流年時，身邊最容易出現「只會畫大餅、借錢周轉、或拉你入坑」的人情損友，切記守住口袋。`,
            },
            {
              type: 'callout',
              label: `♟️ 象棋財運流通與守財解讀（${xqWealth.piecesText}）`,
              tone: 'gold',
              text: `【棋子財運特質（只講財運流通與守財方式，不作投資建議）】\n${xqWealth.perPieceNotes.join('\n')}\n\n【財運收穫與付出】\n${xqWealth.balanceText}\n\n${xqWealth.formationsText}`,
            },
          ],
        },
        {
          id: 'ch2-s3',
          chapterNum: 2,
          sectionNum: 3,
          title: '財富冰山下的卡點 × 天心生財破解之法',
          speechBubble: '留不住錢往往不是你不夠拚，是你冰山下那個「不敢要回報」的念頭在漏財。',
          image: '/images/ch2-wealth.jpg',
          blocks: [
            {
              type: 'callout',
              label: '⚠️ 事業與財運注意事項（避開漏財與白忙）',
              tone: 'crimson',
              text: formatBulletList(w3.warnings),
            },
            {
              type: 'callout',
              label: '🧊 財富與事業・冰山下的真正問題',
              tone: 'iceberg',
              text: w3.icebergParagraphs.join('\n\n'),
            },
            {
              type: 'callout',
              label: '🗡️ 天心仙姑生財破解之法（對準冰山根源拆局）',
              tone: 'gold',
              text: formatBulletList([
                ...w3.remedies.slice(0, 3),
                `【強制鎖財令】針對冰山下的漏財慣性：每筆大額進帳立刻切出 20% 轉進「動不了的資產或定存」，先把錢留住，再談放大格局。`,
              ]),
            },
          ],
        },
      ],
    },

    // ================= CHAPTER 3 (3 STORY SECTIONS) =================
    {
      chapterNum: 3,
      badge: '第三章',
      title: '感情婚姻與正緣劇本：你愛上的到底是人，還是執念？',
      hook: `「嘴巴說想單身或寧缺勿濫，我聽過太多遍了。八字夫妻宮畫出你靈魂深處渴望的那個人，象棋『情感格』直接照出你們相愛相殺的真實劇情。」`,
      previewBullets: [
        { tag: '正緣檔案 📮', text: `八字夫妻宮「${chart.pillars.day.zhi}」揭露另一半的外貌、職業與相遇畫面` },
        { tag: '情感格實境 ♟️', text: `情感格中央「${w2.centerSummary}」× ${w2.balanceSummary}` },
        { tag: '斬雷與破解 💘', text: '拆解你的戀愛鬼打牆模式，給你最直接也最護短的破解心法' },
      ],
      summaryCard: {
        headline: `夫妻宮「${chart.pillars.day.zhi}」× 情感格「${w2.centerSummary}」`,
        takeaway: `真正適合你的人不會讓你每天猜心內耗；守住底線、別把正緣位置留給消耗你的人。`,
      },
      sections: [
        {
          id: 'ch3-s1',
          chapterNum: 3,
          sectionNum: 1,
          title: `夫妻宮「${chart.pillars.day.zhi}」正緣檔案 × 象棋「情感格（21–30 歲）」`,
          speechBubble: '睜大眼睛看清楚這份正緣檔案，別再把消耗你的爛桃花當成真愛。',
          image: '/images/ch3-love.jpg',
          blocks: [
            { type: 'chess_life_chart', initialStage: 2 },
            {
              type: 'table',
              caption: `📮 ${name} 的專屬正緣檔案`,
              headers: ['檔案項目', '正緣特徵解析'],
              rows: [
                ['外貌與氣質', spouseProfile.look],
                ['職業與領域', spouseProfile.career],
                ['核心性格', spouseProfile.personality],
                ['高機率相遇場景', spouseProfile.venue],
                [
                  '緣分升溫時機',
                  `當流年或月份走到「${fav1}／${fav2}」旺相時，主動跳脫固定生活圈的三個月內，最容易一拍即合。`,
                ],
              ],
            },
          ],
        },
        {
          id: 'ch3-s2',
          chapterNum: 3,
          sectionNum: 2,
          title: '你在感情裡反覆重演的鬼打牆劇本',
          speechBubble: '你不是沒人愛，你是太容易在關係裡把自己縮得太小、或忍得太久。',
          image: '/images/ch3-love.jpg',
          blocks: [
            { type: 'heading', text: `1. 象棋「桃花格五隻」逐隻紅黑解讀與格局（${w2.balanceSummary}）` },
            {
              type: 'callout',
              label: `🌸 桃花格五隻逐隻解析（${xqLove.piecesText}）`,
              tone: 'crimson',
              text: `${xqLove.perPieceNotes.join('\n')}\n\n${xqLove.formationsText}`,
            },
            ...w2.storyParagraphs.map((text): ReportBlock => ({ type: 'paragraph', text })),
            { type: 'heading', text: '2. 你的戀愛死穴與致命魅力' },
            { type: 'paragraph', text: `【你最常踩的坑】${dmProfile.loveTrap}` },
            { type: 'paragraph', text: `【你最無可取代的魅力】${dmProfile.loveWeapon}` },
          ],
        },
        {
          id: 'ch3-s3',
          chapterNum: 3,
          sectionNum: 3,
          title: '感情冰山下的真相 × 天心斬爛桃花破解之法',
          speechBubble: '先看穿你在關係裡最怕失去什麼，你才不會一次次愛上同一個坑。',
          image: '/images/ch3-love.jpg',
          blocks: [
            {
              type: 'callout',
              label: '⚠️ 感情與人際注意事項',
              tone: 'crimson',
              text: formatBulletList(w2.warnings),
            },
            {
              type: 'callout',
              label: '🧊 感情與關係・冰山下的真正問題',
              tone: 'iceberg',
              text: w2.icebergParagraphs.join('\n\n'),
            },
            {
              type: 'callout',
              label: '🗡️ 天心仙姑感情破解之法（對準冰山根源拆局）',
              tone: 'gold',
              text: formatBulletList(w2.remedies),
            },
            ...sensitiveBlocks,
          ],
        },
      ],
    },

    // ================= CHAPTER 4 (3 STORY SECTIONS) =================
    {
      chapterNum: 4,
      badge: '第四章',
      title: '41–80 歲後半生大局：熬過卡關後，真正屬於你的翻身劇本',
      hook: `「把視野拉到 80 歲，你就會明白——現在讓你睡不著的那道關卡，不過是整場大戲裡逼你升級的轉場。來看看你的後半生怎麼越走越穩。」`,
      previewBullets: [
        { tag: '80 歲全景表 ⏳', text: '八字十年大運 × 32 顆象棋 1–80 歲生命劇本一次攤開' },
        { tag: '41–80 歲實戰 🌿', text: '中年轉折、熟成收割、晚年福祿與健康警訊逐段拆解' },
        { tag: '用神處方 💊', text: `天心仙姑親開：${favLabel}日常調頻指南 × 忌神「${unfav1}」避雷表` },
      ],
      summaryCard: {
        headline: `${favLabel}｜忌神「${unfav1}」`,
        takeaway: `往「${favRx.direction.slice(0, 6)}」與「${favRx.color.slice(0, 8)}」調頻，順著黃金大運把後半生走成最自在的大局。`,
      },
      sections: [
        {
          id: 'ch4-s1',
          chapterNum: 4,
          sectionNum: 1,
          title: '1–80 歲雙盤生命劇本全景圖',
          speechBubble: '站在高處看清整場人生棋局，你就不會再被眼前的迷霧嚇慌。',
          image: '/images/ch4-destiny.jpg',
          blocks: [
            {
              type: 'table',
              caption: `📜 ${name} 0–80 歲雙盤對照生命劇本總覽（註：八字大運依節氣起運採虛歲，與象棋 32 支每十年一格交錯對照）`,
              headers: ['象棋生命階段', '重疊八字大運（虛歲・西元年）', '象棋盤勢與格局'],
              rows: life80Rows,
            },
            { type: 'heading', text: `你現在站在「${curDy?.ganZhi || '轉換'}大運」（${curDy?.startAge}–${curDy?.endAge} 歲・${curDy?.startYear}–${curDy?.endYear}）` },
            {
              type: 'paragraph',
              text: `今年虛歲 ${chart.currentAge} 歲，正走「${curDy?.ganZhi || ''}」大運（${curDy?.startYear}–${curDy?.endYear} 年），天干引動「${curDy?.shishen || ''}」。接下來最關鍵的黃金加速窗落在 ${bestFutureDy?.startYear}–${bestFutureDy?.endYear} 年（${bestFutureDy?.ganZhi}大運，${bestFutureDy?.startAge}–${bestFutureDy?.endAge} 歲），屆時${favLabel}全面到位，過去積累的實力與人脈將迎來變現期。`,
            },
          ],
        },
        {
          id: 'ch4-s2',
          chapterNum: 4,
          sectionNum: 2,
          title: '41–80 歲四階段劇情：轉折、收割、福祿與健康破解',
          speechBubble: '人生下半場拼的不是蠻力，是眼界、底氣跟把身體顧好。',
          image: '/images/ch4-destiny.jpg',
          blocks: [
            { type: 'heading', text: `1. 41–50 歲・中年轉折定位（中央「${w4.centerSummary}」｜${w4.balanceSummary}）` },
            {
              type: 'paragraph',
              text: `進入 41–50 歲事業與家庭雙重轉折期，外圍由「${w4.surroundSummary}」牽動。${w4.storyParagraphs[2] || w4.storyParagraphs[0]} 本段最該防：${w4.warnings[0]} 破解行動：${w4.remedies[3] || w4.remedies[0]}`,
            },
            { type: 'heading', text: `2. 51–60 歲・熟成收割期（中央「${w5.centerSummary}」｜${w5.balanceSummary}）` },
            {
              type: 'paragraph',
              text: `走到 51–60 歲資源整合與成果收割段，盤面呈現「${w5.formationTags.join('、') || '穩健積累局'}」。${w5.storyParagraphs[1]} 本段提醒：${w5.warnings[1] || w5.warnings[0]} 穩局關鍵：${w5.remedies[1] || w5.remedies[0]}`,
            },
            { type: 'heading', text: `3. 61–70 歲・穩健傳承期（中央「${w6.centerSummary}」｜${w6.balanceSummary}）` },
            {
              type: 'paragraph',
              text: `來到 61–70 歲由衝刺轉向守成與傳承，中央「${w6.centerSummary}」搭配外圍「${w6.surroundSummary}」。${w6.storyParagraphs[2] || w6.storyParagraphs[1]} 健康與心態注意：減少替晚輩或他人過度操心，把體力與現金流留給自己；順著${favLabel}維持規律作息。`,
            },
            { type: 'heading', text: `4. 71–80 歲・自在享福期（中央「${w7.centerSummary}」｜${w7.balanceSummary}）` },
            {
              type: 'paragraph',
              text: `步入 71–80 歲晚年福祿段，本格以「${w7.centerSummary}」收尾（${w7.formationTags.join('、') || '平穩安和局'}）。把前半生的得失完全放下，保持固定健檢、輕度活動與好心情，就是晚年最穩的福氣。`,
            },
          ],
        },
        {
          id: 'ch4-s3',
          chapterNum: 4,
          sectionNum: 3,
          title: `開運行動清單：${favLabel}調頻處方 × 忌神「${unfav1}」避雷表`,
          speechBubble: '看見因，走出局。把這張行動處方落實到日常裡，從今天起穩步調整你的節奏。',
          image: '/images/ch4-destiny.jpg',
          blocks: [
            {
              type: 'table',
              caption: `💊 ${name} 專屬：${favLabel}開運處方 × 忌神「${unfav1}」避雷表`,
              headers: ['生活維度', `主用神「${fav1}」（多做加分）`, `忌神「${unfav1}」（明確避雷）`],
              rows: [
                ['方位與座位', favRx.direction, unfavRx.avoidDirection],
                ['穿搭與色彩', favRx.color, unfavRx.avoidColor],
                ['日常環境', favRx.env, unfavRx.avoidEnv],
                ['隨身物品', favRx.item, '堆積破損舊物、雜亂無章的桌面或讓自己煩躁的物件'],
                ['行動心法', `順著${favLabel}節奏建立每週固定行動`, unfavRx.avoidHabit],
              ],
            },
            {
              type: 'callout',
              label: '🧊 後半生大局・冰山下的真正問題',
              tone: 'iceberg',
              text: w4.icebergParagraphs.join('\n\n'),
            },
            {
              type: 'callout',
              label: '🗡️ 天心仙姑行動破解清單（對準冰山根源 × 用神調頻）',
              tone: 'gold',
              text: `${formatBulletList(w4.remedies)}\n\n【傳統象棋身體象徵參考】${centerBodyGuide.bodySymbol}（本項僅作傳統文化象徵參考，不構成任何健康診斷或醫療建議。）\n\n${name}，32 顆終身命盤總評為「${totalBalance.shortTag}」——把冰山下的執念放下、順著${favLabel}踏實執行，天心仙姑陪你走出屬於自己的好局。`,
            },
          ],
        },
      ],
    },
  ];

  return {
    id: input.id,
    input,
    chart,
    chessLifeChart,
    chapters,
    createdAt: input.createdAt,
  };
}

interface AiLifeNarrative {
  ch1?: {
    lateNightStory?: string;
    deepDrama?: string;
    warnings?: string[];
    iceberg?: string;
    remedies?: string[];
  };
  ch2?: {
    wealthDrama?: string;
    warnings?: string[];
    iceberg?: string;
    remedies?: string[];
  };
  ch3?: {
    loveDrama?: string;
    warnings?: string[];
    iceberg?: string;
    remedies?: string[];
  };
  ch4?: {
    secondHalfDrama?: string;
    iceberg?: string;
    remedies?: string[];
  };
}

/**
 * Enhances a freshly generated report with bespoke Gemini 2.5 Flash narratives
 * via our secure Cloudflare Worker backend (/api/ai/life-report).
 * Falls back cleanly to the deterministic rule-based report if unconfigured or offline.
 */
export async function enhanceReportWithBackendAI(
  baseReport: GeneratedReport
): Promise<GeneratedReport> {
  try {
    const { input, chart, chessLifeChart } = baseReport;
    const baziSummary = [
      `四柱：${chart.pillars.year.gan}${chart.pillars.year.zhi}年 / ${chart.pillars.month.gan}${chart.pillars.month.zhi}月 / ${chart.pillars.day.gan}${chart.pillars.day.zhi}日 / ${chart.pillars.hour.gan}${chart.pillars.hour.zhi}時`,
      `日主：${chart.dayMaster}${chart.dayMasterWuxing}（${chart.strength}，生助佔比 ${chart.strengthScore}%）`,
      `主格十神：${chart.dominantTenGod}；夫妻宮：${chart.pillars.day.zhi}（${chart.pillars.day.zhiShishen}）`,
      `喜用神：${chart.favorableElements.join('、')}；忌神：${chart.unfavorableElements.join('、')}`,
      `神煞：${chart.shenShaAll.join('、') || '無'}`,
      `目前年齡：約 ${chart.currentAge} 歲，當前大運：${chart.currentDaYun ? `${chart.currentDaYun.ganZhi}（${chart.currentDaYun.startAge}-${chart.currentDaYun.endAge}歲，${chart.currentDaYun.shishen}）` : '轉換期'}`,
    ].join('\n');

    const chessStagesSummary = chessLifeChart.stages
      .map((s) => {
        const p = s.analysis.pieces;
        const forms = s.analysis.formations
          .map((f) => `${f.name}（${f.description.slice(0, 80)}…）`)
          .join('；');
        return `${s.title}(${s.ageRange}): 中${p[0].character}/左${p[1].character}/右${p[2].character}/上${p[3].character}${p[4] ? `/下${p[4].character}` : ''}，收穫${s.analysis.gains} vs 付出${s.analysis.losses}，格局：${forms || '無特殊格局'}`;
      })
      .join('\n');

    const res = await fetch('/api/ai/life-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: input.name,
        gender: input.gender,
        focusArea: input.focusArea,
        worryNote: input.worryNote,
        revealSensitiveWarnings: Boolean(input.revealSensitiveWarnings),
        baziSummary,
        chessStagesSummary,
      }),
    });

    if (!res.ok) return baseReport;
    const data = (await res.json()) as { ok?: boolean; narrative?: AiLifeNarrative };
    if (!data.ok || !data.narrative) return baseReport;

    const ai = data.narrative;
    const chapters = baseReport.chapters.map((ch) => ({
      ...ch,
      sections: ch.sections.map((sec) => ({ ...sec, blocks: [...sec.blocks] })),
    }));

    // Merge Chapter 1 AI narrative
    if (ai.ch1) {
      if (ai.ch1.lateNightStory) {
        const s1 = chapters[0].sections[0];
        const pIdx = s1.blocks.findIndex((b) => b.type === 'paragraph');
        if (pIdx !== -1) s1.blocks[pIdx] = { type: 'paragraph', text: ai.ch1.lateNightStory };
      }
      if (ai.ch1.deepDrama) {
        const s2 = chapters[0].sections[1];
        s2.blocks.splice(1, 0, {
          type: 'callout',
          label: '✦ 天心仙姑 AI 親批・雙盤深層劇情',
          tone: 'gold',
          text: ai.ch1.deepDrama,
        });
      }
      const s3 = chapters[0].sections[2];
      if (ai.ch1.warnings?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'crimson');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch1.warnings) };
        }
      }
      if (ai.ch1.iceberg) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'iceberg');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: ai.ch1.iceberg };
        }
      }
      if (ai.ch1.remedies?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'gold');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch1.remedies) };
        }
      }
    }

    // Merge Chapter 2 AI narrative
    if (ai.ch2) {
      if (ai.ch2.wealthDrama) {
        chapters[1].sections[0].blocks.splice(2, 0, {
          type: 'callout',
          label: '✦ 天心仙姑 AI 親批・財富與職場實境',
          tone: 'gold',
          text: ai.ch2.wealthDrama,
        });
      }
      const s3 = chapters[1].sections[2];
      if (ai.ch2.warnings?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'crimson');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch2.warnings) };
        }
      }
      if (ai.ch2.iceberg) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'iceberg');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: ai.ch2.iceberg };
        }
      }
      if (ai.ch2.remedies?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'gold');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch2.remedies) };
        }
      }
    }

    // Merge Chapter 3 AI narrative
    if (ai.ch3) {
      if (ai.ch3.loveDrama) {
        chapters[2].sections[1].blocks.splice(1, 0, {
          type: 'callout',
          label: '✦ 天心仙姑 AI 親批・感情與人際劇本',
          tone: 'gold',
          text: ai.ch3.loveDrama,
        });
      }
      const s3 = chapters[2].sections[2];
      if (ai.ch3.warnings?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'crimson');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch3.warnings) };
        }
      }
      if (ai.ch3.iceberg) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'iceberg');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: ai.ch3.iceberg };
        }
      }
      if (ai.ch3.remedies?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'gold');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch3.remedies) };
        }
      }
    }

    // Merge Chapter 4 AI narrative
    if (ai.ch4) {
      if (ai.ch4.secondHalfDrama) {
        chapters[3].sections[1].blocks.unshift({
          type: 'callout',
          label: '✦ 天心仙姑 AI 親批・41–80 歲後半生總劇本',
          tone: 'gold',
          text: ai.ch4.secondHalfDrama,
        });
      }
      const s3 = chapters[3].sections[2];
      if (ai.ch4.iceberg) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'iceberg');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: ai.ch4.iceberg };
        }
      }
      if (ai.ch4.remedies?.length) {
        const idx = s3.blocks.findIndex((b) => b.type === 'callout' && b.tone === 'gold');
        if (idx !== -1 && s3.blocks[idx].type === 'callout') {
          s3.blocks[idx] = { ...s3.blocks[idx], text: formatBulletList(ai.ch4.remedies) };
        }
      }
    }

    return { ...baseReport, chapters };
  } catch {
    return baseReport;
  }
}

/**
 * Purely additive upgrade for previously saved reports in D1/localStorage:
 * 1) Preserves 100% of existing narratives and AI paragraphs.
 * 2) Guarantees ALL 4 chapters' final sections (1-3, 2-3, 3-3, 4-3) have a
 *    chapter-specific `tone: 'iceberg'` block WITH 3-layer formation explanations
 *    (在你身上長什麼樣 / 冰山下為什麼會這樣 / 你可以做什麼).
 * 3) Appends missing v2 per-piece red/black & 3-layer formation callouts to
 *    Chapters 1 (總格), 2 (事業＆財運 Page 7 & Page 8), 3 (感情), and 4 (身體象徵).
 */
export function upgradeSavedReportWithXiangqiV2(report: GeneratedReport): GeneratedReport {
  if (!report?.chessLifeChart?.stages || report.chessLifeChart.stages.length < 5) {
    return report;
  }

  const s0 = report.chessLifeChart.stages[0];
  const s2 = report.chessLifeChart.stages[2];
  const s3 = report.chessLifeChart.stages[3];
  const s4 = report.chessLifeChart.stages[4];
  const ownerName = report.input?.name || '你';

  const w0 = weaveStageStory(s0, report.chart, ownerName, 'essence');
  const w3 = weaveStageStory(s3, report.chart, ownerName, 'career');
  const w2 = weaveStageStory(s2, report.chart, ownerName, 'love');
  const w4 = weaveStageStory(s4, report.chart, ownerName, 'destiny');

  const xqOverallBoard = buildWholeBoardOverallBrief(report.chessLifeChart);
  const xqStage0 = buildStageXiangqiSummary(s0, 'overall');
  const xqCareer = buildStageXiangqiSummary(s3, 'career');
  const xqWealth = buildStageXiangqiSummary(s3, 'wealth');
  const xqLove = buildStageXiangqiSummary(s2, 'love');
  const centerBodyGuide = getPieceGuide(s0.analysis.pieces[0]);

  const chapterIcebergMeta: Array<{
    label: string;
    woven: ReturnType<typeof weaveStageStory>;
  }> = [
    { label: '🧊 冰山下的真正問題（性格與內耗的深層卡點）', woven: w0 },
    { label: '🧊 財富與事業・冰山下的真正問題', woven: w3 },
    { label: '🧊 感情與關係・冰山下的真正問題', woven: w2 },
    { label: '🧊 後半生大局・冰山下的真正問題', woven: w4 },
  ];

  const chapters = report.chapters.map((ch, chIdx) => ({
    ...ch,
    sections: ch.sections.map((sec, secIdx) => {
      const blocks = [...sec.blocks];
      const hasLabel = (kw: string) =>
        blocks.some((b) => b.type === 'callout' && b.label.includes(kw));

      // Per-chapter additive Xiangqi piece & 3-layer formation callouts
      if (chIdx === 0 && secIdx === 1 && !hasLabel('總格五棋逐隻解讀')) {
        blocks.push({
          type: 'callout',
          label: `♟️ 總格五棋逐隻解讀（${xqStage0.piecesText}）`,
          tone: 'gold',
          text: `${xqOverallBoard}\n\n${xqStage0.perPieceNotes.join('\n')}\n\n${xqStage0.formationsText}`,
        });
      } else if (chIdx === 1 && secIdx === 0 && !hasLabel('事業格五棋與財運流通解讀')) {
        blocks.push({
          type: 'callout',
          label: `♟️ 事業格五棋與財運流通解讀（${xqWealth.piecesText}）`,
          tone: 'gold',
          text: `${xqCareer.formationsText}\n\n【事業態度與棋子特質】\n${xqCareer.perPieceNotes.join('\n')}\n\n【財運流通與守財方式（不作投資建議）】\n${xqWealth.perPieceNotes.join('\n')}\n\n【事業財運收穫與付出】${xqWealth.balanceText}`,
        });
      } else if (chIdx === 1 && secIdx === 1 && !hasLabel('象棋財運流通與守財解讀')) {
        blocks.push({
          type: 'callout',
          label: `♟️ 象棋財運流通與守財解讀（${xqWealth.piecesText}）`,
          tone: 'gold',
          text: `【棋子財運特質（只講財運流通與守財方式，不作投資建議）】\n${xqWealth.perPieceNotes.join('\n')}\n\n【財運收穫與付出】\n${xqWealth.balanceText}\n\n${xqWealth.formationsText}`,
        });
      } else if (chIdx === 2 && secIdx === 1 && !hasLabel('桃花格五隻逐隻解析')) {
        blocks.push({
          type: 'callout',
          label: `🌸 桃花格五隻逐隻解析（${xqLove.piecesText}）`,
          tone: 'crimson',
          text: `${xqLove.perPieceNotes.join('\n')}\n\n${xqLove.formationsText}`,
        });
      }

      // Guarantee EVERY chapter's final section (1-3, 2-3, 3-3, 4-3) has a chapter-specific 冰山 block + 3-layer formations
      if (secIdx === 2 && chIdx < chapterIcebergMeta.length) {
        const meta = chapterIcebergMeta[chIdx];
        const freshIcebergText = meta.woven.icebergParagraphs.join('\n\n');
        const icebergIdx = blocks.findIndex(
          (b) => b.type === 'callout' && b.tone === 'iceberg'
        );
        if (icebergIdx === -1) {
          // Old saved report had NO iceberg block at all -> insert right before the gold remedy block
          const remedyIdx = blocks.findIndex(
            (b) => b.type === 'callout' && b.tone === 'gold'
          );
          const newBlock: ReportBlock = {
            type: 'callout',
            label: meta.label,
            tone: 'iceberg',
            text: freshIcebergText,
          };
          if (remedyIdx !== -1) {
            blocks.splice(remedyIdx, 0, newBlock);
          } else {
            blocks.push(newBlock);
          }
        } else {
          const existing = blocks[icebergIdx];
          if (existing.type === 'callout' && !existing.text.includes('在你身上長什麼樣')) {
            // Preserve existing AI/original iceberg text and append the 3-layer formation deep guide
            const formationLayerOnly = meta.woven.icebergParagraphs
              .filter((p) => p.includes('在你身上長什麼樣'))
              .join('\n\n');
            if (formationLayerOnly) {
              blocks[icebergIdx] = {
                ...existing,
                text: `${existing.text}\n\n${formationLayerOnly}`,
              };
            }
          }
        }
      }

      if (chIdx === 3 && secIdx === 2 && !hasLabel('傳統象棋身體象徵參考')) {
        blocks.push({
          type: 'callout',
          label: '🌿 傳統象棋身體象徵參考（僅作文化參考）',
          tone: 'gold',
          text: `${centerBodyGuide.bodySymbol}（本項僅作傳統文化象徵參考，不構成任何健康診斷或醫療建議。）`,
        });
      }

      return { ...sec, blocks };
    }),
  }));

  return { ...report, chapters };
}
