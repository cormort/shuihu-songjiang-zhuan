import './styles/main.css';
import { CampaignState, EndingDef, StoryChapter } from './types/game';
import { STAGES } from './data/stages';
import {
  ENDING_MAP,
  STORY_CHAPTER_MAP,
  getHeroRosterUpToChapter,
  resolveEndingForCampaign,
} from './data/story';
import { HERO_MAP } from './data/heroes';
import { EQUIPMENT_MAP } from './data/items';
import {
  addEquipmentToBag,
  createInitialCampaign,
  getAlignmentLabel,
  unlockHeroes,
} from './engine/campaign';
import { loadCampaign, saveCampaign } from './engine/storage';
import { renderTitleScreen } from './ui/titleScreen';
import { renderStoryView } from './ui/storyView';
import { renderCampView } from './ui/campView';
import { mountBattleScene } from './ui/battleController';
import { renderCodexView } from './ui/codexView';
import { renderChapterSelectView } from './ui/chapterSelectView';
import { getHeroPortraitDataUrl } from './graphics/pixelArt';
import { soundEngine } from './audio/soundEngine';

const appEl = document.querySelector<HTMLDivElement>('#app')!;

let campaign: CampaignState = createInitialCampaign();

function showTitle() {
  soundEngine.startBgm('none');
  renderTitleScreen(appEl, {
    onNewGame: () => {
      campaign = createInitialCampaign();
      saveCampaign(campaign);
      playChapterStory('ch_0_prologue', true);
    },
    onContinue: () => {
      const loaded = loadCampaign();
      if (loaded) {
        campaign = loaded;
        const ch = STORY_CHAPTER_MAP[campaign.currentChapterId];
        if (ch) {
          playChapterStory(ch.id, true, campaign.sceneProgress[ch.id]);
        } else {
          showChapterSelect();
        }
      }
    },
    onOpenChapters: () => {
      const loaded = loadCampaign();
      if (loaded) campaign = loaded;
      showChapterSelect();
    },
    onOpenCodex: () => {
      showCodex(() => showTitle());
    },
  });
}

function showCodex(onBack: () => void) {
  renderCodexView(appEl, {
    onBack,
    onOpenChapters: () => showChapterSelect(),
  });
}

function showChapterSelect() {
  renderChapterSelectView(appEl, campaign, {
    onPlayChapterStory: (chapterId) => {
      // Ensure roster includes heroes joined up to this chapter when jumping freely
      const upTo = getHeroRosterUpToChapter(chapterId);
      unlockHeroes(campaign, upTo);
      playChapterStory(chapterId, true);
    },
    onPlayChapterBattle: (stageId, chapterId) => {
      const stageIdx = STAGES.findIndex((s) => s.id === stageId);
      if (stageIdx < 0) return;
      const upTo = getHeroRosterUpToChapter(chapterId);
      unlockHeroes(campaign, upTo);
      campaign.currentChapterId = chapterId;
      openCamp(stageIdx, chapterId);
    },
    onPlayEnding: (endingId) => {
      const endDef = ENDING_MAP[endingId];
      if (!endDef) return;
      playEndingSequence(endDef);
    },
    onOpenCodex: () => showCodex(() => showChapterSelect()),
    onBack: () => showTitle(),
  });
}

/**
 * Plays all scenes of a StoryChapter in sequence (or routes into camp/battle if desired).
 */
function playChapterStory(chapterId: string, continuous: boolean, startScene = 0) {
  const ch = STORY_CHAPTER_MAP[chapterId];
  if (!ch) {
    showChapterSelect();
    return;
  }

  campaign.currentChapterId = ch.id;
  if (ch.act === 'blue') campaign.route = 'blue';
  if (ch.act === 'red') campaign.route = 'red';
  const saveProgress = (nextScene: number) => {
    campaign.sceneProgress[ch.id] = nextScene;
    saveCampaign(campaign);
  };
  saveProgress(startScene);

  const playSceneAt = (idx: number) => {
    const scene = ch.scenes[idx];
    if (!scene) {
      finishChapter(ch, continuous);
      return;
    }

    const actPrefix =
      ch.act === 'prologue'
        ? '序章'
        : ch.act === 'blue'
          ? `藍線・第 ${ch.chapterNumber} 回`
          : ch.act === 'red'
            ? `紅線・第 ${ch.chapterNumber} 回`
            : `第 ${ch.chapterNumber} 回`;

    renderStoryView(
      appEl,
      campaign,
      scene,
      () => {
        // Some battles are fought between two scenes; not saved yet, so leaving mid-battle returns to this scene
        const battle = STAGES.findIndex((s) => s.id === ch.linkedStageId && s.resumeScene === idx + 1);
        if (continuous && battle >= 0) {
          openCamp(battle, ch.id);
          return;
        }
        saveProgress(idx + 1);
        playSceneAt(idx + 1);
      },
      {
        actLabel: `${actPrefix}（${idx + 1} / ${ch.scenes.length} 幕）`,
        onExitToMenu: () => showChapterSelect(),
        // Save together with the choice's rewards, so quitting during the follow-up can't repeat them.
        onChoiceMade: () => saveProgress(idx + 1),
      },
    );
  };

  playSceneAt(startScene);
}

function finishChapter(ch: StoryChapter, continuous: boolean) {
  const newlyJoined = ch.unlockHeroes?.length ? unlockHeroes(campaign, ch.unlockHeroes) : [];
  if (ch.goldReward && !campaign.completedChapters.includes(ch.id)) {
    campaign.gold += ch.goldReward;
  }
  const gainedItems: string[] = [];
  if (ch.rewardEquipmentIds && !campaign.completedChapters.includes(ch.id)) {
    for (const eqId of ch.rewardEquipmentIds) {
      if (addEquipmentToBag(campaign, eqId) && EQUIPMENT_MAP[eqId]) {
        gainedItems.push(EQUIPMENT_MAP[eqId].name);
      }
    }
  }
  if (!campaign.completedChapters.includes(ch.id)) {
    campaign.completedChapters.push(ch.id);
  }
  campaign.sceneProgress[ch.id] = ch.scenes.length;
  saveCampaign(campaign);

  // Determine next target
  const goNext = () => {
    if (!continuous) {
      showChapterSelect();
      return;
    }
    if (ch.next.type === 'chapter') {
      playChapterStory(ch.next.chapterId, true);
    } else if (ch.next.type === 'route_split') {
      const targetRoute =
        campaign.route === 'blue'
          ? 'blue'
          : campaign.route === 'red'
            ? 'red'
            : campaign.alignment >= 50
              ? 'blue'
              : 'red';
      campaign.route = targetRoute;
      saveCampaign(campaign);
      playChapterStory(
        targetRoute === 'blue' ? ch.next.blueChapterId : ch.next.redChapterId,
        true,
      );
    } else if (ch.next.type === 'ending') {
      const ending = resolveEndingForCampaign(campaign, ch.next.route);
      playEndingSequence(ending);
    }
  };

  // Show sleek Chapter Cleared Interlude Card with newly joined heroes & rewards
  showChapterInterlude(ch, newlyJoined, gainedItems, goNext);
}

function showChapterInterlude(
  ch: StoryChapter,
  newlyJoinedNames: string[],
  gainedItems: string[],
  onNext: () => void,
) {
  const align = getAlignmentLabel(campaign.alignment);
  const joinHeroes = (ch.unlockHeroes ?? []).map((id) => HERO_MAP[id]).filter(Boolean);
  const nextLabel =
    ch.next.type === 'ending'
      ? '揭曉最終結局 ▶'
      : ch.next.type === 'route_split'
        ? campaign.route === 'red'
          ? '踏上【紅線・聚義造反篇】▶'
          : '踏上【藍線・忠義招安篇】▶'
        : `進入下一回（${STORY_CHAPTER_MAP[ch.next.chapterId]?.title ?? '續篇'}）▶`;

  const linkedStageIdx = ch.linkedStageId
    ? STAGES.findIndex((s) => s.id === ch.linkedStageId)
    : -1;

  appEl.innerHTML = `
    <div class="title-screen">
      <div class="koei-panel title-card" style="max-width:780px">
        <div class="title-seal">${ch.act === 'blue' ? '藍線章節完成' : ch.act === 'red' ? '紅線章節完成' : '章節劇情完成'}</div>
        <h2 class="title-heading" style="font-size:32px">${ch.title}</h2>
        <div style="font-size:15px;color:#d6b984">${ch.subtitle}</div>

        <div class="alignment-widget" style="width:340px;margin:4px 0">
          <div class="alignment-labels">
            <span style="color:#f0766c">紅線・聚義造反</span>
            <span style="color:#ffd87a">${align.title} (${campaign.alignment})</span>
            <span style="color:#78b4ff">藍線・忠義招安</span>
          </div>
          <div class="alignment-track">
            <div class="alignment-marker" style="left:${Math.max(2, Math.min(98, campaign.alignment))}%"></div>
          </div>
        </div>

        ${
          joinHeroes.length > 0
            ? `
          <div style="width:100%;background:rgba(0,0,0,0.32);border:1px solid #5c4627;padding:12px">
            <div style="font-size:13px;color:#f0c869;font-weight:700;margin-bottom:8px">
              ${newlyJoinedNames.length > 0 ? '★ 新入夥梁山好漢 ★' : '本回登場入夥名將'}
            </div>
            <div class="title-heroes-strip" style="margin:0">
              ${joinHeroes
                .map(
                  (h) => `
                <div class="title-hero-chip">
                  <img class="pixel-img" src="${getHeroPortraitDataUrl(h.id)}" alt="${h.name}" />
                  <span>${h.nickname}・${h.name}</span>
                </div>`,
                )
                .join('')}
            </div>
          </div>`
            : ''
        }

        ${
          gainedItems.length > 0
            ? `<div style="font-size:13.5px;color:#ffd466">獲得水滸寶物：${gainedItems.join('、')}</div>`
            : ''
        }

        <div class="title-actions" style="flex-wrap:wrap;justify-content:center">
          <button id="btn-interlude-next" class="btn btn-primary">${nextLabel}</button>
          ${
            linkedStageIdx >= 0
              ? `<button id="btn-interlude-battle" class="btn btn-gold">挑戰本回 HD-2D 戰棋關卡</button>`
              : ''
          }
          <button id="btn-interlude-chapters" class="btn">全章節目錄</button>
          <button id="btn-interlude-codex" class="btn">查看人物圖鑑</button>
        </div>
      </div>
    </div>
  `;

  appEl.querySelector('#btn-interlude-next')?.addEventListener('click', () => {
    soundEngine.play('select');
    onNext();
  });
  appEl.querySelector('#btn-interlude-battle')?.addEventListener('click', () => {
    if (linkedStageIdx < 0) return;
    soundEngine.play('select');
    openCamp(linkedStageIdx, ch.id);
  });
  appEl.querySelector('#btn-interlude-chapters')?.addEventListener('click', () => {
    soundEngine.play('select');
    showChapterSelect();
  });
  appEl.querySelector('#btn-interlude-codex')?.addEventListener('click', () => {
    soundEngine.play('select');
    showCodex(() => showChapterInterlude(ch, newlyJoinedNames, gainedItems, onNext));
  });
}

function openCamp(stageIndex: number, chapterId?: string) {
  const stage = STAGES[stageIndex];
  if (!stage) {
    showChapterSelect();
    return;
  }
  campaign.stageIndex = stageIndex;
  // A stage may call on heroes its chapter only introduces along the way
  unlockHeroes(campaign, [...stage.requiredHeroes, ...(stage.earlyHeroes ?? [])]);
  const linkedChId =
    chapterId ?? ['ch_1_qingfeng', 'ch_2_jiangzhou', 'ch_3_zhujiazhuang', 'ch_4_gaotang', 'ch_5_zengtoushi', 'ch_6_juyi', 'ch_7b_liao', 'ch_7r_gaoqiu', 'ch_8b_hangzhou', 'ch_8r_chenqiao', 'ch_9b_fangla', 'ch_9r_bianjing'][stageIndex] ?? 'ch_1_qingfeng';

  renderCampView(appEl, campaign, stage, {
    onStartBattle: (deployedHeroIds) => {
      mountBattleScene(appEl, campaign, stage, deployedHeroIds, {
        onVictory: () => {
          if (stage.unlockHeroesAfter?.length) {
            unlockHeroes(campaign, stage.unlockHeroesAfter);
          }
          saveCampaign(campaign);
          renderStoryView(appEl, campaign, stage.postStory, () => {
            if (stage.resumeScene !== undefined) {
              playChapterStory(linkedChId, true, stage.resumeScene);
              return;
            }
            const ch = STORY_CHAPTER_MAP[linkedChId];
            if (ch) {
              finishChapter(ch, true);
            } else {
              showChapterSelect();
            }
          });
        },
        onDefeat: () => openCamp(stageIndex, linkedChId),
        onRetreatToCamp: () => openCamp(stageIndex, linkedChId),
      });
    },
    onSkipBattleToStory: () => {
      const { resumeScene } = stage;
      if (resumeScene !== undefined) {
        renderStoryView(appEl, campaign, stage.postStory, () => playChapterStory(linkedChId, true, resumeScene));
        return;
      }
      playChapterStory(linkedChId, true);
    },
    onOpenChapters: () => showChapterSelect(),
    onOpenCodex: () => showCodex(() => openCamp(stageIndex, linkedChId)),
    onBackToTitle: () => showTitle(),
  });
}

function playEndingSequence(ending: EndingDef) {
  const playEndScene = (idx: number) => {
    const sc = ending.scenes[idx];
    if (!sc) {
      showEndingScreen(ending);
      return;
    }
    renderStoryView(
      appEl,
      campaign,
      sc,
      () => playEndScene(idx + 1),
      {
        actLabel: ending.seal,
        bgm: 'ending',
        onExitToMenu: () => showChapterSelect(),
      },
    );
  };
  playEndScene(0);
}

function showEndingScreen(ending: EndingDef) {
  soundEngine.startBgm('ending');
  const align = getAlignmentLabel(campaign.alignment);
  const accentColor = ending.route === 'red' ? '#ff7d7d' : '#78b4ff';

  appEl.innerHTML = `
    <div class="ending-screen">
      <div class="koei-panel ending-card ${ending.route}">
        <div class="title-seal" style="border-color:${accentColor};color:${accentColor}">${ending.seal}</div>
        <h1 class="title-heading" style="font-size:38px">${ending.title}</h1>
        <div style="font-size:16px;color:#e6d5b8">${ending.subtitle}</div>

        <pre class="ending-poem">${ending.epiloguePoem}</pre>

        <div class="alignment-widget" style="width:360px">
          <div class="alignment-labels">
            <span style="color:#f0766c">紅線・聚義造反</span>
            <span style="color:#ffd87a">${align.title} (${campaign.alignment})</span>
            <span style="color:#78b4ff">藍線・忠義招安</span>
          </div>
          <div class="alignment-track">
            <div class="alignment-marker" style="left:${Math.max(2, Math.min(98, campaign.alignment))}%"></div>
          </div>
        </div>

        <div style="width:100%;text-align:left">
          <div style="font-size:14px;color:#f0c869;font-weight:700;margin-bottom:8px;letter-spacing:0.12em">
            —— 水滸群雄後日談 ——
          </div>
          <div class="ending-fates-grid">
            ${ending.heroFates
              .map((hf) => {
                const h = HERO_MAP[hf.heroId];
                if (!h) return '';
                return `
                  <div class="ending-fate-item">
                    <img class="pixel-img" src="${getHeroPortraitDataUrl(hf.heroId)}" alt="${h.name}" />
                    <div>
                      <div style="font-weight:700;color:#f5d888;font-size:13.5px">${h.nickname}・${h.name} <span style="font-size:11.5px;color:#b8a68a">(${h.starTitle})</span></div>
                      <div style="font-size:12.5px;color:#ded0b8;line-height:1.5;margin-top:2px">${hf.fate}</div>
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>

        <div class="title-actions" style="flex-wrap:wrap;justify-content:center;margin-top:6px">
          <button id="btn-ending-fork" class="btn btn-primary">重返重陽菊花會（體驗另一路線）</button>
          <button id="btn-ending-chapters" class="btn btn-gold">全章節劇本與四大結局</button>
          <button id="btn-ending-codex" class="btn">水滸人物圖鑑</button>
          <button id="btn-ending-title" class="btn">返回主標題</button>
        </div>
      </div>
    </div>
  `;

  appEl.querySelector('#btn-ending-fork')?.addEventListener('click', () => {
    soundEngine.play('select');
    playChapterStory('ch_6_juyi', true);
  });
  appEl.querySelector('#btn-ending-chapters')?.addEventListener('click', () => {
    soundEngine.play('select');
    showChapterSelect();
  });
  appEl.querySelector('#btn-ending-codex')?.addEventListener('click', () => {
    soundEngine.play('select');
    showCodex(() => showEndingScreen(ending));
  });
  appEl.querySelector('#btn-ending-title')?.addEventListener('click', () => {
    soundEngine.play('select');
    showTitle();
  });
}

showTitle();
