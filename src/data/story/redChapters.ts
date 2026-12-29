import { EndingDef, StoryChapter } from '../../types/game';

export const RED_CHAPTERS: StoryChapter[] = [
  // =========================================================================
  // 紅線第七回：水泊覆滅十節度・血刃高太尉
  // =========================================================================
  {
    id: 'ch_7r_gaoqiu',
    chapterNumber: 7,
    act: 'red',
    title: '紅線第七回・水泊覆滅十節度・血刃高太尉',
    subtitle: '聚義廳林沖報血仇，水泊全殲十路官軍',
    summary:
      '重陽菊花會上宋江摔杯決裂，徹底拋棄招安幻想！高俅既已成擒，十節度殘軍棄船登岸，奪路逃往濟州；秦明、呼延灼、董平設伏峽谷，全殲官軍主力！聚義廳前公審奸賊高俅，豹子頭林沖終於親手了結十年家破人亡的血海深仇！',
    goldReward: 1200,
    scenes: [
      {
        id: 'ch7r_s1',
        title: '第一幕・窮寇登岸・濟州道設伏',
        subtitle: '海鰍船焚猶有殘軍，梁山馬軍星夜抄路',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '既決與朝廷決裂，吳用立刻清點戰局：海鰍大船雖已焚沉、高俅成擒，十節度的殘軍卻收拾敗卒登岸，由韓存保、王文德率領，沿濟州道奪路東逃！',
          },
          {
            speakerId: 'ruanxiaoqi',
            speakerName: '阮小七',
            title: '活閻羅',
            sceneBg: 'lake',
            text: '水裡的早叫俺和張順兄弟撈乾淨了！岸上這些旱鴨子跑得倒快，馬軍哥哥們，一個都別放回東京！',
          },
          {
            speakerId: 'qinming',
            speakerName: '秦明',
            title: '霹靂火',
            text: '呼延兄、關勝兄！陸岸的節度使殘軍正想逃往濟州，吃俺狼牙棒攔住去路！',
          },
        ],
      },
      {
        id: 'ch7r_s2',
        title: '第二幕・聚義廳公審・十年血債今日償',
        subtitle: '豹子頭丈八蛇矛指高俅，滿山好漢同聲喝采',
        sceneBg: 'execution',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '聚義廳前鼓聲雷動，百八好漢披甲持刃分列左右。昔日權傾朝野的殿帥府太尉高俅，此刻披頭散髮、面如死灰地被押跪於階下！',
          },
          {
            speakerId: 'gaoqiu',
            speakerName: '高俅',
            title: '殿帥太尉',
            text: '（渾身顫抖，強作鎮定）宋……宋江！你敢殺朝廷一品太尉？！只要你肯放我回東京，本太尉一定在聖上面前保奏你們招安封侯……！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '（手提丈八蛇矛緩緩步下石階，雙目如電）高俅老賊，你還認得東京八十萬禁軍教頭林沖麼？白虎節堂誣陷我刺配滄州、野豬林買通公差要我性命、草料場放火燒我、更逼死我貞烈娘子與岳父！',
          },
          {
            speakerId: 'gaoqiu',
            speakerName: '高俅',
            title: '殿帥太尉',
            text: '林、林教頭饒命！那都是小兒高衙內不懂事……宋頭領救我！！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（冷峻揮手）高俅殘害忠良、魚肉萬民，天怒人怨！林教頭——這十年血債，今日由你親手清算！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '（仰天長嘯，寒光一閃，丈八蛇矛貫胸而過！）娘子！岳父！大仇得報了！！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（拔出雪花雙戒刀高舉，聲震山谷）好！！這才叫「替天行道」！高俅已死，接下來便輪到童貫與蔡京！',
          },
        ],
        choice: {
          prompt: '斬殺高俅祭旗後，面對俘虜的數萬十節度降兵與各州官員，宋江如何定策？',
          options: [
            {
              label: '「只誅首惡、寬待降卒」——發餉安民，立「討逆清君側」仁義之名',
              sublabel: '陳橋驛禁軍軍心較低、更易勸降 ｜ 紅線・義師改革傾向（忠義值 +8，開啟【紅線正統結局・清君側開新朝】傾向）',
              alignmentDelta: 8,
              setFlag: 'red_benevolent_march',
              clearFlags: ['red_iron_dominion'],
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '梁山大元帥',
                  text: '降卒多是窮苦農家子弟！願歸鄉者發給路費，願留者編入義軍！我們要讓大宋黎民知道，梁山大軍所過之處，秋毫無犯、只斬貪官！',
                },
                {
                  speakerId: 'chaijin',
                  speakerName: '柴進',
                  title: '小旋風',
                  text: '哥哥行王者仁義之師，中原百姓必簞食壺漿以迎義軍！',
                },
              ],
            },
            {
              label: '「以血洗血、震懾朝野」——傳高俅首級示眾各州，立誓改天換日稱霸中原！',
              sublabel: '陳橋驛禁軍攻擊較弱，但死守不降 ｜ 紅線・鐵血霸主傾向（反心值 +12，開啟【紅線霸主結局・水滸天王定九州】傾向）',
              alignmentDelta: -12,
              setFlag: 'red_iron_dominion',
              clearFlags: ['red_benevolent_march'],
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '天罡霸主',
                  text: '將高俅首級懸於軍前，傳檄山東河北！昏君既失天命，便由我梁山取而代之！順我者生，逆我者亡！',
                },
                {
                  speakerId: 'likui',
                  speakerName: '李逵',
                  title: '黑旋風',
                  text: '殺得好！俺早就說過，這江山早該換宋哥哥來坐！',
                },
              ],
            },
          ],
        },
      },
    ],
    linkedStageId: 'stage_7r_jizhou',
    next: { type: 'chapter', chapterId: 'ch_8r_chenqiao' },
  },

  // =========================================================================
  // 紅線第八回：會師中原・攻克陳橋宣德門
  // =========================================================================
  {
    id: 'ch_8r_chenqiao',
    chapterNumber: 8,
    act: 'red',
    title: '紅線第八回・會師中原・攻克陳橋宣德門',
    subtitle: '五虎齊出破禁軍，陳橋驛生擒樞密使童貫',
    summary:
      '高俅伏誅的消息震動東京！梁山大軍西渡黃河、連克濟州與大名府，中原百姓開城相迎。樞密使童貫調集十萬京師御林禁軍死守陳橋驛——當年趙匡胤黃袍加身之地，如今成了梁山五虎將與禁軍最後決戰的修羅場！',
    goldReward: 1400,
    scenes: [
      {
        id: 'ch8r_s1',
        title: '第一幕・兵臨陳橋驛・十萬禁軍背水陣',
        subtitle: '百年前黃袍加身地，今日杏黃大旗捲風雷',
        sceneBg: 'camp',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '梁山十萬義軍分三路西進，沿途開倉放糧、法辦貪官，數十州縣望風歸附！僅兩月便逼近東京汴梁門戶——陳橋驛。',
            byFlag: {
              red_benevolent_march: '梁山十萬義軍分三路西進，沿途開倉放糧、法辦貪官。濟州放歸的降卒早一步回到家鄉，逢人便說梁山的好處，數十州縣未戰先開城門！僅兩月便逼近東京汴梁門戶——陳橋驛。',
              red_iron_dominion: '梁山十萬大軍分三路西進，高俅的首級懸於軍前。傳檄所至，州縣官吏或棄城而逃，或跪迎道旁，百姓卻家家閉戶，不敢出聲。僅兩月便逼近東京汴梁門戶——陳橋驛。',
            },
          },
          {
            speakerId: 'tongguan',
            speakerName: '童貫',
            title: '樞密使',
            text: '（身披金甲立於陳橋箭樓，聲嘶力竭）御林禁軍聽令！身後便是大宋京師汴梁！太師蔡京已許下萬兩黃金重賞，誰能斬殺宋江、盧俊義，立封萬戶侯！放箭！！',
            byFlag: {
              red_benevolent_march: '（身披金甲立於陳橋箭樓，聲嘶力竭）御林禁軍聽令！營中誰再敢說梁山發路費、放降卒，立斬不赦！太師蔡京已許下萬兩黃金重賞，誰能斬殺宋江、盧俊義，立封萬戶侯！放箭！！',
              red_iron_dominion: '（身披金甲立於陳橋箭樓，聲嘶力竭）御林禁軍聽令！高太尉的首級，你們都看見了！落在梁山手裡，降也是死，戰也是死，倒不如跟本帥殺出一條生路！放箭！！',
            },
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '玉麒麟',
            sceneBg: 'fire',
            text: '關勝、林沖、秦明、呼延灼、董平！五虎將全軍突擊，隨我正面碾碎童貫中軍！',
          },
        ],
      },
      {
        id: 'ch8r_s2',
        title: '第二幕・五虎破陣・生擒童貫開京門',
        subtitle: '禁軍潰散，開封城樓近在眼前',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'tongguan',
            speakerName: '童貫',
            title: '樞密使',
            text: '（落馬被張清飛石擊中眉心，遭魯智深一把揪住衣領！）別、別殺我！我願獻出禁軍虎符……！',
          },
          {
            speakerId: 'luzhishen',
            speakerName: '魯智深',
            title: '花和尚',
            text: '呸！你這老閹賊搜刮軍餉害苦天下百姓，如今還想活命？押去東京城下示眾，叫蔡京看看他的下場！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '梁山大元帥',
            sceneBg: 'night_road',
            text: '（勒馬立於陳橋高崗，遙望十里外燈火通明卻搖搖欲墜的東京汴梁城）百餘年前，太祖皇帝在這裡黃袍加身開啟大宋；今日，咱們一百單八條好漢站在同一片土地上。明天黎明——總攻汴京！',
          },
        ],
      },
    ],
    linkedStageId: 'stage_8r_chenqiao',
    next: { type: 'chapter', chapterId: 'ch_9r_bianjing' },
  },

  // =========================================================================
  // 紅線第九回（紅線終局）：直搗東京・金鑾殿改天換日
  // =========================================================================
  {
    id: 'ch_9r_bianjing',
    chapterNumber: 9,
    act: 'red',
    title: '紅線第九回・直搗東京・金鑾殿改天換日',
    subtitle: '破宣德門誅蔡京六賊，大慶殿定百年天命',
    summary:
      '黎明破曉，梁山百八好漢殺入東京汴梁！李逵、武松雙斧戒刀劈開宣德宮門，盧俊義、林沖直取大慶殿！北宋六賊之首蔡京與楊戩伏誅，金鑾殿上宋江直面宋徽宗趙佶——大宋的歷史，將由你在最後一刻親手重寫！',
    goldReward: 2000,
    scenes: [
      {
        id: 'ch9r_s1',
        title: '第一幕・破宣德門・誅滅六賊蔡京',
        subtitle: '百八好漢齊入汴京，積怨二十載今日清算',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '汴京南薰門在城內百姓與燕青、石秀內應之下轟然洞開！杏黃大旗如潮水湧入御街，六賊黨羽四散奔逃，唯有太師蔡京與楊戩仍率死士固守大慶殿前廣場。',
          },
          {
            speakerId: 'caijing',
            speakerName: '蔡京',
            title: '當朝太師',
            text: '（面色鐵青，指著衝入宮門的梁山眾將歇斯底里大喊）反了！全反了！宋江你這鄆城小吏，竟敢犯闕逼宮！護駕！快來人護駕！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '（揮舞雙板斧衝在最前，大笑如雷）老狗賊！當年江州你要砍俺哥哥的頭，今日俺鐵牛來砍你的頭！楊戩這閹狗也一併拿命來！',
          },
        ],
      },
      {
        id: 'ch9r_s1b',
        title: '第一幕・六賊伏誅',
        subtitle: '積怨二十載，今日清算',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（雪花戒刀寒光閃過，瞬息斬落楊戩佩劍！）蔡京、楊戩、童貫——大宋六賊今日盡數伏法！',
          },
          {
            speakerId: 'caijing',
            speakerName: '蔡京',
            title: '當朝太師',
            text: '（跌坐石階，老淚縱橫）我蔡京執政二十年，竟毀於一群水泊草寇之手……天哪！！',
          },
        ],
      },
      {
        id: 'ch9r_s2',
        title: '第二幕・金鑾殿對質・直面宋徽宗',
        subtitle: '天下者，乃天下人之天下，非一人之私產',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '大慶殿朱門敞開，滿朝文武瑟瑟發抖。龍椅之上，只剩脫下龍袍、面容蒼白的宋徽宗趙佶，以及挺身護於御階前的忠臣宿元景。',
          },
          {
            speakerId: 'suyuanjing',
            speakerName: '宿元景',
            title: '宿太尉',
            text: '（張開雙臂擋於階前，神色悲壯卻毫無懼色）宋公明！六賊已誅，京師百姓安然無恙！老夫深知官家昏聵誤國，但若大開殺戒、天下四分五裂，北邊大遼與女真金國必乘虛南下！你究竟意欲何為？',
            byFlag: {
              red_benevolent_march: '（立於階前，整衣長揖）宋公明！老夫一路聽百姓說，義軍過處秋毫無犯，連濟州的降卒都領了路費還鄉。正因如此，老夫才敢站在這裡問你一句：六賊已誅，北邊遼、金虎視眈眈，這天下，你可願給它留一條活路？',
              red_iron_dominion: '（張開雙臂死死擋在階前，聲音發顫，卻不退半步）宋公明！高俅首級傳遍各州，陳橋禁軍寧死不敢降，京師百姓家家閉門，只道梁山要屠城！你今日若再殺下去，與那六賊何異？要上這玉階，先從老夫身上踏過去！',
            },
          },
          {
            speakerId: 'huizong',
            speakerName: '趙佶',
            title: '宋徽宗',
            text: '（望著階下百八位威風凜凜的英雄，長長嘆息）……朕沉迷書畫、寵信蔡京高俅，以致花石綱逼反江南、酷政逼反山東。宋江，如今汴京已在你掌中，這天下江山，你打算如何處置？',
            byFlag: {
              red_benevolent_march: '（自己走下龍椅，望著階下群雄，長長嘆息）……朕聽說，濟州的降卒跪在道旁送你，久久不肯離去。朕坐了二十多年天下，竟沒做過一件這樣的事。宋江，朕不求饒，只求你善待百姓。這江山，你打算如何處置？',
              red_iron_dominion: '（癱坐龍椅，面如死灰，不敢直視階下）高俅的首級……朕見過了。宋江，你要這龍椅，拿去便是。只求莫傷朕的兒女，莫燒了這滿城書畫……這天下江山，你說如何，便如何……',
            },
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '哥哥，如今兵威震動天下，全軍一百單八將竟無一人折損！是迫徽宗退位、清君側立新政以固中原，還是順應群雄心願——登基改元、由哥哥親領百八將北伐遼金、開創大順新朝？',
            byFlag: {
              red_benevolent_march: '哥哥，一路寬待降卒，如今各州送來的不是戰書，是萬民聯名的狀子，都說願聽梁山號令。民心在此：迫徽宗退位、清君側立新政，水到渠成；若哥哥登基改元、北伐遼金，天下也必有人相隨。只看哥哥怎麼選。',
              red_iron_dominion: '哥哥，各州懾於兵威，不敢不從，心中卻未必服。此時登基改元、以威鎮天下，無人敢有二話；若迫徽宗退位、改立新政，也正可收回這一路失去的人心。只看哥哥怎麼選。',
            },
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '梁山大元帥',
            text: '（緩緩步上金鑾玉階，目光掃過龍椅與身後生死與共的百八位兄弟，做出了決定中華百年氣運的最終抉擇……）',
            byFlag: {
              red_benevolent_march: '（緩緩步上金鑾玉階，想起濟州道旁那些不肯起身的降卒，又回頭望了望生死與共的百八位兄弟，做出了決定中華百年氣運的最終抉擇……）',
              red_iron_dominion: '（緩緩步上金鑾玉階，靴底的血一路印在白玉之上。滿殿無聲，只聽得見他自己的腳步。他在龍椅前站定，做出了決定中華百年氣運的最終抉擇……）',
            },
          },
        ],
        choice: {
          prompt: '【紅線最終抉擇】立於東京金鑾殿之巔，宋江將為大宋與梁山開創何種結局？',
          options: [
            {
              label: '【清君側・開新政】迫徽宗禪讓退位，由宿太尉輔政、梁山執掌兵權革新天下！',
              sublabel: '邁向【紅線正統結局・替天行道開新朝】（重義止戈・不貪帝位）',
              alignmentDelta: 10,
              setFlag: 'final_red_reform',
              clearFlags: ['final_red_emperor'],
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '替天行道大元帥',
                  text: '宋江起於草野，非為一己龍椅！即日起廢除花石綱、明正六賊之罪、迫徽宗退位閉宮悔過，由宿太尉重整文官清流，我梁山百八將鎮守邊關、永保天下黎民不受欺凌！',
                },
                {
                  speakerId: 'suyuanjing',
                  speakerName: '宿元景',
                  title: '宿太尉',
                  text: '（激動長揖及地）宋公明胸懷天下、不貪皇權，真乃伊尹、周公之大義！老夫願竭盡殘生，與梁山共開太平盛世！',
                  byFlag: {
                    red_iron_dominion: '（怔住許久，老淚縱橫）老夫只道今日必死於階前……宋公明，你既能在此刻收刀，從前流的血，便由新政一點一點來償。老夫願竭盡殘生，與梁山共開太平！',
                  },
                },
              ],
            },
            {
              label: '【改天換日・水滸稱王】趙宋氣數已盡！由宋江登基改元「天義」，百八將封王定九州！',
              sublabel: '邁向【紅線霸主結局・水滸天王定九州】（鐵血開國・北滅遼金絕靖康之恥！）',
              alignmentDelta: -15,
              setFlag: 'final_red_emperor',
              clearFlags: ['final_red_reform'],
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '天義開國天王',
                  text: '趙家天下既已腐朽入骨，留之何用！今日起廢除腐朽舊朝，改國號為「大義」！吳用為相、盧俊義為大將軍、五虎將分鎮燕雲！有我百八星宿在，北方遼金休想踏過黃河半步！',
                },
                {
                  speakerId: 'suyuanjing',
                  speakerName: '宿元景',
                  title: '宿太尉',
                  text: '',
                  byFlag: {
                    red_benevolent_march: '（默然良久，終於屈膝）老夫是大宋的臣子，本該死節。可你若始終記得濟州道上那些降卒……這天下，老夫便替百姓信你這一回。',
                    red_iron_dominion: '（解下官帽，輕輕放在玉階上）老夫攔不住你。只願天義天王日後午夜夢回，還記得今日這滿城緊閉的門。',
                  },
                },
                {
                  speakerId: 'likui',
                  speakerName: '李逵',
                  title: '黑旋風',
                  text: '哈哈哈哈哈！俺鐵牛盼了半輩子的這一天終於到了！萬歲！宋江哥哥萬歲！！',
                },
              ],
            },
          ],
        },
      },
    ],
    linkedStageId: 'stage_9r_daqing',
    next: { type: 'ending', route: 'red' },
  },
];

export const RED_ENDINGS: EndingDef[] = [
  {
    id: 'ending_red_reform',
    route: 'red',
    isTrueEnding: false,
    seal: '紅線正統結局・清君側開新朝',
    title: '替天行道・清君側定盛世',
    subtitle: '手刃六賊不戀龍椅，百八星宿化作中興社稷之柱石',
    conditionText: '走紅線完成第九回，並於金鑾殿選擇【清君側・開新政】',
    epiloguePoem:
      '一怒清君側，奸邪盡伏誅；\n不貪金鑾位，唯願百姓蘇。\n五虎鎮幽薊，百八護神州；\n從此無靖康，忠義千載留。',
    scenes: [
      {
        id: 'end_r_reform_1',
        title: '終幕・新政維新・靖康不再',
        subtitle: '方臘歸順、燕雲固若金湯，萬民共頌及時雨',
        sceneBg: 'court',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '汴京六賊既除，花石綱永世廢止，江南聖公方臘聞訊竟主動罷兵歸順新政！宿元景執掌中書省革除弊政，宋江受封護國忠義王卻自請歸鎮山東與河北邊防。',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '禁軍總教頭',
            text: '（重返東京教場，望著旗幟鮮明的新軍微笑）大仇已報，奸臣已除，大宋八十萬禁軍終於不再為權奸效力。娘子在天之靈，可以安息了。',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（與魯智深對飲大碗烈酒）嘿！這回沒人再逼著弟兄們去送死了。痛快！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '護國忠義王',
            text: '（回望八百里梁山方向，朗聲長笑）晁蓋哥哥，你看這朗朗乾坤——咱們梁山一百單八條好漢，終究沒有辜負「替天行道」這四個字！',
          },
        ],
      },
    ],
    heroFates: [
      { heroId: 'songjiang', fate: '功成不居帝位，受封護國忠義王，總領北疆軍務，萬民立生祠供奉。' },
      { heroId: 'lujunyi', fate: '出任河北宣撫使，率關勝、呼延灼收復燕雲十六州，絕金兵南下之路。' },
      { heroId: 'linchong', fate: '雪恨高俅後重掌禁軍教頭之職，練出威震北疆的鐵血新軍。' },
      { heroId: 'wuyong', fate: '與宿元景共推變法減稅，百姓休養生息，號稱「天機名相」。' },
      { heroId: 'luzhishen', fate: '辭官不受，雲遊天下名剎，偶回梁山與武松大醉三日。' },
      { heroId: 'wusong', fate: '巡察天下不平事，雙戒刀威名令各地豪強貪吏聞風喪膽。' },
      { heroId: 'likui', fate: '封為御前先鋒將軍，成日嫌官服憋悶，常溜去水泊與阮氏兄弟飲酒。' },
      { heroId: 'gongsunsheng', fate: '見天下清平、星宿無損，欣然歸隱二仙山修道。' },
    ],
  },
  {
    id: 'ending_red_emperor',
    route: 'red',
    isTrueEnding: true,
    seal: '紅線霸主真結局・水滸天王定九州',
    title: '改天換日・大義新朝定乾坤',
    subtitle: '百八天罡齊開國，北滅遼金、永絕靖康之恥的熱血霸業！',
    conditionText: '走紅線完成第九回，並於金鑾殿選擇【改天換日・水滸稱王】',
    epiloguePoem:
      '昔日潯陽醉反詩，今朝龍椅定乾坤；\n天罡開國銷兵氣，五虎橫刀掃塞塵。\n大秤分金天下樂，水滸英雄第一春！',
    scenes: [
      {
        id: 'end_r_emp_1',
        title: '終幕・大義開國・五虎掃蕩燕雲',
        subtitle: '梁山改寫華夏史詩，百八星宿無一殞落',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '天義元年春，宋江於東京大慶殿登基稱王，減免天下賦稅三年，分田予流民，追尊托塔天王晁蓋為開國武烈王！一百單八將齊聚金鑾殿，無一人折損，寫下空前絕後的開國神話！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '開國右丞相',
            text: '啟稟天王！盧俊義大將軍與關勝、林沖、呼延灼、秦明、花榮五路鐵騎已長驅直入幽燕，大遼乞降、女真遠遁漠北，自此中原百年無北顧之憂！',
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '鎮北武安王',
            text: '當年誰言草莽不可成大事？只要上無奸佞、下恤黎民，這大義新朝便能千秋永固！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '鎮國黑旋風大將軍',
            text: '哈哈哈哈哈！哥哥當了大皇帝，俺鐵牛當了大將軍，天天大碗吃肉、沒人敢欺負窮苦人——這日子才叫痛快！！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '大義開國天王',
            text: '（舉樽望向殿中百八位笑語晏晏的弟兄）乾杯！敬晁天王，敬天下蒼生，敬咱們永不散場的八百里水泊弟兄！',
          },
        ],
      },
    ],
    heroFates: [
      { heroId: 'songjiang', fate: '建號「大義」，輕徭薄賦、整軍經武，成一代布衣開國明君。' },
      { heroId: 'lujunyi', fate: '封鎮北武安王，率五虎將北定燕雲、震懾漠北，威名遠播萬里。' },
      { heroId: 'wuyong', fate: '拜開國丞相，制定法度、唯才是舉，奠定新朝百年基業。' },
      { heroId: 'linchong', fate: '封平北上將軍，血刃高俅後北破契丹，終生無憾。' },
      { heroId: 'guansheng', fate: '封武聖大將軍，與呼延灼、秦明、董平並列開國五虎上將。' },
      { heroId: 'huarong', fate: '封御林神箭大都督，貼身護衛天義朝廷，箭名冠絕當世。' },
      { heroId: 'wusong', fate: '封執法御史大將軍，專斬不法官吏，與魯智深成為民間最敬仰的雙雄。' },
      { heroId: 'yanqing', fate: '婉拒高官厚祿，唯任天下巡察特使，浪跡天涯、逍遙自在。' },
    ],
  },
];
