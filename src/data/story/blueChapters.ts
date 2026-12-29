import { EndingDef, StoryChapter } from '../../types/game';

export const BLUE_CHAPTERS: StoryChapter[] = [
  // =========================================================================
  // 藍線第七回：奉詔受招安・北伐大遼破混天
  // =========================================================================
  {
    id: 'ch_7b_liao',
    chapterNumber: 7,
    act: 'blue',
    title: '藍線第七回・奉詔受招安・北伐大遼破混天',
    subtitle: '燕青巧計通天聽，宋公明檀州破兀顏',
    summary:
      '浪子燕青潛入東京樊樓拜會李師師，趁宋徽宗夜訪呈上血書，忠臣宿元景力保清正招安！梁山百八好漢整編為征遼先鋒，揮師北上燕雲，於檀州正面硬撼大遼第一統帥兀顏光的「太乙混天象陣」！',
    goldReward: 1100,
    scenes: [
      {
        id: 'ch7b_s1',
        title: '第一幕・東京樊樓・宿太尉宣御詔',
        subtitle: '越過高俅蔡京，一紙丹詔直抵八百里水泊',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '秋雨微涼的東京樊樓內，琴聲清越。浪子燕青憑藉絕世口才與吹彈巧技贏得名魁李師師傾心相助，就在宋徽宗微服夜訪之際，燕青當面呈上梁山血書，訴盡奸臣逼反忠良之冤！',
          },
          {
            speakerId: 'lishishi',
            speakerName: '李師師',
            title: '汴京名魁',
            text: '（輕撫瑤琴，微笑低語）燕小乙，官家已親筆寫下赦書。只是蔡京、高俅耳目眾多，你須速請宿太尉親捧御詔南下，切莫再讓奸賊從中作梗。',
          },
          {
            speakerId: 'suyuanjing',
            speakerName: '宿元景',
            title: '宿太尉',
            sceneBg: 'camp',
            text: '（策馬親臨忠義堂，朗聲宣讀）聖天子念梁山百八好漢忠義赤誠，特赦前罪，封宋江為平遼先鋒使！如今大遼南侵燕雲，正待諸位英雄報國揚名！',
          },
          {
            speakerId: 'huizong',
            speakerName: '趙佶',
            title: '宋徽宗（聖諭）',
            text: '「朕聞水泊多豪傑，久為奸佞所抑。今賜御酒錦袍，望卿等掃平遼寇，以安社稷！」',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '平遼先鋒使',
            text: '（激動叩首，熱淚盈眶）臣宋江率梁山一百單八將領旨謝恩！諸位兄弟，咱們終於洗去草寇汙名，可以光明正大為大宋百姓守土開疆了！',
          },
          {
            speakerId: 'ruanxiaoqi',
            speakerName: '阮小七',
            title: '活閻羅',
            text: '（盯著遠方朝廷監軍冷哼）御酒雖香，我總覺得蔡京、童貫這幫老賊沒安好心。哥哥，北伐打契丹俺老七一百個願意，可背後冷箭不能不防啊！',
          },
        ],
      },
      {
        id: 'ch7b_s2',
        title: '第二幕・檀州血戰・破太乙混天象陣',
        subtitle: '公孫勝道法顯神威，五虎將力斬兀顏光',
        sceneBg: 'snow',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '北風卷雪，梁山大軍連克檀州、薊州、霸州，兵鋒直指幽州！大遼國都統軍兀顏光親率三十萬契丹鐵騎，於幽州城外布下號稱天下無雙的奇門殺陣——「太乙混天象陣」！',
          },
          {
            speakerId: 'wuyanguang',
            speakerName: '兀顏光',
            title: '大遼統軍',
            text: '（手執方天畫戟，睥睨宋軍）這便是號稱天罡地煞的梁山義軍？在我的太乙混天象陣前，日月星辰皆化殺機！宋江，今日叫你全軍覆沒在幽州雪原！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '哥哥莫慌！公孫勝先生已赴二仙山拜別羅真人求得破陣秘訣。陣眼正藏在中軍「太陽」「太陰」二星交匯處！',
          },
        ],
      },
      {
        id: 'ch7b_s3',
        title: '第三幕・凱旋壓功・公孫離別與燕青密策',
        subtitle: '平遼大功反遭蔡京嫉恨，智者早見危機',
        sceneBg: 'court',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '班師回朝之日，百姓夾道歡呼，然蔡京、高俅、童貫、楊戩四奸卻在朝堂百般掣肘，不僅扣押封賞，更密奏徽宗將梁山調往江南剿滅聲勢浩大的方臘，欲行「借刀殺人」之計！',
          },
          {
            speakerId: 'gongsunsheng',
            speakerName: '公孫勝',
            title: '入雲龍',
            sceneBg: 'mountain',
            text: '（稽首作別，語氣悲憫）公明哥哥，師尊當年有言「逢幽而止」。今大遼已平，貧道塵緣已了，須歸二仙山侍奉老母與師尊。臨別一言：江南山水險惡，朝堂殺機更甚於沙場，萬望珍重！',
          },
          {
            speakerId: 'yanqing',
            speakerName: '燕青',
            title: '浪子',
            text: '（壓低聲音走近宋江與神醫安道全）哥哥，小乙在東京打探到絕密消息——蔡京與高俅已在密議「待平江南後，以御酒暗害哥哥與盧員外」！安道全先生通曉百毒，不如我們趁早暗備解藥與金蟬脫殼之計？',
          },
          {
            speakerId: 'andaoquan',
            speakerName: '安道全',
            title: '神醫',
            text: '燕小乙所言非虛。老夫可暗配龜息解毒散，一旦朝廷真賜鴆酒，便可偷天換日保住諸位性命！哥哥意下如何？',
          },
        ],
        choice: {
          prompt: '聽聞燕青與安道全識破蔡京日後的毒酒殺局，宋江的態度是：',
          options: [
            {
              label: '「寧可朝廷負我，不可我負朝廷」——婉拒脫身暗計',
              sublabel: '藍線・純忠路線（忠義值 +10，邁向經典史實悲歌結局）',
              alignmentDelta: 10,
              clearFlags: ['yanqing_counterplan'],
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '平遼先鋒使',
                  text: '小乙、安先生一片赤心，宋江感念。但大丈夫既許身報國，便當坦坦蕩蕩！若連君臣大義都互相猜忌，我梁山這場招安豈非成了笑話？',
                },
                {
                  speakerId: 'yanqing',
                  speakerName: '燕青',
                  title: '浪子',
                  text: '（暗自長嘆，眉宇滿是憂色）……哥哥這份愚忠，只怕日後要苦了滿山弟兄啊。',
                },
              ],
            },
            {
              label: '「防人之心不可無」——默許燕青與安道全暗備解毒歸隱之策！',
              sublabel: '觸發隱藏旗標【燕青解毒密策】！（忠義值 +6，開啟藍線隱藏真結局條件）',
              alignmentDelta: 6,
              setFlag: 'yanqing_counterplan',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '平遼先鋒使',
                  text: '（望著遠去的公孫勝背影，沉吟良久）……公孫先生臨別之言猶在耳畔。我宋江雖忠於社稷，卻絕不能白白送了弟兄們的性命給蔡京老賊！小乙、安先生，此事只有你我三人知曉，暗中備下便是。',
                },
                {
                  speakerId: 'yanqing',
                  speakerName: '燕青',
                  title: '浪子',
                  text: '（眼中閃過一絲欣慰）小乙領命！只要留得青山在，任憑蔡京高俅耍盡陰謀，也休想斷我梁山一脈！',
                },
              ],
            },
          ],
        },
      },
    ],
    linkedStageId: 'stage_7b_youzhou',
    next: { type: 'chapter', chapterId: 'ch_8b_hangzhou' },
  },

  // =========================================================================
  // 藍線第八回：江南血戰・湧金門悲歌
  // =========================================================================
  {
    id: 'ch_8b_hangzhou',
    chapterNumber: 8,
    act: 'blue',
    title: '藍線第八回・江南血戰・湧金門悲歌',
    subtitle: '浪裡白條魂斷西湖，行者武松單臂戰石寶',
    summary:
      '梁山大軍馬不停蹄南下江南討伐聖公方臘，卻遭遇前所未有的慘烈惡戰！江南煙雨中將星接連殞落——張順夜泅湧金門萬箭穿心，花榮與小養由基龐萬春展開神射對決，魯智深大戰寶光如來鄧元覺，武松更為救兄長與南離大將軍石寶浴血死戰！',
    goldReward: 1200,
    scenes: [
      {
        id: 'ch8b_s1',
        title: '第一幕・湧金門夜雨・浪裡白條成神',
        subtitle: '江南水鄉步步殺機，梁山十停損七的悲壯開端',
        sceneBg: 'jiangnan',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '宣和三年春，梁山大軍渡過長江，連克潤州、常州、蘇州，兵臨江南第一雄城杭州。然方臘軍精銳盡出，南離大將軍石寶、國師鄧元覺、神射手龐萬春皆乃當世絕頂強敵，梁山將星開始在煙雨江南中一顆顆墜落……',
          },
          {
            speakerId: 'zhangshun',
            speakerName: '張順',
            title: '浪裡白條',
            sceneBg: 'lake',
            text: '（夜雨滂沱，赤膊背負短刀望著西湖湧金門）杭州久攻不下，哥哥愁白了頭髮。西湖水通城內水門——今晚便由我張順潛水入城放火為號！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '不料城樓守軍早設銅鈴暗網！張順剛攀上水柵，鐵鈴大作，千百支弩箭與滾木礌石如暴雨傾瀉西湖！浪裡白條身中數十箭仍怒目不屈，臨終一聲長嘯，血染湧金門碧波！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '征南先鋒使',
            text: '（望著西湖煙水放聲慟哭）張順兄弟！江州白龍廟是你救我，梁山水泊是你活捉高俅……如今你竟魂斷西湖！是我宋江害了你啊！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '哀聲未歇，昱嶺關又傳噩耗：九紋龍史進中箭身亡！放箭的「小養由基」龐萬春，如今已調上湧金門城樓，專等梁山好漢露面。',
          },
          {
            speakerId: 'huarong',
            speakerName: '花榮',
            title: '小李廣',
            text: '（雙目赤紅，冷箭上弦）史進兄弟的命，張順兄弟的命……今夜湧金門下，一箭一箭討回來！',
          },
        ],
      },
      {
        id: 'ch8b_s2',
        title: '第二幕・杭州城下・花和尚與行者的鐵血死戰',
        subtitle: '禪杖震鄧元覺，雪花雙刀血戰南離大將軍石寶',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '湧金門一夜血戰，石寶以流星錘擊斷武松左臂，幸得魯智深大喝衝陣，救下生死弟兄。石寶敗走烏龍嶺，見大勢已去，竟橫刀自刎以全其節！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者（斷臂包紮）',
            sceneBg: 'jiangnan',
            text: '（望著空蕩蕩的左袖，嘴角泛起一絲蒼涼笑意）哥哥莫哭……不過少了一條左臂，我右手這把雪花戒刀，照樣夠活捉方臘！只是……等打完這一仗，武松便留在杭州六和寺陪著陣亡的弟兄們，再也不回那個吃人的東京了。',
          },
          {
            speakerId: 'luzhishen',
            speakerName: '魯智深',
            title: '花和尚',
            text: '（長嘆一聲，雙手合十）武松兄弟說得透徹。灑家一路殺來，兄弟去了大半，這繁華俗世，原來不過一場空夢……',
          },
        ],
        choice: {
          prompt: '看著傷痕累累的武松與折損過半的梁山名錄，宋江淚流滿面，心中低語：',
          options: [
            {
              label: '立誓厚撫遺孤，拼盡最後一戰換百八將青史垂名',
              sublabel: '藍線・悲壯堅毅（忠義值 +8，全軍背水一戰）',
              alignmentDelta: 8,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '征南先鋒使',
                  text: '弟兄們的血不能白流！攻破幫源洞生擒方臘，我必以性命向官家求封贈，叫每一位陣亡兄弟的英名都刻入忠義祠堂！',
                },
              ],
            },
            {
              label: '默然悔恨招安之路，暗下決心絕不再讓殘存弟兄白白赴死',
              sublabel: '藍線・幡然醒悟（反心值 +6，若已立【燕青解毒密策】更堅定脫身之念）',
              alignmentDelta: -6,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '征南先鋒使',
                  text: '（撫過陣亡名冊，手掌微微顫抖）……武松，當年重陽菊花會上，或許你才是對的。等生擒方臘了結這場殺劫，你便安心留在六和寺吧，哥哥絕不強留你回朝。',
                },
              ],
            },
          ],
        },
      },
    ],
    linkedStageId: 'stage_8b_yongjin',
    next: { type: 'chapter', chapterId: 'ch_9b_fangla' },
  },

  // =========================================================================
  // 藍線第九回（藍線終局）：幫源洞決戰方臘・宿命終章
  // =========================================================================
  {
    id: 'ch_9b_fangla',
    chapterNumber: 9,
    act: 'blue',
    title: '藍線第九回・幫源洞平叛・宿命終章',
    subtitle: '雙雄對話破幫源洞，六和聽潮待御酒',
    summary:
      '梁山殘存諸將合圍睦州清溪幫源洞！宋江與江南聖公方臘展開全書最震撼人心的理念對談，武松單臂生擒方臘平定江南，魯智深於杭州六和寺聽錢塘潮信坐化圓寂。凱旋班師之日，蔡京與楊戩的鴆毒御酒悄然送至楚州——梁山百八將的最終命運即將揭曉！',
    goldReward: 1500,
    scenes: [
      {
        id: 'ch9b_s0',
        title: '序幕・合圍清溪・柯引與雲奉尉',
        subtitle: '兩枚暗子，早已落在方臘身邊',
        sceneBg: 'camp',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '杭州既下，梁山殘存諸將合圍睦州清溪幫源洞。洞口石門千斤，易守難攻；然而洞中方臘身邊，有兩人正等著這一刻——化名「柯引」的柴進，與扮作「雲奉尉」的燕青。',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '（接過燕青射出洞外的箭書）柴大官人已得方臘信任，封了駙馬。只待洞外殺聲一起，便裡應外合！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（空袖隨風輕擺，單手提刀）書中說洞後有條密道通往北谷。哥哥，那條路，交給武松。',
          },
        ],
      },
      {
        id: 'ch9b_s1',
        title: '第一幕・幫源洞・雙雄鏡像對決',
        subtitle: '同是天涯逼反人，一忠一叛兩相照',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '睦州青溪幫源洞火光沖天，柴進與燕青潛伏敵後裡應外合，盧俊義、關勝、林沖、花榮、李逵殺入內宮，終於將江南永樂皇帝方臘逼入絕境！',
          },
          {
            speakerId: 'fangla',
            speakerName: '方臘',
            title: '江南聖公',
            text: '（獨立宮階之上，按劍望著宋江，朗聲大笑）哈哈哈！好一個及時雨宋公明！你我本都是被花石綱、被蔡京高俅逼上絕路的苦命人，你卻甘心做昏君的鷹犬，拿你自家百八兄弟的命，來填我的幫源洞！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '征南先鋒使',
            text: '方臘！你雖起於民怨，然稱帝自立、生靈塗炭，江南八州血流成河！宋江此來，是為早日息兵止戰、還江南百姓太平！',
          },
          {
            speakerId: 'fangla',
            speakerName: '方臘',
            title: '江南聖公',
            text: '太平？哈！大宋朝廷有蔡京、高俅、童貫、楊戩四賊在，哪裡來的太平！宋江，你睜大眼睛看著——今日狡兔死，明日走狗烹！我方臘死得堂堂正正，你宋公明班師回朝後，只怕連一具全屍都保不住！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（自密道飛身殺出，獨臂鐵掌如鐵鉗扣住方臘肩胛！）休要多言！你我各為其主，如今敗局已定——束手就擒吧！',
          },
          {
            speakerId: 'fangla',
            speakerName: '方臘',
            title: '江南聖公',
            text: '（嘆息閉目）竟折在一位獨臂好漢手裡……天亡我也，非戰之罪。',
          },
        ],
      },
      {
        id: 'ch9b_s2',
        title: '第二幕・六和寺聽潮坐化・星宿零落',
        subtitle: '今日方知我是我，英雄各有歸處',
        sceneBg: 'jiangnan',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '江南平定，一百單八將竟只餘三十六人凱旋！大軍駐紮杭州六和寺，夜半錢塘江潮聲如萬馬奔騰。花和尚魯智深忽聞潮信，豁然想起師父智真長老「聽潮而圓，見信而寂」之偈，沐浴焚香，留下四句頌子，含笑坐化。',
          },
          {
            speakerId: 'luzhishen',
            speakerName: '魯智深',
            title: '花和尚（遺偈）',
            text: '「平生不修善果，只愛殺人放火。忽地頓開金繩，這裡扯斷玉鎖。咦！錢塘江上潮信來，今日方知我是我！」',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '（撫著禪椅泣不成聲，舊疾發作）智深大師……當年野豬林是你救我性命，如今你倒先自在去了。哥哥，林沖風癱纏身，恐怕也陪不了你回東京了，便留在這六和寺陪著武松兄弟與大師吧……',
          },
          {
            speakerId: 'yanqing',
            speakerName: '燕青',
            title: '浪子',
            text: '（深夜拜別盧俊義與宋江）主人，韓信彭越之禍近在眼前！小乙願納還官誥，泛舟五湖去也。主人若肯聽小乙一句勸，便趁早急流勇退吧！',
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '玉麒麟',
            text: '（搖首苦笑）盧某生為大宋人，死為大宋鬼，豈可棄兄長獨自逃生？小乙，你既看破紅塵，便去吧……',
          },
        ],
      },
      {
        id: 'ch9b_s3',
        title: '第三幕・楚州御酒・蔡京最後的殺局',
        subtitle: '宿命之杯已至眼前，忠魂抑或破局？',
        sceneBg: 'court',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '宋江獲封楚州安撫使，盧俊義赴廬州上任。不出方臘與燕青所料，蔡京、高俅、楊戩趁宋徽宗疏於查察，竟在御賜佳釀中暗下水銀與鴆毒！',
          },
          {
            speakerId: 'caijing',
            speakerName: '蔡京',
            title: '當朝太師',
            text: '（在汴京相府把玩玉杯，陰森冷笑）平了大遼、滅了方臘，梁山這群草寇也算用盡最後一點氣數了。楊太尉，盧俊義那杯水銀酒可曾妥當？楚州宋江那壺鴆酒，也該到了吧？',
          },
          {
            speakerId: 'yangjian',
            speakerName: '楊戩',
            title: '權宦太尉',
            text: '太師放心！聖上全然不知，待宋江、盧俊義一死，天下便再無梁山之名！',
          },
          {
            speakerId: 'suyuanjing',
            speakerName: '宿元景',
            title: '宿太尉',
            text: '（星夜急報卻已來遲半步）不好！蔡京竟敢假傳聖意暗下鴆毒！快馬加鞭送往楚州——宋公明千萬莫飲那杯御酒啊！！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '楚州安撫使',
            sceneBg: 'banquet',
            text: '（望著案前散發微苦異香的御賜金壺，神色平靜如水）……終究還是來了嗎。方臘臨刑前那句「狡兔死、走狗烹」，竟一語成讖。',
          },
        ],
      },
    ],
    linkedStageId: 'stage_9b_bangyuan',
    next: { type: 'ending', route: 'blue' },
  },
];

export const BLUE_ENDINGS: EndingDef[] = [
  {
    id: 'ending_blue_tragic',
    route: 'blue',
    isTrueEnding: false,
    seal: '藍線正史結局・千古忠義悲歌',
    title: '蓼兒洼忠魂・青史留丹心',
    subtitle: '寧教朝廷負我，不教我負朝廷——水滸最令人淚下的悲壯終章',
    conditionText: '走藍線完成第九回，且未啟動【燕青解毒密策】',
    epiloguePoem:
      '當初聚義水泊中，百八星辰貫長虹；\n平遼破臘功蓋世，一杯鴆酒葬英雄。\n蓼兒洼畔寒鴉泣，忠義千秋映碧空。',
    scenes: [
      {
        id: 'end_b_tragic_1',
        title: '終幕・楚州飲鴆・兄弟共赴黃泉',
        subtitle: '寧負己身，不負忠義之名',
        sceneBg: 'night_road',
        lines: [
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '楚州安撫使',
            text: '（飲下御酒，腹痛如絞，心知已中鴆毒）我死不足惜，只怕我死之後，潤州李逵必定反上梁山，壞了我等百八將一生清白忠義之名……快請潤州李逵兄弟來楚州吃最後一頓酒。',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '潤州都統制',
            text: '（欣然赴約，一飲而盡，忽聞酒中有毒竟緩緩滴下兩行熱淚）罷了，罷了！生時服侍哥哥，死了也只是哥哥部下一個小鬼！哥哥，這回俺鐵牛不反了，陪你一起走……',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            sceneBg: 'lake',
            text: '（楚州蓼兒洼宋江墓前，與花榮並肩立於枯樹之下）花榮賢弟，山似梁山、水似水泊，公明哥哥既已歸天，你我留在此間還有何趣？',
          },
          {
            speakerId: 'huarong',
            speakerName: '花榮',
            title: '小李廣',
            text: '軍師說得是。當年清風山哥哥救我、梁山泊哥哥敬我——今日便與軍師同赴黃泉，再護哥哥周全！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '數月後，宋徽宗夢遊水泊，驚聞蔡京、高俅矯詔毒害忠良，痛悔不已，敕封宋江為忠烈義濟靈應侯，於蓼兒洼敕建靖忠之廟。八百里水泊風雲落幕，唯留一曲蕩氣迴腸的千古悲歌。',
          },
        ],
      },
    ],
    heroFates: [
      { heroId: 'songjiang', fate: '楚州飲下蔡京所賜毒酒，臨終不負忠義，敕封忠烈義濟靈應侯。' },
      { heroId: 'lujunyi', fate: '誤飲水銀御酒，失足墜入淮河而亡，英名傳頌天下。' },
      { heroId: 'likui', fate: '與宋江同飲毒酒，笑言「死了也做哥哥部下小鬼」，葬於蓼兒洼側。' },
      { heroId: 'wuyong', fate: '夢見宋江托夢，與花榮雙雙自縊於蓼兒洼墓前殉義。' },
      { heroId: 'huarong', fate: '與吳用同赴蓼兒洼，生同袍澤、死共黃泉。' },
      { heroId: 'luzhishen', fate: '杭州六和寺聽錢塘潮信，頓悟坐化圓寂。' },
      { heroId: 'wusong', fate: '斷臂出家六和寺，潛心清修，壽至八十善終。' },
      { heroId: 'yanqing', fate: '功成身退，攜李師師音訊與孤舟隱逸五湖，不知所終。' },
    ],
  },
  {
    id: 'ending_blue_true',
    route: 'blue',
    isTrueEnding: true,
    seal: '藍線隱藏真結局・智破奸計・煙波歸隱',
    title: '太湖煙波・看破毒酒全忠義',
    subtitle: '既成平遼平臘蓋世功，更破蔡京鴆毒殺局——英雄無須枉死！',
    conditionText: '走藍線完成第九回，並於第七回啟動【燕青解毒密策】',
    epiloguePoem:
      '平遼破臘定乾坤，豈任權奸葬國魂？\n一葉扁舟歸震澤，百花深處酒猶溫。\n青史留名身自在，江湖從此見乾坤。',
    scenes: [
      {
        id: 'end_b_true_1',
        title: '終幕・金蟬脫殼・太湖煙雨再重逢',
        subtitle: '安道全妙手換龜息散，燕青星夜破殺局',
        sceneBg: 'lake',
        lines: [
          {
            speakerId: 'yanqing',
            speakerName: '燕青',
            title: '浪子',
            text: '（自楚州密室閃身而出，一掌拍落使者袖中毒粉！）嘿！蔡京老賊果然動手了！安先生，速把換好的「龜息假死丹」呈與宋哥哥與李逵兄！',
          },
          {
            speakerId: 'andaoquan',
            speakerName: '安道全',
            title: '神醫',
            text: '早已備妥！服此丹後脈息暫絕三日，神仙難辨真假！盧員外那邊我也早已派戴宗日行八百里送去解水銀奇藥，如今已由水路接來太湖！',
          },
          {
            speakerId: 'suyuanjing',
            speakerName: '宿元景',
            title: '宿太尉',
            text: '（站在楚州碼頭，望著迷霧中的畫舫拱手長揖）宋公明，老夫已將蔡京、楊戩矯詔毒害功臣的鐵證密奏聖上！世間只當宋公明已歸蓼兒洼，從此江南煙波，便是諸位英雄的新天地！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（立於太湖扁舟船頭，望著身旁笑臉盈盈的盧俊義、吳用、花榮、李逵、燕青與遠處趕來的武松，長舒一口氣）既保住了大宋江山與梁山忠義之名，又保住了弟兄們的性命……公孫先生，這一次，我們沒有輸給天命！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '哈哈哈哈！這龜息散睡得真香！燕青小哥好計謀，往後咱們在太湖吃大魚、喝烈酒，再也不受蔡京那幫鳥官的氣了！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '不久，宿元景於朝堂當眾揭發毒酒案，宋徽宗震怒罷黜蔡京、楊戩黨羽。太湖萬頃碧波之上，無人再見那面杏黃大旗，卻常聞漁歌豪爽，傳唱著百八好漢忠義長存的傳奇。',
          },
        ],
      },
    ],
    heroFates: [
      { heroId: 'songjiang', fate: '借安道全龜息丹金蟬脫殼，與眾兄弟歸隱太湖，功名與性命兩全。' },
      { heroId: 'lujunyi', fate: '得戴宗千里送解藥脫險，終聽燕青相勸，泛舟五湖逍遙終老。' },
      { heroId: 'yanqing', fate: '智破蔡京殺局的頭號奇功，與主僕兄弟重聚太湖，名垂江湖。' },
      { heroId: 'andaoquan', fate: '以神醫絕技解百毒救群雄，隱居江南懸壺濟世。' },
      { heroId: 'wuyong', fate: '見宋江平安喜極而泣，於太湖畔設館講學，為梁山修纂青史。' },
      { heroId: 'huarong', fate: '攜家眷隱居江南水鄉，偶與宋江、吳用對飲賞月。' },
      { heroId: 'likui', fate: '大難不死，從此隨宋江隱居太湖，日日打魚飲酒、快活無比。' },
      { heroId: 'wusong', fate: '仍居杭州六和寺，時常乘扁舟來太湖與眾兄長敘舊品茗。' },
    ],
  },
];
