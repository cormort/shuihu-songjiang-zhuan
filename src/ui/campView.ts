import { CampaignState, EquipmentSlot, RosterHero, StageConfig } from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { UNIT_CLASSES } from '../data/classes';
import { CONSUMABLE_LIST, EQUIPMENT_LIST, EQUIPMENT_MAP } from '../data/items';
import { STRATEGY_MAP } from '../data/skills';
import { WEATHER_NAMES } from '../engine/terrain';
import { computeUnitMaxHpMp, computeUnitStats, getEquipmentBonus } from '../engine/combat';
import {
  addEquipmentToBag,
  findEquipmentOwner,
  getAlignmentLabel,
  getEquipmentByUid,
} from '../engine/campaign';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { saveCampaign } from '../engine/storage';
import { soundEngine } from '../audio/soundEngine';

export function renderCampView(
  container: HTMLElement,
  campaign: CampaignState,
  stage: StageConfig,
  callbacks: {
    onStartBattle: (deployedHeroIds: string[]) => void;
    onSkipBattleToStory?: () => void;
    onOpenChapters?: () => void;
    onOpenCodex?: () => void;
    onBackToTitle: () => void;
  },
): () => void {
  soundEngine.startBgm('camp');

  // Initialize deployment with required heroes + fill up to maxDeploy
  const deployedIds = new Set<string>(stage.requiredHeroes);
  const roster = campaign.roster.filter((r) => !stage.fallen?.includes(r.heroId));
  for (const r of [...roster].sort(
    (a, b) => Number(stage.deployFirst?.includes(b.heroId) ?? 0) - Number(stage.deployFirst?.includes(a.heroId) ?? 0),
  )) {
    if (deployedIds.size >= stage.maxDeploy) break;
    if (r.heroId === stage.bossHeroId) continue; // joins later in the story, but is the foe here
    deployedIds.add(r.heroId);
  }

  let selectedHeroId = roster[0]?.heroId ?? campaign.roster[0]?.heroId ?? 'songjiang';
  let activeTab: 'hero' | 'shop' | 'intel' = 'hero';
  let toastTimer = 0;
  let toastText = '';

  const showToast = (msg: string) => {
    toastText = msg;
    const toastEl = container.querySelector('#camp-toast');
    if (toastEl) {
      toastEl.textContent = msg;
      (toastEl as HTMLElement).style.display = 'block';
    }
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastTimer = 0;
      toastText = '';
      const el = container.querySelector('#camp-toast');
      if (el) {
        el.textContent = '';
        (el as HTMLElement).style.display = 'none';
      }
    }, 2200);
  };

  const makePreviewBattleUnit = (rh: RosterHero) => {
    const tpl = HERO_MAP[rh.heroId];
    const weapon = getEquipmentByUid(campaign, rh.weaponUid);
    const armor = getEquipmentByUid(campaign, rh.armorUid);
    const accessory = getEquipmentByUid(campaign, rh.accessoryUid);
    const { maxHp, maxMp } = computeUnitMaxHpMp(
      tpl.baseHp,
      tpl.baseMp,
      tpl.classId,
      rh.level,
      weapon,
      armor,
      accessory,
    );
    return {
      uid: rh.heroId,
      heroId: rh.heroId,
      name: tpl.name,
      nickname: tpl.nickname,
      classId: tpl.classId,
      faction: 'player' as const,
      level: rh.level,
      exp: rh.exp,
      x: 0,
      y: 0,
      facing: 'right' as const,
      hp: maxHp,
      maxHp,
      mp: maxMp,
      maxMp,
      baseStats: tpl.baseStats,
      weapon,
      armor,
      accessory,
      acted: false,
      moved: false,
      alive: true,
      aiMode: 'aggressive' as const,
      statuses: [],
    };
  };

  const equipItem = (rh: RosterHero, slot: EquipmentSlot, eqUid: string | null) => {
    if (eqUid) {
      const prevOwner = findEquipmentOwner(campaign, eqUid);
      if (prevOwner && prevOwner.heroId !== rh.heroId) {
        if (prevOwner.weaponUid === eqUid) prevOwner.weaponUid = null;
        if (prevOwner.armorUid === eqUid) prevOwner.armorUid = null;
        if (prevOwner.accessoryUid === eqUid) prevOwner.accessoryUid = null;
      }
    }
    if (slot === 'weapon') rh.weaponUid = eqUid;
    if (slot === 'armor') rh.armorUid = eqUid;
    if (slot === 'accessory') rh.accessoryUid = eqUid;
    soundEngine.play('select');
    saveCampaign(campaign);
    render();
  };

  const renderEquipSlot = (rh: RosterHero, slot: EquipmentSlot, label: string) => {
    const heroTpl = HERO_MAP[rh.heroId];
    const curUid =
      slot === 'weapon' ? rh.weaponUid : slot === 'armor' ? rh.armorUid : rh.accessoryUid;
    const curEq = getEquipmentByUid(campaign, curUid);
    const curTpl = curEq ? EQUIPMENT_MAP[curEq.templateId] : null;
    const bonus = getEquipmentBonus(curEq);

    const eligible = campaign.equipmentBag.filter((item) => {
      const tpl = EQUIPMENT_MAP[item.templateId];
      if (!tpl || tpl.slot !== slot) return false;
      if (item.uid === curUid) return true; // always display currently equipped gear even from legacy saves
      if (tpl.allowedClasses && !tpl.allowedClasses.includes(heroTpl.classId)) return false;
      return true;
    });

    return `
      <div class="equip-slot-card">
        <div class="equip-slot-header">
          <span style="font-size:12.5px;color:#b8a68a">${label}</span>
          ${
            curEq && curTpl
              ? `<span class="rarity-${curTpl.rarity}" style="font-weight:700;font-size:14px">${curTpl.name} Lv.${curEq.level}</span>`
              : `<span style="color:#7c6d56;font-size:13px">未裝備</span>`
          }
        </div>
        ${
          curEq && curTpl
            ? `<div style="font-size:12px;color:#d6c7ad;margin-bottom:6px">
                ${bonus.atk ? `攻+${bonus.atk} ` : ''}${bonus.def ? `防+${bonus.def} ` : ''}${bonus.spirit ? `精+${bonus.spirit} ` : ''}${bonus.hp ? `HP+${bonus.hp} ` : ''}${bonus.mp ? `MP+${bonus.mp} ` : ''}
                ｜ ${curTpl.description}
                ${
                  slot !== 'accessory'
                    ? `<div style="margin-top:4px;font-size:11px;color:#e6c46e">裝備熟練度：${curEq.level >= 3 ? 'MAX (Lv.3)' : `${curEq.exp}/100`}</div>`
                    : ''
                }
              </div>`
            : ''
        }
        <select class="btn btn-small equip-select" data-slot="${slot}" data-tip="選擇要配戴的${label}；選到別人裝備中的會換給此人" style="width:100%;text-align:left">
          <option value="">-- 卸下${label} --</option>
          ${eligible
            .map((item) => {
              const tpl = EQUIPMENT_MAP[item.templateId];
              const owner = findEquipmentOwner(campaign, item.uid);
              const ownerTag =
                owner && owner.heroId !== rh.heroId ? `（${HERO_MAP[owner.heroId].name}裝備中）` : '';
              return `<option value="${item.uid}" ${item.uid === curUid ? 'selected' : ''}>${tpl.name} Lv.${item.level}${ownerTag}</option>`;
            })
            .join('')}
        </select>
      </div>
    `;
  };

  const renderHeroTab = () => {
    const rh = roster.find((r) => r.heroId === selectedHeroId) ?? roster[0] ?? campaign.roster[0];
    if (!rh) return '<div style="padding:16px;color:#b8a68a">目前無可出陣好漢。</div>';
    const tpl = HERO_MAP[rh.heroId];
    const cls = UNIT_CLASSES[tpl.classId];
    const preview = makePreviewBattleUnit(rh);
    const stats = computeUnitStats(preview, 'plain');
    const skills = cls.skills.map((id) => STRATEGY_MAP[id]).filter(Boolean);

    return `
      <div class="hero-detail-grid">
        <div>
          <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
            <img class="pixel-img" src="${getHeroPortraitDataUrl(rh.heroId)}" style="width:80px;height:80px;border:2px solid #c9a354" />
            <div>
              <div style="font-size:20px;font-weight:900;color:#f5d888">${tpl.name} <span style="font-size:14px;color:#d6b984">【${tpl.nickname}】</span></div>
              <div style="font-size:13px;color:#b8a68a">${tpl.starTitle} ｜ ${cls.name} ｜ Lv.${rh.level}（EXP ${rh.exp}/100）</div>
              <div style="font-size:12px;color:#d6c7ad;margin-top:4px">${tpl.bio}</div>
            </div>
          </div>

          <div style="background:rgba(0,0,0,0.3);padding:10px;border:1px solid #4d3b21;margin-bottom:10px">
            <div style="font-size:13px;color:#f0c869;margin-bottom:4px">實戰能力（含裝備加成）</div>
            <div class="stat-grid">
              <div class="stat-row"><span>生命 HP</span><strong>${preview.maxHp}</strong></div>
              <div class="stat-row"><span>計策 MP</span><strong>${preview.maxMp}</strong></div>
              <div class="stat-row"><span>攻擊力</span><strong>${stats.atk}</strong></div>
              <div class="stat-row"><span>防禦力</span><strong>${stats.def}</strong></div>
              <div class="stat-row"><span>精神力</span><strong>${stats.spirit}</strong></div>
              <div class="stat-row"><span>移動力</span><strong>${stats.move}</strong></div>
              <div class="stat-row"><span>武力 / 統帥</span><span>${tpl.baseStats.force} / ${tpl.baseStats.command}</span></div>
              <div class="stat-row"><span>智力 / 敏 / 運</span><span>${tpl.baseStats.intellect} / ${tpl.baseStats.agility} / ${tpl.baseStats.luck}</span></div>
            </div>
          </div>

          <div style="background:rgba(0,0,0,0.3);padding:10px;border:1px solid #4d3b21">
            <div style="font-size:13px;color:#f0c869;margin-bottom:6px">兵種特性與可施展策略</div>
            <div style="font-size:12.5px;color:#d4c6ac;margin-bottom:6px">${cls.description}</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${
                skills.length > 0
                  ? skills
                      .map((sk) => {
                        const unlocked = rh.level >= sk.minLevel;
                        return `<span style="padding:3px 8px;font-size:12px;border:1px solid ${unlocked ? '#c9a354' : '#4a3d2b'};background:${unlocked ? '#2c2218' : '#1a1510'};color:${unlocked ? '#ffe6a3' : '#7a6f5e'}" data-tip="${sk.description}">${sk.name} (${sk.mpCost}MP${unlocked ? '' : ` Lv.${sk.minLevel}`})</span>`;
                      })
                      .join('')
                  : '<span style="font-size:12px;color:#8c7c65">專精近戰武藝，無主動策略</span>'
              }
            </div>
          </div>
        </div>

        <div>
          <div style="font-size:14px;color:#f0c869;font-weight:700;margin-bottom:8px">武將裝備與水滸寶物</div>
          ${renderEquipSlot(rh, 'weapon', '武器')}
          ${renderEquipSlot(rh, 'armor', '防具')}
          ${renderEquipSlot(rh, 'accessory', '輔助寶物')}
        </div>
      </div>
    `;
  };

  const renderShopTab = () => {
    const shopGear = EQUIPMENT_LIST.filter((e) => e.rarity !== 'treasure');
    return `
      <div style="margin-bottom:14px">
        <div style="font-size:14px;color:#f0c869;font-weight:700;margin-bottom:8px">行軍傷藥與補給品</div>
        <div class="shop-grid">
          ${CONSUMABLE_LIST.map((c) => {
            const owned = campaign.consumables[c.id] ?? 0;
            return `
              <div class="shop-card">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <strong style="color:#fff0c4">${c.name}</strong>
                  <span style="font-size:12px;color:#7cc4ff">持有：${owned}</span>
                </div>
                <div style="font-size:12px;color:#b8a68a;flex:1">${c.description}</div>
                <button class="btn btn-small btn-buy-consumable" data-tip="${campaign.gold < c.price ? `軍資不足，還差 ${c.price - campaign.gold} 兩` : `花 ${c.price} 兩買一份，戰場上可從「道具」使用`}" data-id="${c.id}" ${campaign.gold < c.price ? 'disabled' : ''}>
                  購買（${c.price} 兩）
                </button>
              </div>`;
          }).join('')}
        </div>
      </div>

      <div>
        <div style="font-size:14px;color:#f0c869;font-weight:700;margin-bottom:8px">軍械庫（武器・甲冑）</div>
        <div class="shop-grid">
          ${shopGear
            .map((eq) => {
              const ownedCount = campaign.equipmentBag.filter((b) => b.templateId === eq.id).length;
              const classNote = eq.allowedClasses
                ? `限：${eq.allowedClasses.map((c) => UNIT_CLASSES[c].name).join('／')}`
                : '全兵種通用';
              return `
            <div class="shop-card">
              <div style="display:flex;justify-content:space-between;gap:6px">
                <strong class="rarity-${eq.rarity}">${eq.name}</strong>
                <span style="font-size:12px;color:#e6c46e">${eq.price} 兩</span>
              </div>
              <div style="font-size:11px;color:#8cb8e8;display:flex;justify-content:space-between">
                <span>${classNote}</span>
                <span>持有：${ownedCount}</span>
              </div>
              <div style="font-size:12px;color:#b8a68a;flex:1">${eq.description}</div>
              <button class="btn btn-small btn-buy-equip" data-tip="${campaign.gold < eq.price ? `軍資不足，還差 ${eq.price - campaign.gold} 兩` : `花 ${eq.price} 兩買入，再到武將頁配戴`}" data-id="${eq.id}" ${campaign.gold < eq.price ? 'disabled' : ''}>
                購入軍械
              </button>
            </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  };

  const renderIntelTab = () => {
    const boss = stage.bossHeroId ? HERO_MAP[stage.bossHeroId] : null;
    const hasWuYong = roster.some((r) => r.heroId === 'wuyong');
    const duelHints = stage.triggers
      .filter((t) => t.type === 'adjacent_duel' && t.duel)
      .map((t) => `${HERO_MAP[t.duel!.heroAId]?.name ?? ''} VS ${HERO_MAP[t.duel!.heroBId]?.name ?? ''}（${t.duel!.title}）`);

    return `
      <div style="display:flex;flex-direction:column;gap:12px;max-width:720px">
        <div class="equip-slot-card">
          <div style="font-size:17px;font-weight:900;color:#f5d888;margin-bottom:4px">${stage.name}</div>
          <div style="font-size:13px;color:#d6c7ad">${stage.subtitle}</div>
          <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px">
            <div><span style="color:#b8a68a">勝利條件：</span><strong style="color:#78e08f">${stage.victoryText}</strong></div>
            <div><span style="color:#b8a68a">敗北條件：</span><strong style="color:#ff7675">${stage.defeatText}</strong></div>
            <div><span style="color:#b8a68a">戰場天候：</span><strong>${WEATHER_NAMES[stage.weather]}</strong></div>
            <div><span style="color:#b8a68a">出陣名額：</span><strong>最多 ${stage.maxDeploy} 人</strong></div>
          </div>
        </div>

        ${
          boss
            ? `
          <div class="equip-slot-card" style="display:flex;gap:12px;align-items:center">
            <img class="pixel-img" src="${getHeroPortraitDataUrl(boss.id)}" style="width:68px;height:68px;border:1.5px solid #c2362b" />
            <div>
              <div style="font-size:14px;color:#ff8a80;font-weight:700">敵軍主將：${boss.name}【${boss.nickname}】</div>
              <div style="font-size:12.5px;color:#d6c7ad;margin-top:3px">${boss.bio}</div>
            </div>
          </div>`
            : ''
        }

        <div class="equip-slot-card">
          <div style="font-size:14px;color:#f0c869;font-weight:700;margin-bottom:6px">${hasWuYong ? '軍師吳用・單挑與戰術密報' : '戰前單挑與戰術密報'}</div>
          <ul style="padding-left:18px;font-size:13px;line-height:1.8;color:#e0d3bc">
            ${
              duelHints.length > 0
                ? duelHints.map((h) => `<li>特定武將相鄰可發動【單挑】：<strong style="color:#ffd466">${h}</strong></li>`).join('')
                : '<li>本戰以穩健推進、利用地形防禦為主。</li>'
            }
            <li>占領【村莊／營寨／城樓】每回合自動回復生命值並獲得高額防禦加成。</li>
            <li>${hasWuYong ? '善用「小李廣花榮」二至三格遠程狙擊，以及「智多星吳用」依天候施放火計破陣！' : '善用「小李廣花榮」二至三格遠程狙擊，並留意樹林與山地防禦加成！'}</li>
          </ul>
        </div>
      </div>
    `;
  };

  const render = () => {
    const prevRosterScroll = container.querySelector('.camp-roster-list')?.scrollTop ?? 0;
    const prevTabScroll = container.querySelector('.camp-tab-content')?.scrollTop ?? 0;

    const align = getAlignmentLabel(campaign.alignment);
    container.innerHTML = `
      <div class="camp-screen">
        <div class="koei-panel camp-topbar">
          <div>
            <div style="font-size:19px;font-weight:900;color:#f5d888">梁山聚義營帳・戰前整備</div>
            <div style="font-size:12.5px;color:#b8a68a">下一戰：${stage.name}（已選出陣 ${deployedIds.size} / ${stage.maxDeploy} 人）</div>
          </div>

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

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <div style="padding:5px 12px;background:#14100c;border:1px solid #b89146;color:#ffd466;font-weight:700">
              軍資：${campaign.gold} 兩
            </div>
            ${callbacks.onOpenChapters ? `<button id="btn-camp-chapters" data-tip="任選一回觀看劇情或直接挑戰戰役" class="btn btn-small">章節劇本</button>` : ''}
            ${callbacks.onOpenCodex ? `<button id="btn-camp-codex" data-tip="查看各路人物的列傳、能力與寶物" class="btn btn-small">人物圖鑑</button>` : ''}
            <button id="btn-camp-save" data-tip="把目前進度存到這個瀏覽器" class="btn btn-small">存檔</button>
            <button id="btn-camp-bgm" data-tip="開啟或關閉背景音樂" class="btn btn-small">${soundEngine.isBgmEnabled() ? '音樂：開' : '音樂：關'}</button>
            <button id="btn-camp-title" data-tip="回到主標題畫面" class="btn btn-small">標題</button>
            ${
              callbacks.onSkipBattleToStory
                ? `<button id="btn-camp-story-skip" data-tip="不打這一戰，改以劇情敘述帶過" class="btn btn-gold btn-small">以演義劇情推進</button>`
                : ''
            }
            <button id="btn-launch-battle" data-tip="${deployedIds.size === 0 ? '請先從名冊選出出戰的好漢' : `率領已選的 ${deployedIds.size} 名好漢進入戰場`}" class="btn btn-primary" ${deployedIds.size === 0 ? 'disabled' : ''}>列陣出戰！</button>
          </div>
        </div>

        <div id="camp-toast" style="display:${toastText ? 'block' : 'none'};text-align:center;color:#ffd466;font-size:13px;font-weight:700">${toastText}</div>

        <div class="camp-body">
          <div class="koei-panel camp-roster-panel">
            <div style="font-size:14px;font-weight:700;color:#f0c869;border-bottom:1px solid #4d3b21;padding-bottom:6px">
              梁山好漢名冊（${roster.length} 人）
            </div>
            <div class="camp-roster-list">
              ${roster
                .map((rh) => {
                  const tpl = HERO_MAP[rh.heroId];
                  const cls = UNIT_CLASSES[tpl.classId];
                  const isReq = stage.requiredHeroes.includes(rh.heroId);
                  const isBoss = rh.heroId === stage.bossHeroId;
                  const isDep = deployedIds.has(rh.heroId);
                  return `
                    <div class="hero-list-row ${rh.heroId === selectedHeroId ? 'selected' : ''}" data-tip="查看${tpl.name}的能力並更換裝備" data-select-hero="${rh.heroId}">
                      <img class="pixel-img" src="${getHeroPortraitDataUrl(rh.heroId)}" />
                      <div class="hero-row-meta">
                        <div class="hero-row-name">${tpl.name} <span style="font-size:12px;color:#b8a68a">Lv.${rh.level}</span></div>
                        <div class="hero-row-sub">${tpl.nickname}・${cls.name}</div>
                      </div>
                      <button class="deploy-toggle ${isReq || isBoss ? 'locked' : isDep ? 'active' : ''}" data-toggle-deploy="${rh.heroId}" data-tip="${isBoss ? '此人是本戰敵將，無法出戰' : isReq ? '本戰必須出戰，不能取消' : isDep ? '已選出戰，點一下改為待命' : `點一下選為出戰（最多 ${stage.maxDeploy} 人）`}" ${isBoss ? 'disabled' : ''}>
                        ${isBoss ? '敵將' : isReq ? '必出' : isDep ? '出戰' : '待命'}
                      </button>
                    </div>`;
                })
                .join('')}
            </div>
          </div>

          <div class="koei-panel camp-detail-panel">
            <div class="camp-tabs">
              <button class="btn btn-small ${activeTab === 'hero' ? 'btn-gold' : ''}" data-tab="hero" data-tip="查看武將能力、策略並更換裝備">武將與寶物裝備</button>
              <button class="btn btn-small ${activeTab === 'shop' ? 'btn-gold' : ''}" data-tab="shop" data-tip="用軍資購買補給品、武器與甲冑">軍需商店</button>
              <button class="btn btn-small ${activeTab === 'intel' ? 'btn-gold' : ''}" data-tab="intel" data-tip="查看勝敗條件、敵將與可觸發的單挑">戰場情報與單挑提示</button>
            </div>
            <div class="camp-tab-content">
              ${activeTab === 'hero' ? renderHeroTab() : activeTab === 'shop' ? renderShopTab() : renderIntelTab()}
            </div>
          </div>
        </div>
      </div>
    `;

    // Restore scroll positions so clicking heroes or buying gear never jumps to the top
    const nextRosterList = container.querySelector('.camp-roster-list');
    if (nextRosterList) nextRosterList.scrollTop = prevRosterScroll;
    const nextTabContent = container.querySelector('.camp-tab-content');
    if (nextTabContent) nextTabContent.scrollTop = prevTabScroll;

    // Bind events
    container.querySelectorAll('[data-select-hero]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedHeroId = (el as HTMLElement).dataset.selectHero!;
        soundEngine.play('cursor');
        render();
      });
    });

    container.querySelectorAll('[data-toggle-deploy]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const hid = (btn as HTMLElement).dataset.toggleDeploy!;
        if (stage.requiredHeroes.includes(hid) || hid === stage.bossHeroId) return;
        if (deployedIds.has(hid)) {
          deployedIds.delete(hid);
          soundEngine.play('cancel');
        } else if (deployedIds.size < stage.maxDeploy) {
          deployedIds.add(hid);
          soundEngine.play('select');
        } else {
          showToast(`本關最多出戰 ${stage.maxDeploy} 名好漢！`);
          return;
        }
        render();
      });
    });

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = (btn as HTMLElement).dataset.tab as typeof activeTab;
        soundEngine.play('cursor');
        render();
      });
    });

    container.querySelectorAll('.equip-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        const slot = (sel as HTMLSelectElement).dataset.slot as EquipmentSlot;
        const val = (sel as HTMLSelectElement).value || null;
        const rh = campaign.roster.find((r) => r.heroId === selectedHeroId);
        if (rh) equipItem(rh, slot, val);
      });
    });

    container.querySelectorAll('.btn-buy-consumable').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.id!;
        const item = CONSUMABLE_LIST.find((c) => c.id === id);
        if (!item || campaign.gold < item.price) return;
        campaign.gold -= item.price;
        campaign.consumables[id] = (campaign.consumables[id] ?? 0) + 1;
        soundEngine.play('select');
        saveCampaign(campaign);
        render();
        showToast(`購入「${item.name}」成功！`);
      });
    });

    container.querySelectorAll('.btn-buy-equip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.id!;
        const item = EQUIPMENT_MAP[id];
        if (!item || campaign.gold < item.price) return;
        campaign.gold -= item.price;
        addEquipmentToBag(campaign, id);
        soundEngine.play('select');
        saveCampaign(campaign);
        render();
        showToast(`購入軍械「${item.name}」，可於武將裝備欄配戴！`);
      });
    });

    container.querySelector('#btn-camp-save')?.addEventListener('click', () => {
      const ok = saveCampaign(campaign);
      soundEngine.play(ok ? 'buff' : 'cancel');
      showToast(ok ? '戰役進度已儲存至瀏覽器！' : '⚠ 儲存失敗：瀏覽器空間不足或處於無痕模式！');
    });

    container.querySelector('#btn-camp-bgm')?.addEventListener('click', () => {
      soundEngine.toggleBgm();
      render();
    });

    container.querySelector('#btn-camp-title')?.addEventListener('click', () => {
      soundEngine.play('cancel');
      callbacks.onBackToTitle();
    });

    container.querySelector('#btn-camp-chapters')?.addEventListener('click', () => {
      soundEngine.play('select');
      callbacks.onOpenChapters?.();
    });

    container.querySelector('#btn-camp-codex')?.addEventListener('click', () => {
      soundEngine.play('select');
      callbacks.onOpenCodex?.();
    });

    container.querySelector('#btn-camp-story-skip')?.addEventListener('click', () => {
      soundEngine.play('select');
      saveCampaign(campaign);
      callbacks.onSkipBattleToStory?.();
    });

    container.querySelector('#btn-launch-battle')?.addEventListener('click', () => {
      if (deployedIds.size === 0) return;
      soundEngine.play('duel_gong');
      saveCampaign(campaign);
      // Preserve required heroes order so Song Jiang gets slot 0 (crucial for Stage 2 execution ground!)
      const ordered: string[] = [];
      for (const req of stage.requiredHeroes) {
        if (deployedIds.has(req)) ordered.push(req);
      }
      for (const r of campaign.roster) {
        if (deployedIds.has(r.heroId) && !ordered.includes(r.heroId)) {
          ordered.push(r.heroId);
        }
      }
      callbacks.onStartBattle(ordered);
    });
  };

  render();
  return () => {
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
  };
}
