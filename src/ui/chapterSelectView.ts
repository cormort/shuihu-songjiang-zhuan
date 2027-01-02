import { CampaignState, EndingDef, StoryChapter } from '../types/game';
import { COMMON_CHAPTERS } from '../data/story/commonChapters';
import { BLUE_CHAPTERS, BLUE_ENDINGS } from '../data/story/blueChapters';
import { RED_CHAPTERS, RED_ENDINGS } from '../data/story/redChapters';
import { HERO_MAP } from '../data/heroes';
import { getAlignmentLabel } from '../engine/campaign';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { soundEngine } from '../audio/soundEngine';

export function renderChapterSelectView(
  container: HTMLElement,
  campaign: CampaignState,
  callbacks: {
    onPlayChapterStory: (chapterId: string) => void;
    onPlayChapterBattle: (stageId: string, chapterId: string) => void;
    onPlayEnding: (endingId: string) => void;
    onOpenCodex: () => void;
    onBack: () => void;
  },
) {
  soundEngine.startBgm('camp');
  const align = getAlignmentLabel(campaign.alignment);

  const renderChapterCard = (ch: StoryChapter) => {
    const done = campaign.completedChapters.includes(ch.id);
    const isCurrent = campaign.currentChapterId === ch.id;
    const joins = (ch.unlockHeroes ?? []).map((id) => HERO_MAP[id]).filter(Boolean);
    const actClass =
      ch.act === 'blue' ? 'blue' : ch.act === 'red' ? 'red' : 'common';

    return `
      <div class="koei-panel chapter-card ${actClass} ${isCurrent ? 'current' : ''}">
        <div class="chapter-card-head">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="chapter-badge ${actClass}">
                ${ch.act === 'prologue' ? '序章' : ch.act === 'blue' ? `藍線 第${ch.chapterNumber}回` : ch.act === 'red' ? `紅線 第${ch.chapterNumber}回` : `第${ch.chapterNumber}回`}
              </span>
              ${done ? '<span class="chapter-done-pill">✓ 已閱覽</span>' : ''}
              ${isCurrent ? '<span class="chapter-cur-pill">目前進度</span>' : ''}
              ${
                ch.linkedStageId
                  ? '<span class="chapter-stage-pill">含 HD-2D 戰棋關卡</span>'
                  : '<span class="chapter-story-pill">完整演義劇本</span>'
              }
            </div>
            <h3 class="chapter-title">${ch.title}</h3>
            <div class="chapter-sub">${ch.subtitle}</div>
          </div>
        </div>

        <p class="chapter-summary">${ch.summary}</p>

        ${
          joins.length > 0
            ? `
          <div class="chapter-joins">
            <span style="font-size:11.5px;color:#b8a68a">本回入夥好漢：</span>
            ${joins
              .map(
                (h) => `
              <span class="chapter-hero-tag" data-tip="${h.starTitle}・${h.nickname} ${h.name}">
                <img class="pixel-img" loading="lazy" src="${getHeroPortraitDataUrl(h.id)}" alt="${h.name}" />
                ${h.name}
              </span>`,
              )
              .join('')}
          </div>`
            : ''
        }

        <div class="chapter-actions">
          <button class="btn btn-gold btn-small" data-play-story="${ch.id}" data-tip="從第一幕開始觀看這一回的劇情">
            體驗完整劇情（${ch.scenes.length} 幕）
          </button>
          ${
            ch.linkedStageId
              ? `<button class="btn btn-primary btn-small" data-play-battle="${ch.linkedStageId}" data-chapter-id="${ch.id}" data-tip="前往營帳整備，挑戰這一回的戰役">進入戰棋軍營</button>`
              : ''
          }
        </div>
      </div>
    `;
  };

  const renderEndingCard = (end: EndingDef) => `
    <div class="koei-panel ending-preview-card ${end.route}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="chapter-badge ${end.route}">${end.seal}</span>
        ${end.isTrueEnding ? '<span class="chapter-cur-pill">★ 真結局</span>' : ''}
      </div>
      <div style="font-size:17px;font-weight:900;color:#f5d888;margin-top:6px">${end.title}</div>
      <div style="font-size:12.5px;color:#d6c7ad;margin-top:3px">${end.subtitle}</div>
      <div style="font-size:11.5px;color:#a8967c;margin-top:6px">達成條件：${end.conditionText}</div>
      <div style="margin-top:10px">
        <button class="btn btn-small ${end.route === 'blue' ? 'btn-gold' : 'btn-primary'}" data-play-ending="${end.id}" data-tip="不需達成條件，直接觀看這個結局">
          直接鑑賞此結局
        </button>
      </div>
    </div>
  `;

  container.innerHTML = `
    <div class="chapter-screen">
      <div class="koei-panel codex-topbar">
        <div>
          <div style="font-size:22px;font-weight:900;color:#f5d888;letter-spacing:0.12em">水滸志・全十回雙線劇本總覽</div>
          <div style="font-size:12.5px;color:#b8a68a">完整收錄【序章＋共通六回】→【重陽菊花會總分歧】→【藍線平遼征方臘／紅線覆高俅搗東京】→【四大終局】</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <div class="alignment-widget">
            <div class="alignment-labels">
              <span style="color:#f0766c">紅線造反</span>
              <span style="color:#ffd87a">${align.title} (${campaign.alignment})</span>
              <span style="color:#78b4ff">藍線招安</span>
            </div>
            <div class="alignment-track">
              <div class="alignment-marker" style="left:${Math.max(2, Math.min(98, campaign.alignment))}%"></div>
            </div>
          </div>
          <button id="btn-ch-codex" data-tip="查看各路人物的列傳、能力與寶物" class="btn btn-gold btn-small">水滸人物圖鑑</button>
          <button id="btn-ch-back" data-tip="回到主標題畫面" class="btn btn-small">返回標題</button>
        </div>
      </div>

      <div class="chapter-scroll-area">
        <div class="chapter-section-banner common">
          <strong>第一幕・共通篇（序章 ～ 第六回）</strong>
          <span>鄆城私放晁天王 → 清風山 → 江州劫法場 → 三打祝家莊 → 高唐州破連環馬 → 血戰曾頭市 → 忠義堂大聚義・重陽菊花會</span>
        </div>
        <div class="chapter-grid">
          ${COMMON_CHAPTERS.map(renderChapterCard).join('')}
        </div>

        <div class="chapter-fork-divider">
          <span>⚔ 第六回・重陽菊花會 紅藍忠義分歧點 ⚔</span>
        </div>

        <div class="chapter-branches-split">
          <div>
            <div class="chapter-section-banner blue">
              <strong>第二幕・藍線《忠義招安篇》（第七 ～ 九回）</strong>
              <span>奉詔北伐大遼破混天陣 → 南征方臘湧金門血戰 → 幫源洞平叛・雙結局</span>
            </div>
            <div class="chapter-column">
              ${BLUE_CHAPTERS.map(renderChapterCard).join('')}
              ${BLUE_ENDINGS.map(renderEndingCard).join('')}
            </div>
          </div>

          <div>
            <div class="chapter-section-banner red">
              <strong>第二幕・紅線《聚義造反篇》（第七 ～ 九回）</strong>
              <span>覆滅十節度血刃高俅 → 陳橋驛生擒童貫 → 直搗東京金鑾殿・雙結局</span>
            </div>
            <div class="chapter-column">
              ${RED_CHAPTERS.map(renderChapterCard).join('')}
              ${RED_ENDINGS.map(renderEndingCard).join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-ch-back')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onBack();
  });

  container.querySelector('#btn-ch-codex')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onOpenCodex();
  });

  container.querySelectorAll('[data-play-story]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.play('select');
      callbacks.onPlayChapterStory((btn as HTMLElement).dataset.playStory!);
    });
  });

  container.querySelectorAll('[data-play-battle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.play('select');
      const el = btn as HTMLElement;
      callbacks.onPlayChapterBattle(el.dataset.playBattle!, el.dataset.chapterId!);
    });
  });

  container.querySelectorAll('[data-play-ending]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.play('select');
      callbacks.onPlayEnding((btn as HTMLElement).dataset.playEnding!);
    });
  });
}
