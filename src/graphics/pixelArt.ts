const PAINTED_PORTRAITS: Record<string, string> = {
  // 一、梁山核心好漢（27 位）
  songjiang: './assets/portraits/songjiang.jpg',
  lujunyi: './assets/portraits/lujunyi.jpg',
  wuyong: './assets/portraits/wuyong.jpg',
  gongsunsheng: './assets/portraits/gongsunsheng.jpg',
  guansheng: './assets/portraits/guansheng.jpg',
  linchong: './assets/portraits/linchong.jpg',
  qinming: './assets/portraits/qinming.jpg',
  huyanzhuo: './assets/portraits/huyanzhuo.jpg',
  huarong: './assets/portraits/huarong.jpg',
  chaijin: './assets/portraits/chaijin.jpg',
  luzhishen: './assets/portraits/luzhishen.jpg',
  wusong: './assets/portraits/wusong.jpg',
  dongping: './assets/portraits/dongping.jpg',
  zhangqing: './assets/portraits/zhangqing.jpg',
  yangzhi: './assets/portraits/yangzhi.jpg',
  xuning: './assets/portraits/xuning.jpg',
  daizong: './assets/portraits/daizong.jpg',
  likui: './assets/portraits/likui.jpg',
  shijin: './assets/portraits/shijin.jpg',
  zhangshun: './assets/portraits/zhangshun.jpg',
  ruanxiaoqi: './assets/portraits/ruanxiaoqi.jpg',
  shixiu: './assets/portraits/shixiu.jpg',
  yanqing: './assets/portraits/yanqing.jpg',
  sunli: './assets/portraits/sunli.jpg',
  yanshun: './assets/portraits/yanshun.jpg',
  andaoquan: './assets/portraits/andaoquan.jpg',
  husanniang: './assets/portraits/husanniang.jpg',
  // 二、盟友、朝廷清流與江湖高人（4 位）
  chaogai: './assets/portraits/chaogai.jpg',
  suyuanjing: './assets/portraits/suyuanjing.jpg',
  lishishi: './assets/portraits/lishishi.jpg',
  luozhenren: './assets/portraits/luozhenren.jpg',
  // 三、地方豪強與早期敵將（10 位 + 陣營名將）
  huangxin: './assets/portraits/huangxin.jpg',
  liugao: './assets/portraits/liugao.jpg',
  huangwenbing: './assets/portraits/huangwenbing.jpg',
  jiangzhou_dujian: './assets/portraits/jiangzhou_dujian.jpg',
  zhulong: './assets/portraits/zhulong.jpg',
  zhuhu: './assets/portraits/zhuhu.jpg',
  zhubiao: './assets/portraits/zhubiao.jpg',
  luantingyu: './assets/portraits/luantingyu.jpg',
  gaolian: './assets/portraits/gaolian.jpg',
  shiwengong: './assets/portraits/shiwengong.jpg',
  zengtu: './assets/portraits/zengtu.jpg',
  zengsheng: './assets/portraits/zengsheng.jpg',
  hancunbao: './assets/portraits/hancunbao.jpg',
  wangwende: './assets/portraits/wangwende.jpg',
  yeludezhong: './assets/portraits/yeludezhong.jpg',
  dalibo: './assets/portraits/dalibo.jpg',
  enemy_liaocav: './assets/portraits/enemy_liaocav.jpg',
  enemy_liaosoldier: './assets/portraits/enemy_liaosoldier.jpg',
  enemy_liaoarcher: './assets/portraits/enemy_liaosoldier.jpg',
  enemy_fangsoldier: './assets/portraits/enemy_fangsoldier.jpg',
  enemy_fangarcher: './assets/portraits/enemy_fangarcher.jpg',
  enemy_jinsoldier: './assets/portraits/enemy_jinsoldier.jpg',
  fangjie: './assets/portraits/fangjie.jpg',
  enemy_neishi: './assets/portraits/enemy_neishi.jpg',
  enemy_baiguan: './assets/portraits/enemy_baiguan.jpg',
  enemy_sishi: './assets/portraits/enemy_sishi.jpg',
  enemy_jincavalry: './assets/portraits/enemy_jincavalry.jpg',
  enemy_jinarcher: './assets/portraits/enemy_jinarcher.jpg',
  // 四、北宋朝廷奸黨與皇室（5 位）
  gaoqiu: './assets/portraits/gaoqiu.jpg',
  tongguan: './assets/portraits/tongguan.jpg',
  caijing: './assets/portraits/caijing.jpg',
  yangjian: './assets/portraits/yangjian.jpg',
  huizong: './assets/portraits/huizong.jpg',
  // 五、大遼統帥與江南聖公方臘陣營（5 位）
  wuyanguang: './assets/portraits/wuyanguang.jpg',
  fangla: './assets/portraits/fangla.jpg',
  shibao: './assets/portraits/shibao.jpg',
  dengyuanjue: './assets/portraits/dengyuanjue.jpg',
  pangwanchun: './assets/portraits/pangwanchun.jpg',
  // 六、通用官軍與莊勇兵種（4 種）
  enemy_soldier: './assets/portraits/enemy_soldier.jpg',
  enemy_archer: './assets/portraits/enemy_archer.jpg',
  enemy_cavalry: './assets/portraits/enemy_cavalry.jpg',
  enemy_chainhorse: './assets/portraits/enemy_cavalry.jpg',
};

/** Static SVG scroll emblem for narrator / fallback portraits (no canvas or webfont race). */
const NARRATOR_SCROLL_DATA_URL =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">` +
      `<defs><radialGradient id="g" cx="65%" cy="30%" r="78%"><stop offset="0%" stop-color="#4f3b24"/><stop offset="100%" stop-color="#17110c"/></radialGradient></defs>` +
      `<rect width="160" height="160" fill="url(#g)"/>` +
      `<rect x="44" y="34" width="72" height="92" rx="4" fill="#dec99b" stroke="#5c3c1e" stroke-width="3"/>` +
      `<rect x="36" y="28" width="88" height="10" rx="2" fill="#8c5a2b"/>` +
      `<rect x="36" y="122" width="88" height="10" rx="2" fill="#8c5a2b"/>` +
      `<text x="80" y="75" text-anchor="middle" font-family="Noto Serif TC, Songti TC, serif" font-weight="700" font-size="28" fill="#3b2817">水</text>` +
      `<text x="80" y="108" text-anchor="middle" font-family="Noto Serif TC, Songti TC, serif" font-weight="700" font-size="28" fill="#3b2817">滸</text>` +
    `</svg>`,
  );

/** Returns a hero's painted portrait URL, or the narrator scroll emblem as fallback. */
export function getHeroPortraitDataUrl(heroId: string): string {
  return PAINTED_PORTRAITS[heroId] ?? NARRATOR_SCROLL_DATA_URL;
}
