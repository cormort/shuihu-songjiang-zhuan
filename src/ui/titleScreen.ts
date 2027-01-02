import { HERO_LIST } from '../data/heroes';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { hasSavedCampaign } from '../engine/storage';
import { soundEngine } from '../audio/soundEngine';

const NAMED_HERO_COUNT = HERO_LIST.filter((h) => !h.id.startsWith('enemy_')).length;

export function renderTitleScreen(
  container: HTMLElement,
  callbacks: {
    onNewGame: () => void;
    onContinue: () => void;
    onOpenChapters: () => void;
    onOpenCodex: () => void;
  },
) {
  const canContinue = hasSavedCampaign();
  const featured = [
    { id: 'songjiang', label: '及時雨・宋江' },
    { id: 'linchong', label: '豹子頭・林沖' },
    { id: 'wuyong', label: '智多星・吳用' },
    { id: 'huarong', label: '小李廣・花榮' },
    { id: 'wusong', label: '行者・武松' },
    { id: 'likui', label: '黑旋風・李逵' },
  ];

  container.innerHTML = `
    <div class="title-screen">
      <div class="koei-panel title-card">
        <div class="title-seal">HD-2D 水滸傳史詩戰棋・全劇本完全收錄版</div>
        <h1 class="title-heading">水滸志・宋江傳</h1>
        <p class="title-subtitle">替天行道招安路，或反出大宋奪東京——百八好漢的全十回宿命由你決斷</p>

        <div class="title-heroes-strip">
          ${featured
            .map(
              (h) => `
            <div class="title-hero-chip">
              <img class="pixel-img" src="${getHeroPortraitDataUrl(h.id)}" alt="${h.label}" />
              <span>${h.label}</span>
            </div>`,
            )
            .join('')}
        </div>

        <div class="title-actions" style="flex-wrap:wrap;justify-content:center">
          <button id="btn-new-game" data-tip="從序章重新開始；已有存檔時會覆蓋原進度" class="btn btn-primary">新開征程（序章起）</button>
          <button id="btn-continue-game" data-tip="${canContinue ? '讀取存檔，從上次的進度繼續' : '還沒有存檔，請先新開征程'}" class="btn btn-gold" ${canContinue ? '' : 'disabled'}>
            ${canContinue ? '繼續征戰（讀檔）' : '尚無存檔'}
          </button>
          <button id="btn-chapters" data-tip="任選一回觀看劇情或直接挑戰戰役" class="btn btn-gold">全章節劇本（自由鑑賞）</button>
          <button id="btn-codex" data-tip="查看各路人物的列傳、能力與寶物" class="btn">水滸人物圖鑑（${NAMED_HERO_COUNT}位）</button>
        </div>

        <div class="title-features">
          <div class="title-feature-box">
            <strong>全十回雙線史詩・四大終局</strong>
            完整收錄序章至第九回！重陽菊花會決定踏入【藍線・平遼征方臘】或【紅線・覆高俅搗東京】，共含四大結局。
          </div>
          <div class="title-feature-box">
            <strong>${NAMED_HERO_COUNT}位水滸群雄完整建檔</strong>
            梁山二十七位核心星宿、朝廷六賊、大遼兀顏光與江南聖公方臘全數收錄列傳、星號、五維能力與神兵寶物。
          </div>
          <div class="title-feature-box">
            <strong>戰棋與演義雙軌體驗</strong>
            第一到九回皆可 HD-2D 戰棋實戰，亦可全程以互動演義模式一口氣體驗全部十回劇情與關鍵抉擇！
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-new-game')?.addEventListener('click', () => {
    if (canContinue && !window.confirm('已有存檔紀錄，開始新征程將會覆蓋目前進度，確定要重新開始嗎？')) {
      return;
    }
    soundEngine.play('select');
    callbacks.onNewGame();
  });

  container.querySelector('#btn-continue-game')?.addEventListener('click', () => {
    if (!canContinue) return;
    soundEngine.play('select');
    callbacks.onContinue();
  });

  container.querySelector('#btn-chapters')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onOpenChapters();
  });

  container.querySelector('#btn-codex')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onOpenCodex();
  });
}
