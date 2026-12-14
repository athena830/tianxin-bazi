import type { BaziChart, BirthInput, GeneratedReport, ReportBlock, ReportChapter, Wuxing } from '../types/bazi';
import type { ChessLifeChart, ChessLifeStage } from './chessEngine';

interface DayMasterProfile {
  archetype: string;
  vibe: string;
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
    vibe: '嘴上說沒事，肩膀早就扛了一整座山',
    coreTruth: '你的日主是「甲木」，天生帶著一股不肯低頭的傲骨。只要是你認定的事，就算撞破頭也要走到底。外人覺得你很有主見、靠得住，只有你自己知道——你其實很怕顯露脆弱，總覺得一旦軟弱就會被看輕。',
    hiddenMask: '你在人群裡總是扮演「撐住場面」的那個大人，但關起門來，你最渴望的其實是有人能直接把擔子從你手上拿走，對你說一句「這次換我扛」。',
    insecurity: '你最深的自卑不是不夠好，而是「太怕辜負期待」。只要覺得自己沒達到標準，你就會在心裡反覆鞭打自己。',
    wealthStyle: '你是靠「長期扎根＋扛起大局」賺大錢的命。短線投機反而容易讓你心浮氣躁，一旦站上管理位、核心專業或自己當老闆，財富會像大樹開枝散葉一樣越滾越大。',
    loveTrap: '太習慣在感情裡當照顧者或指導者，結果吸引來一堆需要你收拾殘局的巨嬰，最後把自己累到心冷。',
    loveWeapon: '你那種「說到做到、關鍵時刻永遠站在對方前面」的安全感，對真正成熟的人來說有致命吸引力。',
  },
  乙: {
    archetype: '柔中帶刺的深宮藤蔓',
    vibe: '表面笑著配合，心裡早就把局看透',
    coreTruth: '你的日主是「乙木」，別被自己溫和好相處的外表騙了——你骨子裡的韌性比誰都可怕。你很會察言觀色、順勢而為，但心裡有一條極硬的底線，誰踩到了，你表面不翻臉，轉身就把人永久拉黑。',
    hiddenMask: '大家以為你很好說話、脾氣好，其實你內心戲多到能拍八點檔。你不是沒脾氣，只是在評估「這個人值不值得我浪費力氣」。',
    insecurity: '你最怕失去掌控感與歸屬感，當環境動盪時容易過度迎合別人，委屈久了反而會突然失控斷聯。',
    wealthStyle: '你天生懂得「借力使力」，最適合靠人脈整合、美感審美、品牌企劃、顧問或搭上對的平台起飛。選對戰友，你賺錢比硬拚的人輕鬆十倍。',
    loveTrap: '容易因為心軟或習慣陪伴而拖延止損，明明早就看穿對方不合適，卻還抱著一絲「也許他會改」的幻想。',
    loveWeapon: '你那種細膩到能接住對方所有情緒、又帶著獨特品味與神秘感的氣質，讓人一陷進去就戒不掉。',
  },
  丙: {
    archetype: '藏不住鋒芒的熾熱太陽',
    vibe: '愛恨寫在臉上，照亮了別人卻常燒乾自己',
    coreTruth: '你的日主是「丙火」，走到哪都是自帶光源的存在。你講義氣、反應快、討厭陰陽怪氣和拐彎抹角。只要你燃起熱情，整個場子都會被你帶動；但你三分鐘熱度上來、或覺得不被尊重時，冷掉的速度也一樣快。',
    hiddenMask: '你看起來永遠樂觀、大剌剌，其實深夜裡最容易突然陷入「我付出這麼多，到底誰真正懂我？」的巨大空虛。',
    insecurity: '你最怕被忽視、被當成理所當然。你嘴上說不在乎，其實一句敷衍就能讓你記很久。',
    wealthStyle: '你的財運來自「影響力與舞台」。越曝光、越敢站上檯面主導專案、做個人品牌、業務談判或創意領軍，錢就越往你身上吸。',
    loveTrap: '一開始愛得像火山爆發，把所有好都雙手奉上，結果把對方慣壞，等到你累了想退後，對方反而怪你變了。',
    loveWeapon: '你那種毫不保留的真誠與明亮氣場，能瞬間把陰鬱的人從泥沼裡拉出來，是天生的能量磁鐵。',
  },
  丁: {
    archetype: '黑夜裡最致命的星火',
    vibe: '平時溫柔克制，踩到底線直接把場子燒了',
    coreTruth: '你的日主是「丁火」，外表看似文靜細膩、很有分寸，其實內心藏著一團極其炙熱且敏銳的火。你對細節、氣氛和人心變化有雷達般的直覺，別人還沒開口，你早就聞到不對勁的味道。',
    hiddenMask: '你很會替別人著想、顧全體面，但你心裡其實有個極度挑剔的裁判。能真正走進你內心的人，十年可能不超過三個。',
    insecurity: '你最怕「不被堅定選擇」。只要察覺對方有一點敷衍或忽冷忽熱，你的防禦機制就會瞬間拉滿。',
    wealthStyle: '你是「精準狙擊型」的賺錢高手，靠深度專業、高客單服務、內容洞察、金融或幕後策劃最能累積大財。',
    loveTrap: '太容易替對方找藉口，又愛把委屈憋在心裡默默扣分，等到分數扣完直接頭也不回，讓對方還一頭霧水。',
    loveWeapon: '那種若即若離的神秘感，加上你只在少數人面前展露的滾燙偏愛，根本沒人扛得住。',
  },
  戊: {
    archetype: '沉穩如山的孤傲守門人',
    vibe: '能忍到極致，也能狠到讓所有人閉嘴',
    coreTruth: '你的日主是「戊土」，天生自帶厚重氣場與信用背書。你不愛跟風、不輕易承諾，但只要答應的事，拚了命都會扛下來。你討厭輕浮與混亂，心裡有一套自己的秩序。',
    hiddenMask: '所有人都把你當避風港、當樹洞，卻很少有人問你累不累。你不是沒情緒，只是覺得說出來也沒人能解決，乾脆自己消化。',
    insecurity: '你最怕失控與突然的變故。當你覺得腳下不穩時，容易變得固執己見，把關心你的人也推在門外。',
    wealthStyle: '你是天生的「資產累積型」玩家，越走長線、越靠信用口碑、實體資源、不動產或大平台管理，後期財庫越驚人。',
    loveTrap: '慢熱又愛面子，心裡明明在意得要死，嘴巴吐出來的卻像在開檢討會，很容易讓感性的對象誤以為你不愛。',
    loveWeapon: '你那種「天塌下來有我頂著」的定力與忠誠，是經歷過風浪的人最想託付終身的港灣。',
  },
  己: {
    archetype: '深藏不露的幕後操盤手',
    vibe: '看起來低調隨和，其實心裡算盤比誰都精',
    coreTruth: '你的日主是「己土」，心思細膩、懂得進退，非常擅長在複雜的人際與局勢裡找到最舒服的生存位置。你不愛強出頭，卻總能在關鍵時刻默默把資源收到手裡。',
    hiddenMask: '你表面上總是在配合大家、當和事佬，其實內心對誰有本事、誰在裝模作樣門兒清，只是懶得拆穿。',
    insecurity: '你最怕被嫌棄或失去價值感，因此常常忍不住過度付出、替人操心，最後累出一身內耗。',
    wealthStyle: '你非常適合「資源整合、細水長流＋多管道副業」。別人看不上的細節與服務痛點，到你手裡都能變成穩穩的現金流。',
    loveTrap: '在感情裡太容易操碎心，不小心把戀人當小孩管，或者因為太體貼反而讓對方忘記要反過來疼你。',
    loveWeapon: '你那種把生活打理得有聲有色、又懂人情世故的溫潤魅力，越相處越讓人離不開。',
  },
  庚: {
    archetype: '一刀切斷廢話的鋼鐵戰神',
    vibe: '邏輯在線、恩怨分明，最恨拖泥帶水',
    coreTruth: '你的日主是「庚金」，天生帶著刀劍般的果斷與剛毅。你重視效率、講原則、講義氣，面對危機反而越冷靜。別人在哭天喊地時，你已經在想怎麼解決問題。',
    hiddenMask: '大家覺得你很強硬、不好惹，其實你心軟起來比誰都傻——只要對方真誠待你，你連命都願意幫他扛。',
    insecurity: '你最怕「無能為力」與「被背叛」。一旦被人背刺一次，你的信任就再也回不去。',
    wealthStyle: '你是「越戰越勇」的實戰財格。適合高強度競爭、決策管理、金融科技、法務工程或自己開疆闢土，越難啃的硬骨頭越能幫你賺大錢。',
    loveTrap: '太直球、太講道理，對方只是想討個抱抱，你卻開始分析解決方案；加上標準極高，常不小心把人嚇跑。',
    loveWeapon: '你那種乾脆俐落、護短又絕不搞曖昧的霸氣，讓人在你身邊安全感直接爆表。',
  },
  辛: {
    archetype: '自帶貴氣的帶刺珠寶',
    vibe: '外柔內剛、審美潔癖，絕不將就',
    coreTruth: '你的日主是「辛金」，就像經過精雕細琢的珠寶美玉。你自尊心極強、注重體面與細節，對「質感」有著天生的直覺。你不喜歡粗暴地跟人搶，但你心裡非常清楚自己值得最好的。',
    hiddenMask: '你外表看起來優雅冷靜，其實內心極度敏感，別人一個眼神或一句無心的話，就能讓你在腦中重播十遍。',
    insecurity: '你最怕「落於俗套」或「在人前丟臉」。為了維持完美形象，你常常把焦慮死死藏在心底。',
    wealthStyle: '你千萬別去做低價紅海苦力活！你的財運在「高質感、品牌溢價、美學、專業精品或高端人脈」裡，越精緻越值錢。',
    loveTrap: '嘴硬心軟第一名。明明很想對方哄你，嘴巴卻說「沒關係隨便你」，結果冷戰把彼此都凍傷。',
    loveWeapon: '你舉手投足的高級感、挑剔卻迷人的品味，加上那點讓人想征服又不敢冒犯的距離感，殺傷力極強。',
  },
  壬: {
    archetype: '不甘受困的奔騰江海',
    vibe: '腦袋轉得比誰都快，最討厭死板框架',
    coreTruth: '你的日主是「壬水」，格局開闊、聰明機變、天生帶著流動與冒險的基因。你看事情總是比別人早兩步，適應力極強，不管丟到哪個陌生環境都能迅速混出名堂。',
    hiddenMask: '你看起來很自由、什麼都無所謂，其實內心最怕「停下來面對空虛」。你不斷尋找新刺激，有時只是在逃避還沒想清楚的承諾。',
    insecurity: '你最怕被綁死、被平庸的生活吞沒。一旦覺得人生失去選擇權，你就會焦躁到想立刻逃離。',
    wealthStyle: '你的財在「流動與跨界」裡！電商、貿易、媒體、科技、投資或自由接案都能讓你如魚得水，但切記要設停損與存錢機制。',
    loveTrap: '心動很快、冷掉也快，一旦對方變得控制欲太強或毫無成長，你的靈魂就會開始打包行李。',
    loveWeapon: '你帶給對方的眼界、幽默感與源源不斷的新鮮感，跟你在一起永遠不會無聊。',
  },
  癸: {
    archetype: '一眼看穿人心的暗夜清泉',
    vibe: '表面安靜溫柔，其實直覺準到像開天眼',
    coreTruth: '你的日主是「癸水」，天生帶著極強的滲透力與第六感。你不一定愛說話，但你觀察力驚人，誰在說謊、誰有私心，你心裡跟明鏡一樣。你擅長以柔克剛，不動聲色就把事情辦成。',
    hiddenMask: '你很會保護自己，總是先給人看七分溫和、藏住三分真實想法。不是你城府深，是你太早看懂人性的複雜。',
    insecurity: '你最容易陷入「過度思考與情緒內耗」，還沒發生的壞事你已經在腦海裡預演了五種悲劇版本。',
    wealthStyle: '你的財藏在「智慧、策略、洞察與幕後價值」。顧問、心理、設計、數據分析、玄學或精準投資都是你的主場。',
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
    darkSide: '你命帶「傷官」主導，眼光毒辣、反應極快、表達一針見血。你這輩子最痛苦的事就是「被比你蠢的人管」。只要沒把才華用對地方，就容易嘴上不饒人而招小人。',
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
    wealthAngle: '你的大財不會只來自死薪水，副業、業務獎金、投資波段與跨界合作才是你的真正金礦。',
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
  巳: { look: '五官立體精緻、眼神帶電、舉手投足很有自信與魅力', career: '新媒體、商業談判、醫美時尚、顧問或投資領域', personality: '聰明機敏、嘴上不饒人但對你極度專情，佔有欲稍強', venue: '異地出差、聚餐派對、網路互動或跨領域合作' },
  午: { look: '亮眼吸睛、自帶聚光燈氣場，笑起來非常有感染力', career: '演藝傳播、主管職、創業、品牌主理人或能源科技', personality: '熱情直爽、愛憎分明，認定你就會高調偏愛你', venue: '熱鬧聚會、公開活動、朋友慶生或職場曝光場合' },
  未: { look: '氣質溫厚柔和、讓人一眼就覺得親切放鬆的暖系長相', career: '餐飲美學、醫療照護、教育、人資或家族事業', personality: '重感情、念舊、極有耐心，把你當家人一樣細水長流地疼', venue: '熟人介紹、溫馨小聚、藝文市集或生活圈重疊處' },
  申: { look: '俐落有型、眼神銳利聰明，自帶都會菁英或酷帥氣場', career: '科技工程、金融交易、法務、顧問或跨國商務', personality: '講效率、幽默風趣、反應極快，能陪你玩也能幫你出主意', venue: '出差旅途、職場交手、朋友飯局或換跑道時期' },
  酉: { look: '顏值與品味都在線、精緻乾淨，對穿搭和細節很講究', career: '金融、精品設計、律師、醫師或高階專業職人', personality: '外冷內熱、標準極高但一旦認定就極其忠誠，有點小傲嬌', venue: '質感餐廳、朋友高端局、專業進修或合作場合' },
  戌: { look: '眉宇間帶著正氣與可靠感，不浮誇但越看越有魅力', career: '管理、法政、科技研發、資安、心理或實體企業', personality: '忠誠護短、原則性強，表面嚴肅私底下對你反差萌', venue: '長期相處的圈子、共同志業、或低潮時拉你一把的場合' },
  亥: { look: '眼神溫柔深邃、氣質帶點文藝與神祕感，給人高度療癒力', career: '企劃、心理、藝術創作、跨國貿易或研究型領域', personality: '聰明包容、共情力強，懂你沒說出口的脆弱與委屈', venue: '水邊旅行、線上深聊、深夜聚會或靈性/藝文活動' },
};

const WUXING_PRESCRIPTION: Record<
  Wuxing,
  { direction: string; color: string; env: string; item: string; avoid: string }
> = {
  木: {
    direction: '東方、東南方（靠窗採光或有綠意處）',
    color: '墨綠、翠青、橄欖綠、原木色',
    env: '多親近公園森林、木質調咖啡廳、早晨散步',
    item: '木質手串、綠幽靈/東陵玉、桌上小盆栽、書本筆記',
    avoid: '長期悶在陰暗密閉空間、過度壓抑委屈不表達',
  },
  火: {
    direction: '南方（明亮、陽光充足、高樓層）',
    color: '硃砂紅、酒紅、暖橘、暗紫、香檳金',
    env: '多曬太陽、保持室內暖光、參與熱鬧有能量的社交與舞台',
    item: '紅繩/硃砂飾品、香氛蠟燭、暖色桌燈、亮眼配件',
    avoid: '長期熬夜晝夜顛倒、把自己關在冰冷孤立的情緒裡',
  },
  土: {
    direction: '中央、西南方、東北方（穩固安靜的空間）',
    color: '琥珀黃、大地棕、米杏、焦糖色、陶土色',
    env: '定期整理房間斷捨離、親近山林步道、建立規律作息',
    item: '黃水晶/琥珀、陶瓷茶具、厚實筆記本、質感皮件',
    avoid: '同時開太多戰線分心、生活作息混亂無根感',
  },
  金: {
    direction: '西方、西北方（極簡俐落、通風乾爽處）',
    color: '玄白、鉑金、銀灰、香檳金、俐落黑白配',
    env: '保持桌面極簡乾淨、定期做重訓或結構化規劃、親近高階專業圈',
    item: '金屬腕錶、白水晶/銀飾、俐落金屬鋼筆、極簡質感包',
    avoid: '拖泥帶水不設界線、陷入情緒化內耗與無效人情',
  },
  水: {
    direction: '北方（靠水、流暢開闊、有夜景或流動感處）',
    color: '玄黑、午夜藍、深海靛、煙燻灰',
    env: '多去海邊/河岸散心、泡澡排壓、保持跨界學習與旅行流動',
    item: '黑曜石/海藍寶、保溫隨行杯、深藍絲巾或低調黑金飾品',
    avoid: '死守舊規則不知變通、在焦躁高壓下衝動做決定',
  },
};

function describeChessStageNarrative(stage: ChessLifeStage): {
  balanceLabel: string;
  balanceStory: string;
  formationSummary: string;
  formationBlocks: ReportBlock[];
} {
  const { analysis } = stage;
  const center = analysis.pieces[0];
  const cmp = analysis.gains > analysis.losses ? '>' : analysis.gains < analysis.losses ? '<' : '=';
  const balanceLabel = `收獲 ${analysis.gains} 分 ${cmp} 付出 ${analysis.losses} 分`;

  let balanceStory = '';
  if (analysis.gains > analysis.losses) {
    balanceStory = `此局以「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮中央，收獲（${analysis.gains}）明顯高於付出（${analysis.losses}）——代表你在這段生命劇情裡「只要出手就能拿到實質回報」，屬於順勢能贏的局。`;
  } else if (analysis.gains < analysis.losses) {
    balanceStory = `此局以「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮中央，付出（${analysis.losses}）大於收獲（${analysis.gains}）——翻成人話就是你在這段時期特別容易「扛太多、給太滿，卻還沒等到對等回收」。別硬撐，先學會設界線與篩選戰場。`;
  } else {
    balanceStory = `此局以「${center.isRed ? '紅' : '黑'}${center.character}」坐鎮中央，收獲與付出呈現平衡（${analysis.gains} = ${analysis.losses}）——代表這段時期一分耕耘換一分實得，沒有僥倖，但也不會白費力氣。`;
  }

  const uniqueNames = Array.from(new Set(analysis.formations.map((f) => f.name)));
  const formationSummary =
    uniqueNames.length > 0 ? uniqueNames.join('、') : '平穩無特殊格局（靠自身節奏穩步推進）';

  const formationBlocks: ReportBlock[] = analysis.formations.slice(0, 3).map((f) => ({
    type: 'callout',
    label: `象棋格局原典｜${f.name}`,
    tone: f.name.includes('消耗') || f.name.includes('破壞') || f.name.includes('鬱卒') || f.name.includes('分離')
      ? 'crimson'
      : 'gold',
    text: f.description,
  }));

  return { balanceLabel, balanceStory, formationSummary, formationBlocks };
}

export function generateTianxinReport(
  input: BirthInput,
  chart: BaziChart,
  chessLifeChart: ChessLifeChart
): GeneratedReport {
  const name = input.name.trim() || '善信';
  const dm = chart.dayMaster;
  const dmWx = chart.dayMasterWuxing;
  const dmProfile = DAY_MASTER_PROFILES[dm] || DAY_MASTER_PROFILES['丙'];
  const tgProfile = TENGOD_DEEP[chart.dominantTenGod] || TENGOD_DEEP['正官'];
  const spouseProfile = SPOUSE_PALACE_PROFILES[chart.pillars.day.zhi] || SPOUSE_PALACE_PROFILES['午'];

  const fav1 = chart.favorableElements[0] || '火';
  const fav2 = chart.favorableElements[1] || '木';
  const unfav1 = chart.unfavorableElements[0] || '水';
  const favRx = WUXING_PRESCRIPTION[fav1];
  const unfavRx = WUXING_PRESCRIPTION[unfav1];

  const [s0, s1, s2, s3, s4, s5, s6, s7] = chessLifeChart.stages;
  const n0 = describeChessStageNarrative(s0); // 總格
  const n1 = describeChessStageNarrative(s1); // 學習格 (11-20)
  const n2 = describeChessStageNarrative(s2); // 情感格 (21-30)
  const n3 = describeChessStageNarrative(s3); // 事業格 (31-40)
  const n4 = describeChessStageNarrative(s4); // 41-50
  const n5 = describeChessStageNarrative(s5); // 51-60
  const n6 = describeChessStageNarrative(s6); // 61-70
  const n7 = describeChessStageNarrative(s7); // 71-80

  const hasDivineHelp = chessLifeChart.allFormationNames.some(
    (n) => n.includes('雨傘') || n.includes('十字天助') || n.includes('富貴')
  );
  const hasInnerDrain = chessLifeChart.allFormationNames.some(
    (n) => n.includes('消耗') || n.includes('鬱卒') || n.includes('困擾')
  );

  // Build real DaYun wealth table rows
  const activeIdx = Math.max(
    0,
    chart.daYun.findIndex((d) => chart.currentAge <= d.endAge)
  );
  const selectedDaYuns = chart.daYun.slice(Math.max(0, activeIdx - 1), Math.max(0, activeIdx - 1) + 4);
  const wealthRows = selectedDaYuns.map((dy) => {
    const isFav = chart.favorableElements.includes(dy.ganWuxing) || chart.favorableElements.includes(dy.zhiWuxing);
    const isUnfav = chart.unfavorableElements.includes(dy.ganWuxing) && chart.unfavorableElements.includes(dy.zhiWuxing);
    const tag =
      chart.currentAge >= dy.startAge && chart.currentAge <= dy.endAge ? '（當前大運）' : '';
    let desc = '';
    if (isFav) {
      desc = `用神到位！「${dy.shishen}」引動財庫，適合放大事業規模、談薪升遷或抓住副業紅利，財富明顯跳階。`;
    } else if (isUnfav) {
      desc = `「${dy.shishen}」考驗期，易有人情破財或誤判風險。守住現金流、深耕核心專業，反而是下一波大賺的蓄力期。`;
    } else {
      desc = `「${dy.shishen}」平穩轉換期，正財穩定進帳，適合佈局新技能、累積人脈與調整資產配置。`;
    }
    return [
      `${dy.startAge}–${dy.endAge}歲\n(${dy.startYear}–${dy.endYear})`,
      `${dy.ganZhi}大運\n${dy.shishen}${tag}`,
      desc,
    ];
  });

  // 80-year full life script table combining all 8 Chess Stages + Bazi DaYun up to age 80+
  const life80Rows = chessLifeChart.stages.map((st, idx) => {
    const midAges = [chart.currentAge, 15, 25, 35, 45, 55, 65, 75];
    const matchedDy =
      idx === 0
        ? chart.currentDaYun || chart.daYun[0]
        : chart.daYun.find((d) => midAges[idx] >= d.startAge && midAges[idx] <= d.endAge) ||
          chart.daYun[Math.min(idx - 1, chart.daYun.length - 1)];
    const forms = Array.from(new Set(st.analysis.formations.map((f) => f.name))).join('、') || '穩健平局';
    return [
      `${st.shortLabel}\n(${st.ageRange})`,
      matchedDy ? `${matchedDy.ganZhi}大運\n(${matchedDy.shishen})` : '流轉期',
      `中央「${st.analysis.pieces[0].character}」\n收獲 ${st.analysis.gains} / 付出 ${st.analysis.losses}\n格局：${forms}`,
    ];
  });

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
          label: '特別揭露｜感情關卡與人生大劫化解心法',
          tone: 'crimson',
          text: `依你勾選願意面對完整真相，仙姑直接幫你把關卡點出來：\n1. 感情與婚姻防線：${
            s2.analysis.formations.some((f) => f.name.includes('分離') || f.name.includes('破壞') || f.name.includes('偏桃花'))
              ? '你象棋「情感格」出現了關係拉扯訊號，加上八字忌神「' + unfav1 + '」流年容易因情緒誤解而起爭執。化解關鍵是「絕不冷戰隔夜、重大財務各自透明、避免把第三人帶進伴侶決策」。'
              : '你的情感格盤面沒有致命破局，最大考驗反而是你自己憋著不說的內耗。遇到分歧直接攤開談，就能把危機化小。'
          }\n2. 身心與健康警訊：32 顆八格總付出 ${chessLifeChart.totalLosses} 分${
            hasInnerDrain ? '且盤面帶內在消耗訊號' : ''
          }，逢「${unfav1}」過旺年份注意睡眠、過勞與交通急躁。定期健檢、保持運動排解情緒，並善用第四章用神「${fav1}」調頻，即可大事化小。`,
        },
      ]
    : [
        {
          type: 'callout',
          label: '依約封存｜感情大劫與生死關卡不揭露',
          tone: 'gold',
          text: '遵循天心仙姑排命盤守則第六條：離婚與重大劫數你選擇「不想知道」，仙姑尊重你的心念，此處僅保留正向開運與避雷方向，不揭露沉重細節。',
        },
      ];

  const chapters: ReportChapter[] = [
    // ================= CHAPTER 1 =================
    {
      chapterNum: 1,
      badge: '第一章',
      title: '雙盤合參：就算死也不想被看穿的真實底牌',
      hook: `「${name}，八字看你先天骨相，32 顆八格象棋命盤看你今生全盤棋局。這盤象棋一生只排一次——坐穩，我們從總格與學習格把你的底牌徹底掀開。」`,
      previewBullets: [
        { tag: '[八字四柱 ☯️]', text: `${dm}${dmWx}日主 × ${chart.strength} × ${chart.dominantTenGod}主格全解析` },
        { tag: '[32 顆總格命盤 ♟️]', text: `一生一次 32 顆八格全盤（總收獲 ${chessLifeChart.totalGains} vs 總付出 ${chessLifeChart.totalLosses}）` },
        { tag: '[神助與學習格 🔮]', text: hasDivineHelp ? '命盤自帶無形庇佑格局，但你真的敢承接嗎？' : '拆解你外在體面、早年學習根基與內在消耗的真實原因' },
      ],
      summaryCard: {
        headline: `${dm}${dmWx}（${chart.strength}）× 總格「${n0.formationSummary.slice(0, 14)}」`,
        takeaway: `你是「${dmProfile.archetype}」，32 顆一生總收獲 ${chessLifeChart.totalGains}／付出 ${chessLifeChart.totalLosses}；看見因，才能走出局。`,
      },
      sections: [
        {
          id: 'ch1-s1',
          chapterNum: 1,
          sectionNum: 1,
          title: `四柱八字盤 × 一生一次 32 顆八格象棋命盤`,
          speechBubble: `八字配 32 顆全盤一開，你從總格到 80 歲的劇本全都藏不住了。`,
          subBubble: '四柱文字可點看辭典；下方 32 顆八格可點選切換細看',
          image: '/images/ch1-essence.jpg',
          blocks: [
            { type: 'bazi_chart' },
            { type: 'chess_life_chart', initialStage: 0 },
            {
              type: 'callout',
              label: '天心仙姑雙盤定調（總格 × 學習格）',
              tone: 'crimson',
              text: `${dmProfile.coreTruth}\n\n對照你的象棋「總格」：${n0.balanceStory}\n再看你的「學習格（11–20 歲）」：${n1.balanceLabel}，格局為「${n1.formationSummary}」，決定了你早年累積的思維慣性與底氣。${
                hasDivineHelp
                  ? '更難得的是，你的命盤裡出現了帶有庇佑能量的吉利格局——關鍵時刻常有無形神助或貴人拉你一把。'
                  : ''
              }${input.worryNote.trim() ? `\n\n你寫下的心事（「${input.worryNote.trim()}」），後面章節會直接對應拆解。` : ''}`,
            },
          ],
        },
        {
          id: 'ch1-s2',
          chapterNum: 1,
          sectionNum: 2,
          title: '你絕對不讓外人看到的那張臉（總格棋象深解）',
          speechBubble: '別裝了，夜深人靜的時候，你內在消耗在哪裡我一眼就看穿。',
          image: '/images/ch1-essence.jpg',
          blocks: [
            { type: 'heading', text: `八字主格「${chart.dominantTenGod}」：${tgProfile.title}` },
            { type: 'paragraph', text: tgProfile.darkSide },
            { type: 'paragraph', text: dmProfile.hiddenMask },
            { type: 'heading', text: `象棋總格解碼：${n0.formationSummary}` },
            { type: 'paragraph', text: `${n0.balanceLabel}。${dmProfile.insecurity}` },
            ...n0.formationBlocks,
          ],
        },
      ],
    },

    // ================= CHAPTER 2 =================
    {
      chapterNum: 2,
      badge: '第二章',
      title: '財富格局 × 象棋事業格（31–40 歲）：努力到底換得回多少？',
      hook: `「談錢不俗氣，白忙才委屈。八字看你的財庫大小，象棋事業格直接算給你聽——你這輩子是收獲大於付出，還是總替別人做嫁衣？」`,
      previewBullets: [
        { tag: '[象棋事業格 ♟️]', text: `事業格（${s3.ageRange}）：${n3.balanceLabel}` },
        { tag: '[大運轉折表 📈]', text: '真實十年大運財運時間表——何時衝、何時守' },
        { tag: '[堵漏與貴人 💰]', text: '結合棋局格局，精準點破你的漏財死穴與貴人模樣' },
      ],
      summaryCard: {
        headline: `喜「${fav1}、${fav2}」生財｜事業格 ${n3.balanceLabel}`,
        takeaway: `${tgProfile.wealthAngle}`,
      },
      sections: [
        {
          id: 'ch2-s1',
          chapterNum: 2,
          sectionNum: 1,
          title: '八字財富引擎 × 象棋「事業格（含 31–40 歲）」',
          speechBubble: '好奇自己是什麼賺錢命格嗎？先看清楚事業格的收獲與付出比。',
          image: '/images/ch2-wealth.jpg',
          blocks: [
            { type: 'chess_life_chart', initialStage: 3 },
            { type: 'heading', text: '1. 你的先天賺錢體質' },
            { type: 'paragraph', text: dmProfile.wealthStyle },
            { type: 'paragraph', text: `從八字十神來看，你以「${chart.dominantTenGod}」主導：${tgProfile.wealthAngle}` },
            { type: 'heading', text: `2. 象棋事業格交叉驗證（${n3.balanceLabel}）` },
            { type: 'paragraph', text: n3.balanceStory },
            ...n3.formationBlocks,
          ],
        },
        {
          id: 'ch2-s2',
          chapterNum: 2,
          sectionNum: 2,
          title: '你的真實大運財運時間表與守財令',
          speechBubble: '錢賺得進來只是本事，在對的大運鎖進財庫才叫富貴。',
          image: '/images/ch2-wealth.jpg',
          blocks: [
            {
              type: 'table',
              caption: '📊 八字真實大運・財運轉折時間表',
              headers: ['年齡・年份', '大運・十神', '財運進來的形式'],
              rows: wealthRows,
            },
            { type: 'heading', text: '避開忌神漏財洞，接住真正貴人' },
            {
              type: 'paragraph',
              text: `你的八字忌神是「${unfav1}」，最容易在情緒壓力爆棚、人情包袱或急於翻本時破財；相對地，能拉你上岸的真貴人往往帶著「${fav1}／${fav2}」特質，說話直接、能給你實際舞台與策略。`,
            },
            {
              type: 'callout',
              label: '天心仙姑守財令',
              tone: 'gold',
              text: `「看見因，走出局」——把每筆大額進帳先鎖起 20% 進不動產或定存，並把精力集中在「收獲 > 付出」的高價值主戰場，別再拿時間去換廉價人情。`,
            },
          ],
        },
      ],
    },

    // ================= CHAPTER 3 =================
    {
      chapterNum: 3,
      badge: '第三章',
      title: '感情婚姻 × 象棋情感格（21–30 歲）：正緣檔案與貴人小人',
      hook: `「夫妻宮畫出你靈魂深處渴望的那個人，象棋情感格直接照出你們之間的互動張力——是互相成就，還是互相消耗？」`,
      previewBullets: [
        { tag: '[正緣檔案 📮]', text: `八字夫妻宮「${chart.pillars.day.zhi}」揭露另一半的外貌、職業與相遇場景` },
        { tag: '[象棋情感格 ♟️]', text: `情感格（${s2.ageRange}）：${n2.balanceLabel}` },
        { tag: '[關卡與化解 🕊️]', text: input.revealSensitiveWarnings ? '依你選擇：完整揭露感情危機與化解心法' : '依你選擇：封存沉重劫數，專注正向感情指引' },
      ],
      summaryCard: {
        headline: `夫妻宮「${chart.pillars.day.zhi}」× 情感格「${n2.formationSummary.slice(0, 12)}」`,
        takeaway: `適合你的正緣重視「${spouseProfile.personality.slice(0, 18)}…」，守住界線就能迎來對的人。`,
      },
      sections: [
        {
          id: 'ch3-s1',
          chapterNum: 3,
          sectionNum: 1,
          title: `夫妻宮「${chart.pillars.day.zhi}」正緣檔案 × 象棋「情感格（含 21–30 歲）」`,
          speechBubble: '這條紅線牽著誰？八字跟情感格一起照，爛桃花根本無所遁形。',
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
                  `流年或月份走到「${fav1}／${fav2}」旺相時，加上主動跳脫固定生活圈的三個月內，最容易遇見頻率對得上的正緣。`,
                ],
              ],
            },
            { type: 'heading', text: `象棋情感格深解（${n2.balanceLabel}）` },
            { type: 'paragraph', text: n2.balanceStory },
            ...n2.formationBlocks,
          ],
        },
        {
          id: 'ch3-s2',
          chapterNum: 3,
          sectionNum: 2,
          title: '你在感情裡反覆踩中的死穴與化解之道',
          speechBubble: '你不是沒人愛，你是太常把真心給了只會消耗你的人。',
          image: '/images/ch3-love.jpg',
          blocks: [
            { type: 'heading', text: '1. 你的戀愛鬼打牆劇本' },
            { type: 'paragraph', text: dmProfile.loveTrap },
            { type: 'heading', text: '2. 真正讓對的人上癮的致命魅力' },
            { type: 'paragraph', text: dmProfile.loveWeapon },
            ...sensitiveBlocks,
          ],
        },
      ],
    },

    // ================= CHAPTER 4 =================
    {
      chapterNum: 4,
      badge: '第四章',
      title: '80 歲生命劇本總覽 × 開運與化解處方',
      hook: `「命盤排到八十歲，不是為了讓你害怕未來，而是讓你站在高處看清整場人生棋局——什麼時候蓄力、什麼時候翻身、晚年怎麼享福，一清二楚。」`,
      previewBullets: [
        { tag: '[80 歲流年總覽 ⏳]', text: '八字十年大運 × 象棋五連十字 1–80 歲完整生命劇本' },
        { tag: '[晚運與健康 🌿]', text: `象棋第四、五局揭露中晚年庇佑、健康節奏與總收成` },
        { tag: '[用神處方 💊]', text: `天心仙姑親開：用神「${fav1}」開運指南 × 忌神「${unfav1}」避雷表` },
      ],
      summaryCard: {
        headline: `用神「${fav1}、${fav2}」｜忌神「${unfav1}」`,
        takeaway: `多往「${favRx.direction.slice(0, 6)}」與「${favRx.color.slice(0, 8)}」調頻，順著黃金大運走出屬於你的大局。`,
      },
      sections: [
        {
          id: 'ch4-s1',
          chapterNum: 4,
          sectionNum: 1,
          title: '1–80 歲雙盤生命劇本與中晚年翻身局',
          speechBubble: '把視野拉到八十歲，你現在卡住的煩惱，其實只是過場而已。',
          image: '/images/ch4-destiny.jpg',
          blocks: [
            {
              type: 'table',
              caption: `📜 ${name} 1–80 歲雙修生命劇本總覽（八字大運 × 象棋五局）`,
              headers: ['生命階段', '八字大運', '象棋五連十字盤勢'],
              rows: life80Rows,
            },
            { type: 'heading', text: `你現在站在「${curDy?.ganZhi || '轉換'}大運」（${curDy?.startAge}–${curDy?.endAge}歲）` },
            {
              type: 'paragraph',
              text: `今年 ${chart.currentAge} 歲，正走「${curDy?.ganZhi || ''}」大運（${curDy?.startYear}–${curDy?.endYear}年）。接下來關鍵的黃金加速段落在 ${bestFutureDy?.startYear}–${bestFutureDy?.endYear} 年（${bestFutureDy?.ganZhi}大運），屆時你的用神「${fav1}／${fav2}」全面到位，正是翻身收割的絕佳窗口。`,
            },
            { type: 'heading', text: '41–80 歲中晚年流年格與健康福祿' },
            {
              type: 'paragraph',
              text: `• 41–50 歲（${n4.balanceLabel}）：${n4.balanceStory}\n• 51–60 歲（${n5.balanceLabel}）：${n5.balanceStory}\n• 61–70 歲（${n6.balanceLabel}）：${n6.balanceStory}\n• 71–80 歲（${n7.balanceLabel}）：${n7.balanceStory}`,
            },
            ...n4.formationBlocks.slice(0, 1),
            ...n5.formationBlocks.slice(0, 1),
            ...n6.formationBlocks.slice(0, 1),
          ],
        },
        {
          id: 'ch4-s2',
          chapterNum: 4,
          sectionNum: 2,
          title: `天心仙姑親開：用神「${fav1}」處方 × 忌神「${unfav1}」避雷表`,
          speechBubble: '看見因，走出局。照著這張處方調頻，三個月內氣場就會轉順。',
          image: '/images/ch4-destiny.jpg',
          blocks: [
            {
              type: 'table',
              caption: `💊 ${name} 專屬：用神處方 × 忌神迴避整理`,
              headers: ['生活維度', `用神「${fav1}」（多做開運）`, `忌神「${unfav1}」（盡量迴避）`],
              rows: [
                ['開運方位', favRx.direction, `長期背對或久待「${unfavRx.direction.slice(0, 6)}」`],
                ['幸運色彩', favRx.color, `大面積穿戴「${unfavRx.color.slice(0, 10)}」`],
                ['加分環境', favRx.env, `過度停留在「${unfavRx.env.slice(0, 14)}」`],
                ['隨身開運物', favRx.item, '堆積雜物、破損舊物或讓自己煩躁的物件'],
                ['行為與療癒', `順著${fav1}與${fav2}節奏果斷行動`, favRx.avoid],
              ],
            },
            {
              type: 'callout',
              label: '天心仙姑結語｜以棋問道，以心觀象',
              tone: 'gold',
              text: `${name}，每一顆落下的棋子，都是宇宙給你的一封信；而八字，是幫你讀懂時機的地圖。這份一生一次的雙修命書已經交到你手上——把該放的消耗放下、把該抓的局握緊，天心仙姑陪你走出這盤屬於你的好局。`,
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
