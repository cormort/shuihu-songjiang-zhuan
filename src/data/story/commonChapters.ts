import { StoryChapter } from '../../types/game';

export const COMMON_CHAPTERS: StoryChapter[] = [
  // =========================================================================
  // 序章：伏魔殿誤走天罡・鄆城縣私放晁蓋
  // =========================================================================
  {
    id: 'ch_0_prologue',
    chapterNumber: 0,
    act: 'prologue',
    title: '序章・天罡降世・及時雨初露鋒芒',
    subtitle: '洪太尉誤走妖魔，宋押司私放晁天王',
    summary:
      '大宋仁宗嘉祐年間，龍虎山伏魔之殿石碑崩裂，一百單八道金光直衝天際。數十年後，徽宗朝奸臣蔡京、高俅、童貫把持朝政，鄆城小吏宋江為救義兄晁蓋，從此踏上萬丈波瀾的宿命之途。',
    unlockHeroes: [],
    goldReward: 120,
    scenes: [
      {
        id: 'ch0_s1',
        title: '序幕・伏魔之殿・百八星宿降凡塵',
        subtitle: '大宋朝野暗流湧動，水泊風雲初起',
        sceneBg: 'palace',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '大宋宣和年間，東京汴梁繁華依舊，御花園中奇花異石堆積如山；然千里之外，山東河北旱澇頻仍，蔡京、高俅、童貫、楊戩等權奸把持朝政，百姓流離失所。',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '傳聞當年洪太尉於江西龍虎山誤開伏魔之殿，放出三十六員天罡星、七十二座地煞星。數十載後，這百單八條好漢正散落江湖四海，靜待一場驚天動地的聚義。',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '鄆城縣押司',
            sceneBg: 'night_road',
            text: '（手執公文，望著窗外殘月長嘆）生辰綱十萬貫金珠，原是梁中書搜刮大名府民脂民膏孝敬蔡京的贓銀。晁蓋哥哥與吳用先生在黃泥岡劫了這筆不義之財……如今濟州府捕快已到鄆城！',
          },
          {
            speakerId: 'chaogai',
            speakerName: '晁蓋',
            title: '東溪村保正',
            sceneBg: 'manor',
            text: '公明賢弟！三更半夜單騎趕來東溪村，莫非官府已查到黃泥岡一案？',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '哥哥快收拾細軟，即刻投奔八百里水泊梁山！濟州何濤已帶人到了鄆城縣，我權且穩住公差，待天明哥哥便走脫不得了！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '（羽扇輕搖，深深一揖）宋押司冒著滅門之險前來報信，這份大恩大德，東溪村七條好漢銘記五內！只是押司回縣之後，如何向官府交代？',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '宋江平生別無所長，唯重一個「義」字！哥哥們先行上山，若有朝一日宋江落難，再來水泊尋諸位兄弟吃酒。',
          },
        ],
        choice: {
          prompt: '送別晁蓋、吳用遠去，宋江回望大宋夜空，心中立下何種初志？',
          options: [
            {
              label: '願效忠義，他日博個封妻蔭子、青史留名',
              sublabel: '藍線・忠義招安傾向 +8（獲贈銀兩 100 兩）',
              alignmentDelta: 8,
              goldDelta: 100,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '我祖宗世為大宋良民，私放晁兄實乃救義之舉。但願有朝一日朝廷清明，好漢們都能報效國家，留個清白名聲！',
                },
                {
                  speakerId: 'narrator',
                  speakerName: '旁白',
                  text: '然而天不從人願——不久之後，鄆城怒殺閻婆惜、逃亡滄州柴進莊上，宋江輾轉投奔清風寨好友花榮，一場席捲青州的風暴即將拉開序幕！',
                },
              ],
            },
            {
              label: '奸臣當道如此，唯有江湖好漢方能替天行道！',
              sublabel: '紅線・聚義造反傾向 +8（獲贈銀兩 100 兩）',
              alignmentDelta: -8,
              goldDelta: 100,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '蔡京高俅魚肉天下，竟叫晁兄這等豪傑無容身之處！若這世道容不得忠良，總有一天，便由我們江湖好漢來掀翻這片黑天！',
                },
                {
                  speakerId: 'narrator',
                  speakerName: '旁白',
                  text: '不久後鄆城事發，宋江被迫亡命江湖，途經滄州、清風山，一步步被命運推向清風寨的血戰風暴！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_1_qingfeng' },
  },

  // =========================================================================
  // 第一回：清風山劫囚
  // =========================================================================
  {
    id: 'ch_1_qingfeng',
    chapterNumber: 1,
    act: 'common',
    title: '第一回・清風山劫囚',
    subtitle: '花榮怒射鎮三山，宋公明初聚義師',
    summary:
      '宋江投奔清風寨好友小李廣花榮，卻遭文知寨劉高恩將仇報誣陷為賊。青州都監黃信押解囚車赴青州，花榮與清風山燕順率眾半路截殺，宋江從此正式踏出反抗官府的第一步。',
    linkedStageId: 'stage_1_qingfeng',
    unlockHeroes: ['daizong', 'likui', 'linchong', 'wuyong'],
    goldReward: 380,
    scenes: [
      {
        id: 'ch1_pre',
        title: '第一回・清風山夜起風雷',
        subtitle: '劉高恩將仇報，花榮怒反官府',
        sceneBg: 'night_road',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '宋江避難來到青州清風寨，元宵觀燈之夜，竟遭恩將仇報的文知寨劉高鎖拿入獄，更連累武知寨「小李廣」花榮同被青州都監黃信押入囚車！',
          },
          {
            speakerId: 'yanshun',
            speakerName: '燕順',
            title: '清風山寨主',
            text: '弟兄們！囚車裡押著的正是天下聞名的「及時雨」宋公明哥哥與小李廣花榮！今夜無論如何也要砸爛囚車，救出宋哥哥！',
          },
          {
            speakerId: 'huarong',
            speakerName: '花榮',
            title: '小李廣',
            text: '（掙斷繩索，挽弓搭箭）劉高狗官恩將仇報，黃信助紂為虐！燕順兄弟，且護住宋江哥哥，讓我一箭射落官軍帥旗！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '花榮賢弟、燕順兄長，宋江一介流亡罪人，累得諸位棄官舉義……此恩此德，容宋江他日粉身碎骨以報！',
          },
        ],
      },
      {
        id: 'ch1_battle',
        title: '戰役演義・神箭驚落鎮三山',
        subtitle: '清風山林道劫囚車，花榮箭威震青州',
        sceneBg: 'mountain',
        lines: [
          {
            speakerId: 'huangxin',
            speakerName: '黃信',
            title: '鎮三山',
            text: '花榮反賊！你既丟棄官身落草，今日休怪同僚無情，吃我喪門劍！',
          },
          {
            speakerId: 'huarong',
            speakerName: '花榮',
            title: '小李廣',
            text: '劉高誣良為盜，你盲目聽信讒言！看我這一箭，不取你性命，先射落你頭上紅纓！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '弓弦震響，一道銀光劃破夜林——黃信頭盔上的朱紅帽纓應聲斷落！官軍見花榮箭法如神，頓時陣腳大亂，燕順趁勢砍翻劉高，生擒清風寨眾軍。',
          },
          {
            speakerId: 'huangxin',
            speakerName: '黃信',
            title: '鎮三山',
            text: '（策馬狼狽退走）好快的神箭！青州慕容知府與我師父霹靂火秦明必不饒你們！',
          },
        ],
      },
      {
        id: 'ch1_post',
        title: '戰後抉擇・清風落草的路口',
        subtitle: '既已劫囚反官，何去何從？',
        sceneBg: 'camp',
        lines: [
          {
            speakerId: 'yanshun',
            speakerName: '燕順',
            title: '錦毛虎',
            text: '痛快！劉高伏誅，黃信夾著尾巴逃回青州去了。宋哥哥，不如乾脆在清風山扯旗聚義，一起上梁山泊投奔晁蓋哥哥吧！',
          },
          {
            speakerId: 'huarong',
            speakerName: '花榮',
            title: '小李廣',
            text: '官逼民反，事已至此。只是青州知府必定發兵報復，哥哥以為我們該當如何處置投降的官軍士卒？',
          },
        ],
        choice: {
          prompt: '宋江看著被俘的官軍士卒，心中浮現截然不同的念頭：',
          options: [
            {
              label: '釋放降卒，盼他日朝廷明察招安（忠義藍線）',
              sublabel: '藍線・忠義招安傾向 +12，獲得【金創靈藥】般厚德名望與軍資 100 兩',
              alignmentDelta: 12,
              goldDelta: 100,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '這些廂軍不過是奉命行事的苦命人。盡數放歸，只叫他們傳話青州——宋江只誅貪官劉高，心裡仍念著大宋江山，盼他日能得朝廷招安！',
                },
                {
                  speakerId: 'huarong',
                  speakerName: '花榮',
                  title: '小李廣',
                  text: '哥哥仁義寬厚，花榮佩服！只是如今風聲已緊，我們還是先護送哥哥避過風頭再圖後計。',
                },
              ],
            },
            {
              label: '收編壯丁，毀棄官印立誓與朝廷決裂（聚義紅線）',
              sublabel: '紅線・聚義造反傾向 +12，獲得【百步穿楊弓】賞賜',
              alignmentDelta: -12,
              rewardEquipmentId: 'w_long_bow',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '昏君寵信奸邪，官府上下蛇鼠一窩！願留的兄弟皆入我義軍，從今往後大碗喝酒、大秤分金銀，管他什麼狗屁官身！',
                },
                {
                  speakerId: 'yanshun',
                  speakerName: '燕順',
                  title: '錦毛虎',
                  text: '哈哈哈哈！這才像話！有宋哥哥領頭，咱們殺上青州也不怕！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_2_jiangzhou' },
  },

  // =========================================================================
  // 第二回：江州劫法場
  // =========================================================================
  {
    id: 'ch_2_jiangzhou',
    chapterNumber: 2,
    act: 'common',
    title: '第二回・江州劫法場',
    subtitle: '潯陽樓醉題反詩，梁山泊大鬧江州',
    summary:
      '宋江因家書所賺刺配江州，結識神行太保戴宗、黑旋風李逵、浪裡白條張順，卻於潯陽樓醉題反詩遭黃文炳告發。午時三刻十字街口，李逵揮斧從天而降，晁蓋、吳用、林沖率梁山大軍殺入江州劫法場！',
    linkedStageId: 'stage_2_jiangzhou',
    unlockHeroes: ['zhangshun', 'luzhishen', 'wusong', 'gongsunsheng'],
    goldReward: 500,
    scenes: [
      {
        id: 'ch2_pre',
        title: '第二回・潯陽反詩・十字街風雲',
        subtitle: '黃文炳陰謀告密，梁山群雄星夜馳援',
        sceneBg: 'execution',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '清風山後宋江歸家奔喪遭捕，刺配江州牢城，幸得神行太保戴宗、黑旋風李逵、浪裡白條張順照拂。一日獨飲潯陽樓，感慨身世悲涼，醉後提筆寫下：「他時若遂凌雲志，敢笑黃巢不丈夫！」',
          },
          {
            speakerId: 'huangwenbing',
            speakerName: '黃文炳',
            title: '無為軍通判',
            text: '（陰笑）宋江竟敢自比黃巢！蔡九知府已得東京蔡太師回書——午時三刻，十字街口將宋江、戴宗一併問斬！',
          },
          {
            speakerId: 'daizong',
            speakerName: '戴宗',
            title: '神行太保',
            text: '（被五花大綁跪於法場）哥哥休慌！我雖失手被擒，吳用軍師與晁蓋天王必已識破假書之計，援兵就在眼前！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '（一聲霹靂大吼，赤膊提雙板斧自茶坊屋頂躍下！）不干鳥事！哪個敢動俺宋江哥哥與戴院長一根汗毛，吃鐵牛兩板斧！',
          },
          {
            speakerId: 'chaogai',
            speakerName: '晁蓋',
            title: '托塔天王',
            text: '江州百姓莫驚！我乃梁山泊托塔天王晁蓋！吳用軍師、林沖、花榮，隨我殺入十字街，救出公明賢弟與戴宗！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '張順兄弟已在白龍廟江邊備好戰船！諸位務必護住宋公明哥哥，斬殺惡賊黃文炳，順勢殺出江州城！',
          },
        ],
      },
      {
        id: 'ch2_battle',
        title: '戰役演義・雙斧開道血染十字街',
        subtitle: '黑旋風怒劈黃文炳，浪裡白條江岸接應',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '丈八蛇矛在此！官軍騎兵休想靠近法場半步——宋公明哥哥、戴兄弟，快上馬！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '黃文炳這尖嘴猴腮的狗官！寫幾句醉詩也要害人性命，今日鐵牛把你砍成肉醬！',
          },
          {
            speakerId: 'huangwenbing',
            speakerName: '黃文炳',
            title: '無為通判',
            text: '護衛！快擋住這黑殺星！啊——饒命啊！！',
          },
          {
            speakerId: 'zhangshun',
            speakerName: '張順',
            title: '浪裡白條',
            sceneBg: 'lake',
            text: '（撐舟泊於白龍廟江岸）宋哥哥、晁天王、諸位好漢快上船！官軍水師追來也休怕，在這潯陽江裡，張順讓他們有來無回！',
          },
        ],
      },
      {
        id: 'ch2_post',
        title: '白龍廟小聚義・正式歸心梁山',
        subtitle: '二十九位好漢齊聚白龍廟，共赴八百里水泊',
        sceneBg: 'lake',
        lines: [
          {
            speakerId: 'chaogai',
            speakerName: '晁蓋',
            title: '托塔天王',
            text: '哈哈哈哈！今日大鬧江州，痛快至極！公明賢弟、戴宗、李逵、張順兄弟，從今往後咱們齊上八百里水泊梁山，共享大塊吃肉、大碗喝酒的快活日子！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（雙膝跪地叩謝）若非哥哥與眾位兄弟冒死相救，宋江早已身首異處！只是如今反詩遍傳天下，蔡京父子絕不會善罷甘休……',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '公明哥哥如今名正言順坐上梁山第二把交椅，群雄歸心。唯獨山寨將來大計——我們舉旗梁山，究竟該豎起什麼名號？',
          },
        ],
        choice: {
          prompt: '初登梁山聚義廳，宋江為梁山定下何種立寨大義？',
          options: [
            {
              label: '立「替天行道」旗，只反貪官不反皇帝（忠義藍線）',
              sublabel: '藍線・忠義招安傾向 +14，獲得寶物【九天玄女天書】',
              alignmentDelta: 14,
              rewardEquipmentId: 'acc_tianshu',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '我等皆為貪官蔡京、黃文炳所逼，非是悖逆之徒。立起「替天行道」杏黃旗，專斬奸邪、愛護黎民，來日必有雲開見日之時！',
                },
                {
                  speakerId: 'wuyong',
                  speakerName: '吳用',
                  title: '智多星',
                  text: '哥哥深謀遠慮，此名既得民心，亦為山寨留得進退餘地。',
                },
              ],
            },
            {
              label: '高喊「殺去東京奪鳥位」，徹底與趙宋決裂（聚義紅線）',
              sublabel: '紅線・聚義造反傾向 +14，獲得軍資 350 兩',
              alignmentDelta: -14,
              goldDelta: 350,
              followUp: [
                {
                  speakerId: 'likui',
                  speakerName: '李逵',
                  title: '黑旋風',
                  text: '好啊哥哥！就該殺去東京，叫晁蓋哥哥做大皇帝，宋江哥哥做小皇帝，俺鐵牛做個大將軍！',
                },
                {
                  speakerId: 'linchong',
                  speakerName: '林沖',
                  title: '豹子頭',
                  text: '（握緊丈八蛇矛）高俅老賊仍在朝堂作威作福。宋公明哥哥若要反這腐朽朝廷，林沖願為先鋒馬前卒！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_3_zhujiazhuang' },
  },

  // =========================================================================
  // 第三回：三打祝家莊
  // =========================================================================
  {
    id: 'ch_3_zhujiazhuang',
    chapterNumber: 3,
    act: 'common',
    title: '第三回・三打祝家莊',
    subtitle: '病尉遲智破盤陀路，梁山軍威震獨龍岡',
    summary:
      '獨龍岡祝家莊與梁山為敵，前兩次攻莊受挫於盤陀路迷陣與鐵棒欒廷玉、一丈青扈三娘。宋江親率林沖、魯智深、武松、公孫勝三打祝家莊，石秀探破白楊樹暗記，孫立裡應外合一舉破莊，得糧五十萬石！',
    linkedStageId: 'stage_3_zhujiazhuang',
    unlockHeroes: ['shixiu', 'sunli', 'husanniang', 'ruanxiaoqi'],
    goldReward: 650,
    scenes: [
      {
        id: 'ch3_pre',
        title: '第三回・三打祝家莊・智計雙絕',
        subtitle: '二龍山英豪來助，孫立潛伏獨龍岡',
        sceneBg: 'manor',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '獨龍岡祝家莊豪強割據，前兩戰倚仗盤陀路迷陣、鐵棒欒廷玉與扈家莊女將一丈青扈三娘，令梁山折損不小。幸得石秀孤身探明「遇白楊樹便轉彎」的破陣口訣！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '哥哥放心，此番「病尉遲」孫立已假借登州提轄身分投奔師兄欒廷玉，潛伏祝家莊內。待戰局酣處，莊內火起便是破敵之時！',
          },
          {
            speakerId: 'luzhishen',
            speakerName: '魯智深',
            title: '花和尚',
            text: '哈哈！洒家與武松兄弟正欲投奔梁山，聽聞宋公明哥哥三打祝家莊，特來助拳！看洒家六十二斤禪杖砸開這祝家大門！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '祝家三傑不足道，唯有教頭欒廷玉是條硬漢。武松的雪花雙戒刀正要會他一會。',
          },
          {
            speakerId: 'gongsunsheng',
            speakerName: '公孫勝',
            title: '入雲龍',
            text: '貧道已觀天象，今日微風助火，正合吳軍師裡應外合之奇謀！',
          },
        ],
      },
      {
        id: 'ch3_battle',
        title: '戰役演義・火燒祝莊・收服一丈青',
        subtitle: '林沖力克祝家三傑，孫立內應定乾坤',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'husanniang',
            speakerName: '扈三娘',
            title: '一丈青',
            text: '（雙刀飛舞，策青驄馬殺出）梁山眾將休得張狂！扈家莊一丈青在此，誰敢接我日月雙刀！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '女將軍好身手！林沖不傷你性命——（丈八蛇矛一挑一捲，卸去雙刀）得罪了，且請上梁山暫住！',
          },
          {
            speakerId: 'sunli',
            speakerName: '孫立',
            title: '病尉遲',
            text: '（莊內號砲轟鳴，火光沖天！）欒師兄休怪！今日各為其主，孫立助梁山打開莊門！',
          },
          {
            speakerId: 'luantingyu',
            speakerName: '欒廷玉',
            title: '鐵棒',
            text: '（仰天長嘆）孫立師弟，你竟行此計……罷了！既受祝太公厚恩，便與行者武松決一死戰，不負平生武名！',
          },
        ],
      },
      {
        id: 'ch3_post',
        title: '獨龍岡凱旋・五十萬石糧草',
        subtitle: '破莊收糧震山東，民心與兵勢的抉擇',
        sceneBg: 'camp',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '祝家莊一朝攻破，梁山得糧五十萬石，足支山寨數年軍用！石秀、孫立、扈三娘與二龍山群雄盡數歸心，梁山泊聲勢從此名動天下。',
          },
          {
            speakerId: 'shixiu',
            speakerName: '石秀',
            title: '拚命三郎',
            text: '哥哥，祝家莊周邊數十村莊百姓曾受祝家盤剝，如今糧倉全歸我軍，該如何處置？',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '梁山此戰勝得漂亮，但我們如何對待獨龍岡萬民，將決定天下人眼中的梁山是「義軍」還是「強寇」……',
          },
        ],
        choice: {
          prompt: '破祝家莊後，面對五十萬石糧草與周遭鄉民，宋江決定：',
          options: [
            {
              label: '開倉賑濟獨龍岡百姓，嚴禁秋毫無犯（忠義藍線）',
              sublabel: '藍線・忠義招安傾向 +12，獲得寶物【明光黃金鎧】',
              alignmentDelta: 12,
              rewardEquipmentId: 'a_mingguang',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '分發糧米給獨龍岡貧苦鄉親，並厚葬忠勇守節的欒廷玉！令天下百姓皆知，梁山泊乃是仁義之師！',
                },
                {
                  speakerId: 'husanniang',
                  speakerName: '扈三娘',
                  title: '一丈青',
                  text: '宋公明如此重情重義，扈三娘心服口服，願從此效命梁山。',
                },
              ],
            },
            {
              label: '盡數運回水泊擴軍備戰，廣發檄文招兵買馬（聚義紅線）',
              sublabel: '紅線・聚義造反傾向 +12，獲得軍資 500 兩',
              alignmentDelta: -12,
              goldDelta: 500,
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '朝廷大軍遲早來剿！速將五十萬石糧草悉數運回水泊，鑄造戰船甲冑，廣招天下豪傑，做好與東京官軍硬碰硬的準備！',
                },
                {
                  speakerId: 'ruanxiaoqi',
                  speakerName: '阮小七',
                  title: '活閻羅',
                  text: '哈哈！糧足船堅，看高俅那幫奸臣敢不敢來水泊送死！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_4_gaotang' },
  },

  // =========================================================================
  // 第四回：高唐州破妖法・大破連環馬
  // =========================================================================
  {
    id: 'ch_4_gaotang',
    chapterNumber: 4,
    act: 'common',
    title: '第四回・高唐州破妖法・大破連環馬',
    subtitle: '公孫勝五雷破高廉，徐寧鉤鐮破呼延',
    summary:
      '小旋風柴進於高唐州遭高俅堂弟高廉陷害下獄，宋江起兵救援卻受挫於妖術黑霧。戴宗千里請回公孫勝，得羅真人八句天命箴言並破高廉！高俅震怒，遣雙鞭呼延灼率連環甲馬壓境，吳用智賺金槍手徐寧以鉤鐮槍大破鐵騎，收服五虎將秦明、呼延灼與眾豪傑！',
    linkedStageId: 'stage_4_lianhuan',
    unlockHeroes: ['chaijin', 'qinming', 'xuning', 'huyanzhuo', 'yangzhi', 'shijin'],
    // w_hook_spear and a_phoenix_armor already join with xuning's default gear
    goldReward: 750,
    scenes: [
      {
        id: 'ch4_s1',
        title: '第一幕・柴進蒙難・二仙山問道',
        subtitle: '高廉妖法困義軍，羅真人贈八句天命箴言',
        sceneBg: 'mountain',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '高唐州知府高廉仗著堂兄高俅權勢，縱容惡霸殷天錫強奪柴家祖宅，反將曾恩澤無數梁山好漢的小旋風柴進打入枯井死牢。宋江聞訊大怒，親率大軍攻打高唐州！',
          },
          {
            speakerId: 'gaolian',
            speakerName: '高廉',
            title: '高唐州知府',
            sceneBg: 'fire',
            text: '（披髮仗劍，口念邪咒，頓時狂風黑沙蔽日）哈哈哈！區區梁山草寇，也敢與我三百神兵抗衡？看我黑霧雷火燒盡爾等！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '不好！這妖道吹出怪風毒霧，戰馬受驚不前，弟兄們先撤回大寨！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '欲破高廉妖術，非薊州二仙山「入雲龍」公孫勝不可！請戴宗兄弟星夜繫上甲馬，帶李逵前去請師！',
          },
          {
            speakerId: 'luozhenren',
            speakerName: '羅真人',
            title: '二仙山高人',
            sceneBg: 'snow',
            text: '（紫虛觀中白鬚飄逸，對公孫勝與戴宗淡淡道）一清，你與宋公明尚有天罡因果未了。今日便傳你「五雷天心正法」下山破魔——並代老道轉告宋江八字真言：「逢幽而止，遇汴而還」。',
          },
          {
            speakerId: 'gongsunsheng',
            speakerName: '公孫勝',
            title: '入雲龍',
            text: '弟子謹記師尊法旨！戴宗、李逵兄弟，隨我直奔高唐州，破那高廉邪術！',
          },
        ],
      },
      {
        id: 'ch4_s2',
        title: '第二幕・五雷天心訣破高廉・連環鐵騎壓境',
        subtitle: '救出小旋風柴進，呼延灼兵臨水泊',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'gongsunsheng',
            speakerName: '公孫勝',
            title: '入雲龍',
            text: '（松紋古定劍指天，九霄驚雷劈落！）敕！五雷天心正法在此，區區旁門左道，還不灰飛煙滅！',
          },
          {
            speakerId: 'gaolian',
            speakerName: '高廉',
            title: '妖道知府',
            text: '什麼？！我苦修十載的黑風妖法竟一瞬間被破……啊——！',
          },
          {
            speakerId: 'chaijin',
            speakerName: '柴進',
            title: '小旋風',
            sceneBg: 'camp',
            text: '（自枯井獲救，熱淚盈眶）多謝宋公明哥哥、李逵兄弟捨命相救！昔日大周丹書鐵券竟敵不過高俅一句讒言，今日起，柴進願攜家財盡歸梁山，與諸位同生死！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '高廉伏誅的消息傳回東京，殿帥府太尉高俅暴跳如雷，即刻奏請徽宗派遣開國名將後裔「雙鞭」呼延灼，統率三千鐵甲連環馬直撲梁山！',
          },
          {
            speakerId: 'huyanzhuo',
            speakerName: '呼延灼',
            title: '雙鞭',
            sceneBg: 'camp',
            text: '全軍聽令！三十騎為一排，鐵環相扣、披掛重甲！箭矢難穿、長矛難阻——給我踏平水泊梁山！',
          },
          {
            speakerId: 'qinming',
            speakerName: '秦明',
            title: '霹靂火',
            text: '好硬的鐵疙瘩！俺的狼牙棒砸上去竟像敲銅鐘！林沖兄弟、楊志、史進，退回水岸！',
          },
        ],
      },
      {
        id: 'ch4_s3',
        title: '第三幕・鉤鐮槍破連環馬・招降雙鞭呼延灼',
        subtitle: '金槍手徐寧建奇功，水泊再添五虎將',
        sceneBg: 'camp',
        lines: [
          {
            speakerId: 'xuning',
            speakerName: '徐寧',
            title: '金槍手',
            text: '（身披雁翎圈金甲，手執鉤鐮槍）吳軍師既然費盡心思請我上山，徐寧便傾囊相授！連環馬最懼鉤鐮槍專勾馬腳——倒一馬，則三十馬俱翻！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '蘆葦深處伏兵四起，數百鉤鐮槍手一聲喊殺，寒光貼地橫掃，呼延灼引以為傲的鐵甲連環馬如多米諾般接連傾覆！戰場之上，秦明、林沖、花榮合圍而上，終將呼延灼生擒上山。',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（親手解開綁繩，納頭便拜）呼延將軍乃開國名將之後，宋江冒犯虎威，罪該萬死！若將軍不棄，願留水泊共扶大義；若欲回朝，宋江即刻備馬相送！',
          },
          {
            speakerId: 'huyanzhuo',
            speakerName: '呼延灼',
            title: '雙鞭',
            text: '（震動良久，單膝跪地）高俅視我如棄履，宋公明卻以國士相待！呼延灼雖不才，願以雙鋼鞭追隨哥哥，赴湯蹈火在所不辭！',
          },
          {
            speakerId: 'yangzhi',
            speakerName: '楊志',
            title: '青面獸',
            text: '青州三山與少華山史進兄弟亦已會師梁山！哥哥，如今我軍五虎初成、將星雲集，不知這羅真人所贈「逢幽而止，遇汴而還」八字，哥哥作何解？',
          },
        ],
        choice: {
          prompt: '回味羅真人八字箴言與呼延灼歸降，宋江對群雄說道：',
          options: [
            {
              label: '「遇汴而還」意在勸戒莫犯京師，唯有清正招安可保長久',
              sublabel: '藍線・忠義招安傾向 +10，呼延灼、徐寧深表認同',
              alignmentDelta: 10,
              followUp: [
                {
                  speakerId: 'huyanzhuo',
                  speakerName: '呼延灼',
                  title: '雙鞭',
                  text: '哥哥深明大義！我等將門之後最盼建功立業於邊塞，將來若蒙招安，必能為蒼生立不世之功！',
                },
                {
                  speakerId: 'wusong',
                  speakerName: '武松',
                  title: '行者',
                  text: '（冷哼一聲，按刀不語）只怕我們把心掏給朝廷，朝廷卻把刀遞給奸臣。',
                },
              ],
            },
            {
              label: '天命在人不在卦！若朝廷無道，汴京城我也去得！',
              sublabel: '紅線・聚義造反傾向 +10，秦明、林沖、史進士氣大振',
              alignmentDelta: -10,
              followUp: [
                {
                  speakerId: 'qinming',
                  speakerName: '秦明',
                  title: '霹靂火',
                  text: '痛快！管他什麼天命卦象，誰敢欺壓俺們弟兄，狼牙棒砸過去便是！',
                },
                {
                  speakerId: 'shijin',
                  speakerName: '史進',
                  title: '九紋龍',
                  text: '少華山上下唯哥哥馬首是瞻！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_5_zengtoushi' },
  },

  // =========================================================================
  // 第五回：血戰曾頭市・晁蓋遺命
  // =========================================================================
  {
    id: 'ch_5_zengtoushi',
    chapterNumber: 5,
    act: 'common',
    title: '第五回・血戰曾頭市・晁蓋遺命',
    subtitle: '托塔天王殞落曾頭市，玉麒麟大刀齊歸義',
    summary:
      '曾頭市教頭史文恭奪馬辱山，托塔天王晁蓋親征卻不幸中刻名毒箭身亡，留下「誰擒史文恭便做梁山泊主」的遺命。梁山為雪深仇，智賺天下第一武勇玉麒麟盧俊義、收服浪子燕青與大刀關勝，神醫安道全救主，最終盧俊義於曾頭市生擒史文恭，梁山迎來真正的王者交替！',
    linkedStageId: 'stage_5_zengtou',
    unlockHeroes: ['lujunyi', 'yanqing', 'guansheng', 'andaoquan'],
    // w_qilin_spear, w_green_dragon and acc_yushizi already join with lujunyi / guansheng's default gear
    goldReward: 900,
    scenes: [
      {
        id: 'ch5_s1',
        title: '第一幕・毒箭殞星・天王遺命',
        subtitle: '曾頭市夜襲中伏，晁蓋臨終託付八百里水泊',
        sceneBg: 'night_road',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '段景住原本獻與梁山的絕世寶馬「照夜玉獅子」遭曾頭市惡霸強奪，更編出童謠辱罵梁山。晁蓋為重振寨主威望，力排宋江勸阻，親自點兵五千夜襲曾頭市！',
          },
          {
            speakerId: 'shiwengong',
            speakerName: '史文恭',
            title: '曾頭市總教師',
            text: '（冷笑拉開藥箭長弓）晁蓋老兒果然中計！看我這支刻名毒箭，教你命喪法華寺外！',
          },
          {
            speakerId: 'chaogai',
            speakerName: '晁蓋',
            title: '托塔天王',
            sceneBg: 'camp',
            text: '（面頰中箭，強撐最後一口氣緊握宋江雙手）公明賢弟……莫要哭泣。我自知大限已至，唯有一樁遺命——不論何人，若能捉得射死我的史文恭，便做這梁山泊之主！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（悲慟欲絕，淚落如雨）晁蓋哥哥！千錯萬錯皆是宋江不該放哥哥獨去！全軍披麻帶孝，此仇不報，宋江誓不為人！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '（雙目含淚，橫矛立誓）當年我火併王倫推晁天王上山，如今竟眼睜睜見天王蒙難！史文恭小賊，林沖定取你項上人頭祭奠天王在天之靈！',
          },
        ],
      },
      {
        id: 'ch5_s2',
        title: '第二幕・智賺玉麒麟・大刀關勝歸心',
        subtitle: '石秀跳樓劫法場，梁山五虎盡數歸位',
        sceneBg: 'manor',
        lines: [
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '史文恭武藝深不可測，二十合便殺退秦明。欲雪天王大恨、壓服天下群雄，需請出北京大名府棍棒天下無雙的「玉麒麟」盧俊義！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '歷經吳用題藏頭反詩、惡管家李固陷害，盧俊義慘遭下獄問斬。千鈞一髮之際，拚命三郎石秀孤身跳樓劫法場，忠僕浪子燕青忍飢相救，梁山大軍連夜攻破大名府，救出盧俊義；而奉蔡京之命前來圍魏救趙的「大刀」關勝，也在陣前為宋江仁義感化，率眾歸降！',
          },
          {
            speakerId: 'guansheng',
            speakerName: '關勝',
            title: '大刀',
            sceneBg: 'camp',
            text: '（橫刀抱拳，長髯飄動）蔡京逼我屠殺義士，宋公明卻對我以禮相待。關某承先祖漢壽亭侯遺訓，今日起願執青龍偃月刀，為梁山討賊雪恨！',
          },
          {
            speakerId: 'yanqing',
            speakerName: '燕青',
            title: '浪子',
            text: '小乙見過宋頭領！我家盧員外遭奸人所害，蒙梁山救命之恩，從此主僕二人願肝腦塗地以報！',
          },
          {
            speakerId: 'andaoquan',
            speakerName: '安道全',
            title: '神醫',
            text: '宋哥哥背瘡已由老夫敷藥拔毒無礙，只是日後行軍切忌憂思過度。此番再打曾頭市，老夫隨軍照料傷兵便是！',
          },
        ],
      },
      {
        id: 'ch5_s3',
        title: '第三幕・曾頭市復仇・生擒史文恭',
        subtitle: '玉麒麟神槍定乾坤，聚義堂讓位之爭',
        sceneBg: 'fire',
        lines: [
          {
            speakerId: 'shiwengong',
            speakerName: '史文恭',
            title: '曾頭市總教師',
            text: '（策照夜玉獅子衝出重圍）梁山草寇又來送死？嗯——前面攔路那員白袍金槍大將，報上名來！',
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '玉麒麟',
            text: '大名府盧俊義在此！史文恭，你以毒箭暗算晁蓋天王，今日留你不得——看槍！',
          },
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '金槍如龍，寒光閃處只一合便將史文恭挑落馬下！盧俊義與燕青合力將史文恭五花大綁押回梁山忠義堂，剖心瀝血，祭奠托塔天王晁蓋英靈！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            sceneBg: 'camp',
            text: '（拭去淚水，牽起盧俊義之手）晁天王臨終有遺命：誰擒史文恭，便做梁山泊之主！盧員外器宇軒昂、武藝天下第一，請坐第一把交椅！',
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '玉麒麟',
            text: '（慌忙跪倒在地）萬萬不可！盧某新來寸功未立，全賴哥哥與諸位兄弟捨命相救大名府，豈敢僭越？若哥哥再推辭，盧俊義寧死不從！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '哥哥你只管做你的頭把交椅，別再推三阻四！除了宋哥哥，俺鐵牛誰也不服！',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '哥哥既念兄弟情義，不妨依武松與眾頭領心願——由哥哥統領全山，盧員外輔佐左右！',
          },
        ],
        choice: {
          prompt: '接掌梁山第一把交椅後，宋江決定將「聚義廳」改為何名？',
          options: [
            {
              label: '更名「忠義堂」——忠於朝廷、義結天下（忠義藍線）',
              sublabel: '藍線・忠義招安傾向 +12，獲得寶物【替天行道杏黃旗】',
              alignmentDelta: 12,
              rewardEquipmentId: 'acc_tiangang_flag',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '即日起，改聚義廳為「忠義堂」！外豎替天行道杏黃大旗，望他日上報天子、下安黎庶，不負晁哥哥一番開創之功！',
                },
                {
                  speakerId: 'lujunyi',
                  speakerName: '盧俊義',
                  title: '玉麒麟',
                  text: '「忠義」二字重逾千鈞！盧俊義與燕青願誓死追隨哥哥，共保忠義大旗不倒！',
                },
              ],
            },
            {
              label: '仍稱「聚義堂」——義字當頭，只忠於兄弟與黎民！（聚義紅線）',
              sublabel: '紅線・聚義造反傾向 +12，獲得寶物【替天行道杏黃旗】',
              alignmentDelta: -12,
              rewardEquipmentId: 'acc_tiangang_flag',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '天王生前立下「聚義廳」之名，豈可輕改？朝廷無道，何來愚忠！咱們便以「聚義」二字號令天下，替百姓討回公道！',
                },
                {
                  speakerId: 'linchong',
                  speakerName: '林沖',
                  title: '豹子頭',
                  text: '（撫矛頷首）好一個「只忠於兄弟與黎民」！宋哥哥今日之言，真乃大英雄氣魄！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: { type: 'chapter', chapterId: 'ch_6_juyi' },
  },

  // =========================================================================
  // 第六回：忠義堂大聚義・重陽菊花會（關鍵紅藍路線總分歧點！）
  // =========================================================================
  {
    id: 'ch_6_juyi',
    chapterNumber: 6,
    act: 'common',
    title: '第六回・忠義堂大聚義・菊花會定乾坤',
    subtitle: '百八星宿排定座次，重陽夜決裂招安路',
    summary:
      '東平府雙槍將董平、東昌府沒羽箭張清歸降，石碣天降天文，一百單八將大聚義排定座次！隨後兩敗童貫、三敗高俅，浪裡白條張順水底活捉高俅上山！重陽菊花會上，宋江一闋〈滿江紅〉引爆武松、李逵、魯智深與林沖的激烈碰撞——【藍線・忠義招安】與【紅線・聚義造反】在此正式分道揚鑣！',
    linkedStageId: 'stage_6_shuipo',
    unlockHeroes: ['dongping', 'zhangqing'],
    goldReward: 1000,
    scenes: [
      {
        id: 'ch6_s1',
        title: '第一幕・石碣受天文・百八星宿大聚義',
        subtitle: '兩敗童貫三敗高俅，水泊威名震動東京',
        sceneBg: 'lake',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '連克東平、東昌二府，收服「雙槍將」董平與「沒羽箭」張清後，忠義堂羅天大醮感降天火，掘出龍章鳳篆石碣，銘刻三十六天罡、七十二地煞座次——一百單八條好漢大聚義，威震華夏！',
          },
          {
            speakerId: 'dongping',
            speakerName: '董平',
            title: '雙槍將',
            text: '百八好漢同飲誓血酒，從此八百里水泊鐵板一塊，便是十萬官軍來犯又何懼之有！',
          },
          {
            speakerId: 'zhangqing',
            speakerName: '張清',
            title: '沒羽箭',
            text: '樞密使童貫兩次領十萬御林禁軍南下，皆被吳軍師埋伏打得大敗虧輸，如今殿帥高俅竟親率十節度水陸大軍殺來！',
          },
          {
            speakerId: 'gaoqiu',
            speakerName: '高俅',
            title: '殿帥太尉',
            sceneBg: 'fire',
            text: '（立於海鰍戰船船頭，咬牙切齒）本太尉親統海鰍大船數百艘、十路節度使精兵，今日定要踏平水泊，將林沖、宋江碎屍萬段！',
          },
        ],
      },
      {
        id: 'ch6_s2',
        title: '第二幕・重陽菊花會・滿江紅激辯',
        subtitle: '忠義招安與聚義造反的終極對決',
        sceneBg: 'banquet',
        lines: [
          {
            speakerId: 'narrator',
            speakerName: '旁白',
            text: '九月重陽，忠義堂菊花盛放，百八頭領大宴慶功。高俅正被囚於後寨，宿太尉亦託密使傳來朝廷有意招安之風聲。酒過三巡，宋江望著秋月霜天，乘醉賦詞〈滿江紅〉，末句寫道：「望天王降詔，早招安，心方足！」',
          },
          {
            speakerId: 'wusong',
            speakerName: '武松',
            title: '行者',
            text: '（聞詞變色，霍然起身按住雪花戒刀！）哥哥！今日也要招安，明日也要招安去，冷了弟兄們的心！',
          },
          {
            speakerId: 'likui',
            speakerName: '李逵',
            title: '黑旋風',
            text: '（一腳踢翻眼前酒桌，雙眼圓睜大叫！）招安，招安，招甚鳥安！高俅老賊就綁在山後，不殺他反而去磕頭求饒，俺鐵牛第一個不答應！',
          },
          {
            speakerId: 'luzhishen',
            speakerName: '魯智深',
            title: '花和尚',
            text: '（放下酒碗，沉聲一嘆）只今滿朝文武，俱是奸邪，蒙蔽聖聰，就比俺的直裰染做皂了，洗殺怎得乾淨？招安不濟事，便拜辭了，明日一個個各去尋趁罷！',
          },
          {
            speakerId: 'linchong',
            speakerName: '林沖',
            title: '豹子頭',
            text: '（雙手緊攥成拳，聲音低沉如雷）哥哥……高俅害死我娘子，逼殺我岳父，十載血仇刻骨銘心。今日高賊已成階下囚——若放虎歸山換一紙招安，他必反咬全山兄弟啊！',
          },
          {
            speakerId: 'wuyong',
            speakerName: '吳用',
            title: '智多星',
            text: '（起身緩頰，神色凝重）眾位兄弟息怒。若受招安，固然險阻重重，卻可借助宿太尉與李師師打通御前，為百八好漢換個青史留名、封妻蔭子的正果；若就此斬殺高俅，便是與大宋江山徹底決裂，從此血戰中原直至汴京！',
          },
          {
            speakerId: 'lujunyi',
            speakerName: '盧俊義',
            title: '玉麒麟',
            text: '哥哥乃全山之主，此刻百八兄弟的身家性命、大宋天下的百年氣運，皆繫於哥哥一念之間！',
          },
          {
            speakerId: 'songjiang',
            speakerName: '宋江',
            title: '及時雨',
            text: '（望著堂中熱淚滿眶的林沖、怒髮衝冠的武松與李逵，又望向深思的吳用、盧俊義與花榮，緩緩舉杯……）',
          },
        ],
        choice: {
          prompt: '【命運總分歧】重陽菊花會上，宋江將帶領梁山百八好漢走向哪一條道路？',
          options: [
            {
              label: '【藍線・忠義招安篇】釋放高俅、遣燕青入東京求清正招安！',
              sublabel: '進入《忠義招安篇》：北伐大遼破混天陣 → 南征方臘 → 蓼兒洼雙結局（忠義值 +15）',
              alignmentDelta: 15,
              forceRoute: 'blue',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '眾兄弟聽我一言！我宋江豈不知高俅可恨、朝堂險惡？然這八百里水泊終非百八好漢長久安身之所！我們當遣浪子燕青潛入東京見李師師、聯絡忠良宿太尉，越過奸臣直達天聽！',
                },
                {
                  speakerId: 'yanqing',
                  speakerName: '燕青',
                  title: '浪子',
                  text: '小乙明白哥哥苦心！我這便喬裝入汴京面見李師師姑娘，求官家親降清正御詔，絕不叫奸賊白白戲弄我梁山兄弟！',
                },
                {
                  speakerId: 'wusong',
                  speakerName: '武松',
                  title: '行者',
                  text: '（默然良久，重重飲盡碗中冷酒）……罷了，誰叫你是我武松認定的哥哥。招安這條死路，兄弟陪你走到黑便是。',
                },
                {
                  speakerId: 'narrator',
                  speakerName: '旁白',
                  text: '菊花會一槌定音！宋江懷抱忠義之志，踏上北伐大遼、南征方臘的壯闊而悲愴的【藍線・忠義招安篇】！',
                },
              ],
            },
            {
              label: '【紅線・聚義造反篇】撕毀招安幻想、公審高俅，直搗東京汴梁！',
              sublabel: '進入《聚義造反篇》：覆滅十節度刃高俅 → 破童貫陳橋防線 → 金鑾殿改天換日（反心值 +15）',
              alignmentDelta: -15,
              forceRoute: 'red',
              followUp: [
                {
                  speakerId: 'songjiang',
                  speakerName: '宋江',
                  title: '及時雨',
                  text: '（將手中酒杯狠狠摔碎在地！）武松兄弟、魯大師、林教頭說得對！滿朝六賊當道，招安不過是自投羅網！今日起，梁山不再奢望什麼狗屁招安——咱們先斬高俅祭旗，揮師西進，替天下黎民掀翻這座朽爛汴京！',
                },
                {
                  speakerId: 'linchong',
                  speakerName: '林沖',
                  title: '豹子頭',
                  text: '（單膝跪地，熱淚縱橫）哥哥！！林沖等這一句，整整等了十年！',
                },
                {
                  speakerId: 'likui',
                  speakerName: '李逵',
                  title: '黑旋風',
                  text: '哈哈哈哈！這才是我鐵牛的宋江哥哥！弟兄們磨快板斧，咱們殺去東京，叫蔡京高俅狗頭落地！',
                },
                {
                  speakerId: 'wuyong',
                  speakerName: '吳用',
                  title: '智多星',
                  text: '（羽扇一合，眸光炯炯）既決破釜沉舟，便當以雷霆之勢全殲十節度，趁東京空虛直取陳橋！',
                },
                {
                  speakerId: 'narrator',
                  speakerName: '旁白',
                  text: '杏黃大旗迎風獵獵！百八星宿齊聲吶喊，一場改寫大宋天命的熱血霸途【紅線・聚義造反篇】正式啟程！',
                },
              ],
            },
          ],
        },
      },
    ],
    next: {
      type: 'route_split',
      blueChapterId: 'ch_7b_liao',
      redChapterId: 'ch_7r_gaoqiu',
    },
  },
];
