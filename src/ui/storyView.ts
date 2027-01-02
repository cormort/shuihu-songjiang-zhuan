import { CampaignState, StoryChoice, StoryLine, StoryScene } from '../types/game';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { addEquipmentToBag, getAlignmentLabel } from '../engine/campaign';
import { linesFor } from '../engine/echo';
import { soundEngine, type BgmName } from '../audio/soundEngine';

export interface StoryViewOptions {
  actLabel?: string;
  bgm?: BgmName;
  onExitToMenu?: () => void;
  onChoiceMade?: (choice: StoryChoice) => void;
}

export function renderStoryView(
  container: HTMLElement,
  campaign: CampaignState,
  scene: StoryScene,
  onComplete: () => void,
  options?: StoryViewOptions,
): () => void {
  soundEngine.startBgm(options?.bgm ?? 'ending');

  let activeLines: StoryLine[] = linesFor(campaign.storyFlags, scene.lines);
  let lineIndex = 0;
  let choiceShown = false;
  let choiceResolved = !scene.choice;
  let choiceLocked = false;
  let showLogModal = false;
  let disposed = false;
  const historyLog: StoryLine[] = [];

  const pushLog = (line?: StoryLine) => {
    if (!line) return;
    const prev = historyLog[historyLog.length - 1];
    if (prev && prev.speakerName === line.speakerName && prev.text === line.text) return;
    historyLog.push(line);
  };

  pushLog(activeLines[0]);

  const render = () => {
    if (disposed) return;
    const align = getAlignmentLabel(campaign.alignment);
    const curLine = activeLines[lineIndex] ?? activeLines[activeLines.length - 1];
    pushLog(curLine);

    container.innerHTML = `
      <div class="story-screen">
        <div class="koei-panel story-header">
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              ${
                options?.actLabel
                  ? `<span class="story-act-pill">${options.actLabel}</span>`
                  : ''
              }
              <div style="font-size:19px;font-weight:900;color:#f5d888">${scene.title}</div>
            </div>
            <div style="font-size:12.5px;color:#b8a68a;margin-top:2px">${scene.subtitle}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <div class="alignment-widget">
              <div class="alignment-labels">
                <span style="color:#f0766c">紅線・聚義造反</span>
                <span style="color:#ffd87a">${align.title} (${campaign.alignment})</span>
                <span style="color:#78b4ff">藍線・忠義招安</span>
              </div>
              <div class="alignment-track">
                <div class="alignment-marker" style="left:${Math.max(2, Math.min(98, campaign.alignment))}%"></div>
              </div>
            </div>
            <button id="btn-story-log" data-tip="回顧本幕已經說過的對話" class="btn btn-small">對話紀錄</button>
            <button id="btn-skip-story" data-tip="略過本幕其餘對話" class="btn btn-small">跳過本幕</button>
            ${
              options?.onExitToMenu
                ? `<button id="btn-exit-story" data-tip="離開劇情，回到章節目錄" class="btn btn-small">章節目錄</button>`
                : ''
            }
          </div>
        </div>

        <div class="koei-panel story-stage-wrap story-bg-${curLine?.sceneBg ?? scene.sceneBg}">
          <div class="story-bg-photo"></div>
          <div class="story-bg-tint"></div>
          <div class="story-scene-caption">${scene.title}</div>
          ${
            choiceShown && scene.choice
              ? `
            <div class="story-choice-overlay">
              <div class="story-choice-prompt">${scene.choice.prompt}</div>
              <div class="story-choice-grid">
                ${scene.choice.options
                  .map(
                    (opt, idx) => `
                  <button class="koei-panel choice-card ${opt.alignmentDelta >= 0 ? 'blue' : 'red'}" data-choice-idx="${idx}" data-tip="此選擇偏向${opt.alignmentDelta >= 0 ? '藍線・忠義招安' : '紅線・聚義造反'}，會影響後續路線">
                    <span class="choice-main">${opt.label}</span>
                    <span class="choice-sub">${opt.sublabel}</span>
                  </button>`,
                  )
                  .join('')}
              </div>
            </div>`
              : ''
          }
          ${
            showLogModal
              ? `
            <div class="story-log-overlay">
              <div class="koei-panel story-log-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                  <strong style="color:#f5d888;font-size:16px">本幕對話紀錄</strong>
                  <button id="btn-close-log" data-tip="關閉紀錄，回到劇情" class="btn btn-small">關閉</button>
                </div>
                <div class="story-log-list">
                  ${historyLog
                    .map(
                      (l) => `
                    <div class="story-log-item">
                      <span class="story-log-speaker">${l.speakerName}${l.title ? `【${l.title}】` : ''}</span>
                      <span class="story-log-text">${l.text}</span>
                    </div>`,
                    )
                    .join('')}
                </div>
              </div>
            </div>`
              : ''
          }
        </div>

        <div id="story-dialogue-box" class="koei-panel story-dialogue-box">
          <img class="pixel-img story-portrait" src="${getHeroPortraitDataUrl(curLine?.speakerId ?? 'narrator')}" alt="${curLine?.speakerName ?? ''}" />
          <div class="story-text-area">
            <div class="story-speaker">
              <span class="story-speaker-name">${curLine?.speakerName ?? '旁白'}</span>
              ${curLine?.title ? `<span class="story-speaker-title">【${curLine.title}】</span>` : ''}
            </div>
            <div class="story-line-text">${curLine?.text ?? ''}</div>
            <div class="story-footer-hint">
              <span>進度：${Math.min(lineIndex + 1, activeLines.length)} / ${activeLines.length}</span>
              <span style="color:#f0c869">${choiceShown ? '請做出你的抉擇 ▲' : '點擊對話框或按空白鍵繼續 ▶'}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-story-log')?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.play('select');
      showLogModal = !showLogModal;
      render();
    });

    container.querySelector('#btn-close-log')?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.play('cursor');
      showLogModal = false;
      render();
    });

    container.querySelector('#btn-exit-story')?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.play('select');
      cleanup();
      options?.onExitToMenu?.();
    });

    container.querySelector('#btn-skip-story')?.addEventListener('click', (e) => {
      e.stopPropagation();
      soundEngine.play('select');
      if (!choiceResolved && scene.choice) {
        choiceShown = true;
        lineIndex = activeLines.length - 1;
        render();
      } else {
        cleanup();
        onComplete();
      }
    });

    container.querySelectorAll('[data-choice-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (choiceLocked) return;
        const idx = Number((btn as HTMLElement).dataset.choiceIdx);
        const opt: StoryChoice | undefined = scene.choice?.options[idx];
        if (!opt) return;
        choiceLocked = true;
        soundEngine.play('buff');
        campaign.alignment = Math.max(0, Math.min(100, campaign.alignment + opt.alignmentDelta));
        if (opt.goldDelta) campaign.gold = Math.max(0, campaign.gold + opt.goldDelta);
        if (opt.rewardEquipmentId) addEquipmentToBag(campaign, opt.rewardEquipmentId);
        if (opt.clearFlags) {
          for (const flag of opt.clearFlags) delete campaign.storyFlags[flag];
        }
        if (opt.setFlag) campaign.storyFlags[opt.setFlag] = true;
        if (opt.forceRoute) campaign.route = opt.forceRoute;
        options?.onChoiceMade?.(opt);

        choiceShown = false;
        choiceResolved = true;
        activeLines = opt.followUp.length > 0 ? linesFor(campaign.storyFlags, opt.followUp) : activeLines;
        lineIndex = 0;
        if (opt.followUp.length === 0) {
          cleanup();
          onComplete();
        } else {
          render();
        }
      });
    });

    container.querySelector('#story-dialogue-box')?.addEventListener('click', advance);
  };

  const advance = () => {
    if (disposed || choiceShown || showLogModal) return;
    soundEngine.play('cursor');
    if (lineIndex + 1 < activeLines.length) {
      lineIndex += 1;
      render();
    } else if (!choiceResolved && scene.choice) {
      choiceShown = true;
      render();
    } else {
      cleanup();
      onComplete();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (disposed || e.repeat) return;
    if (showLogModal) {
      if (e.code === 'Escape') {
        showLogModal = false;
        render();
      }
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      advance();
    }
  };

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('keydown', onKeyDown);
  };

  window.addEventListener('keydown', onKeyDown);
  render();
  return cleanup;
}
