import { HeroFactionGroup, HeroTemplate } from '../types/game';
import { HERO_LIST } from '../data/heroes';
import { UNIT_CLASSES } from '../data/classes';
import { EQUIPMENT_MAP } from '../data/items';
import { STRATEGY_MAP } from '../data/skills';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { soundEngine } from '../audio/soundEngine';

type FilterTab = 'all' | HeroFactionGroup;

const FACTION_META: Record<HeroFactionGroup, { label: string; color: string }> = {
  liangshan: { label: '梁山好漢', color: '#f5d888' },
  ally: { label: '盟友・高人', color: '#7cc4ff' },
  local: { label: '地方豪強', color: '#e6a87c' },
  imperial: { label: '朝廷奸黨', color: '#ff7d7d' },
  liao: { label: '大遼統帥', color: '#a5c8ff' },
  fangla: { label: '江南聖公', color: '#ff96b2' },
};

const NAMED_HEROES: HeroTemplate[] = HERO_LIST.filter((h) => !h.id.startsWith('enemy_'));

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderCodexView(
  container: HTMLElement,
  callbacks: {
    onBack: () => void;
    onOpenChapters?: () => void;
  },
) {
  soundEngine.startBgm('camp');

  let activeFilter: FilterTab = 'liangshan';
  let searchQuery = '';
  let selectedId = NAMED_HEROES[0]?.id ?? 'songjiang';

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: 'all', label: '全部人物', count: NAMED_HEROES.length },
    {
      id: 'liangshan',
      label: '梁山好漢',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'liangshan').length,
    },
    {
      id: 'ally',
      label: '盟友高人',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'ally').length,
    },
    {
      id: 'imperial',
      label: '朝廷奸黨',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'imperial').length,
    },
    {
      id: 'local',
      label: '地方豪強',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'local').length,
    },
    {
      id: 'liao',
      label: '大遼名將',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'liao').length,
    },
    {
      id: 'fangla',
      label: '江南聖公',
      count: NAMED_HEROES.filter((h) => h.factionGroup === 'fangla').length,
    },
  ];

  // Mount static shell once so `#codex-search` stays intact across keystrokes (preserves CJK IME composition!)
  container.innerHTML = `
    <div class="codex-screen">
      <div class="koei-panel codex-topbar">
        <div>
          <div style="font-size:22px;font-weight:900;color:#f5d888;letter-spacing:0.12em">水滸志・百單八將與群雄人物圖鑑</div>
          <div style="font-size:12.5px;color:#b8a68a">共收錄 ${NAMED_HEROES.length} 位水滸核心人物（梁山二十七星宿・朝廷六賊・大遼統帥・江南聖公）</div>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <input id="codex-search" data-tip="輸入姓名、綽號或星宿來篩選人物" class="codex-search-input" type="text" placeholder="搜尋姓名、綽號、星宿…" />
          ${
            callbacks.onOpenChapters
              ? `<button id="btn-codex-chapters" data-tip="任選一回觀看劇情或直接挑戰戰役" class="btn btn-gold btn-small">全章節劇本</button>`
              : ''
          }
          <button id="btn-codex-back" data-tip="回到上一個畫面" class="btn btn-small">返回</button>
        </div>
      </div>

      <div id="codex-filter-bar" class="codex-filter-bar">
        ${tabs
          .map(
            (t) => `
          <button class="btn btn-small ${activeFilter === t.id ? 'btn-gold' : ''}" data-filter="${t.id}" data-tip="只列出「${t.label}」的人物，共 ${t.count} 位">
            ${t.label} (${t.count})
          </button>`,
          )
          .join('')}
      </div>

      <div class="codex-body">
        <div id="codex-grid-pane" class="koei-panel codex-grid-pane"></div>
        <div id="codex-detail-pane" class="koei-panel codex-detail-pane"></div>
      </div>
    </div>
  `;

  const gridPane = container.querySelector('#codex-grid-pane') as HTMLElement;
  const detailPane = container.querySelector('#codex-detail-pane') as HTMLElement;
  const filterBar = container.querySelector('#codex-filter-bar') as HTMLElement;
  const searchInput = container.querySelector('#codex-search') as HTMLInputElement;

  const getFiltered = (): HeroTemplate[] => {
    const q = searchQuery.trim().toLowerCase();
    return NAMED_HEROES.filter((h) => {
      if (activeFilter !== 'all' && h.factionGroup !== activeFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.nickname.toLowerCase().includes(q) ||
        h.starTitle.toLowerCase().includes(q) ||
        (h.origin ?? '').toLowerCase().includes(q) ||
        h.bio.toLowerCase().includes(q)
      );
    });
  };

  const renderStatBar = (label: string, val: number, color: string) => `
    <div class="codex-stat-bar">
      <span class="codex-stat-label">${label}</span>
      <div class="codex-stat-track">
        <div class="codex-stat-fill" style="width:${Math.min(100, val)}%;background:${color}"></div>
      </div>
      <strong class="codex-stat-num">${val}</strong>
    </div>
  `;

  const renderDetail = () => {
    const hero = NAMED_HEROES.find((h) => h.id === selectedId) ?? NAMED_HEROES[0];
    if (!hero) return;
    const cls = UNIT_CLASSES[hero.classId];
    const faction = FACTION_META[hero.factionGroup ?? 'local'];
    const skills = cls.skills.map((id) => STRATEGY_MAP[id]).filter(Boolean);
    const gearItems = [hero.defaultWeaponId, hero.defaultArmorId, hero.defaultAccessoryId]
      .filter(Boolean)
      .map((id) => EQUIPMENT_MAP[id!])
      .filter(Boolean);

    const routeLabel =
      hero.routeAffinity === 'blue'
        ? '<span class="route-pill blue">藍線核心人物</span>'
        : hero.routeAffinity === 'red'
          ? '<span class="route-pill red">紅線核心人物</span>'
          : '<span class="route-pill common">全線登場</span>';

    detailPane.innerHTML = `
      <div class="codex-detail-header">
        <img class="pixel-img codex-detail-portrait" src="${getHeroPortraitDataUrl(hero.id)}" alt="${hero.name}" />
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span style="font-size:26px;font-weight:900;color:#f5d888">${hero.name}</span>
            <span style="font-size:16px;font-weight:700;color:${faction.color}">【${hero.nickname}】</span>
            ${routeLabel}
          </div>
          <div style="font-size:13.5px;color:#d6c7ad;margin-top:4px">
            ${hero.rank ? `梁山座次：第 ${hero.rank} 位 ｜ ` : ''}${hero.starTitle} ｜ 勢力：${faction.label} ｜ 兵種：${cls.name}
          </div>
          ${
            hero.origin
              ? `<div style="font-size:12.5px;color:#b8a68a;margin-top:4px">出身／原職：${hero.origin}</div>`
              : ''
          }
          ${
            hero.joinChapter
              ? `<div style="font-size:12.5px;color:#b8a68a;margin-top:2px">登場／入夥：${hero.joinChapter}</div>`
              : ''
          }
        </div>
      </div>

      ${hero.quote ? `<div class="codex-quote">「${hero.quote}」</div>` : ''}

      <div class="codex-section">
        <div class="codex-section-title">人物列傳</div>
        <p style="font-size:14px;line-height:1.8;color:#ede2cc">${hero.bio}</p>
      </div>

      <div class="codex-section">
        <div class="codex-section-title">五維天賦與初始戰力（HP ${hero.baseHp} ／ MP ${hero.baseMp} ／ 移動 ${cls.move}）</div>
        <div class="codex-stats-wrap">
          ${renderStatBar('武力', hero.baseStats.force, 'linear-gradient(90deg, #b83227, #f0766c)')}
          ${renderStatBar('統帥', hero.baseStats.command, 'linear-gradient(90deg, #b87a24, #f0c869)')}
          ${renderStatBar('智力', hero.baseStats.intellect, 'linear-gradient(90deg, #275fa8, #6bb0ff)')}
          ${renderStatBar('敏捷', hero.baseStats.agility, 'linear-gradient(90deg, #2c7a5c, #5cd6a0)')}
          ${renderStatBar('運氣', hero.baseStats.luck, 'linear-gradient(90deg, #6e3d9c, #c48cff)')}
        </div>
      </div>

      <div class="codex-section">
        <div class="codex-section-title">兵種特性與可習策略</div>
        <div style="font-size:12.5px;color:#cfc0a6;margin-bottom:8px">${cls.name}：${cls.description}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${
            skills.length > 0
              ? skills
                  .map(
                    (sk) =>
                      `<span class="codex-skill-chip" data-tip="${sk.description}">${sk.name} (${sk.mpCost}MP)</span>`,
                  )
                  .join('')
              : `<span style="font-size:12.5px;color:#9b8b72">專精沙場武藝與單挑破陣</span>`
          }
        </div>
      </div>

      ${
        gearItems.length > 0
          ? `
        <div class="codex-section">
          <div class="codex-section-title">招牌神兵與水滸寶物</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${gearItems
              .map(
                (g) => `
              <div class="codex-gear-row">
                <strong class="rarity-${g.rarity}">${g.name}</strong>
                <span style="font-size:12px;color:#cfc0a6">${g.description}</span>
              </div>`,
              )
              .join('')}
          </div>
        </div>`
          : ''
      }
    `;
  };

  const renderGrid = () => {
    const filtered = getFiltered();
    if (!filtered.some((h) => h.id === selectedId) && filtered.length > 0) {
      selectedId = filtered[0].id;
    }

    if (filtered.length === 0) {
      gridPane.innerHTML = `<div style="padding:24px;text-align:center;color:#9b8b72">找不到符合「${escapeHtml(searchQuery)}」的人物</div>`;
    } else {
      gridPane.innerHTML = `
        <div class="codex-card-grid">
          ${filtered
            .map((h) => {
              const fm = FACTION_META[h.factionGroup ?? 'local'];
              return `
                <button class="codex-hero-card ${h.id === selectedId ? 'selected' : ''}" data-hero-id="${h.id}" data-tip="查看${h.nickname}・${h.name}的列傳與能力">
                  <img class="pixel-img" loading="lazy" src="${getHeroPortraitDataUrl(h.id)}" alt="${h.name}" />
                  <div class="codex-card-info">
                    <div class="codex-card-name">${h.name}</div>
                    <div class="codex-card-nick" style="color:${fm.color}">${h.nickname}</div>
                    <div class="codex-card-star">${h.rank ? `第${h.rank}位・` : ''}${h.starTitle}</div>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
      `;
    }
    renderDetail();
  };

  // Delegated click handler on gridPane so selecting a hero only toggles `.selected` and updates detail pane (zero scroll reset!)
  gridPane.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-hero-id]');
    if (!card) return;
    const id = card.dataset.heroId!;
    if (id === selectedId) return;
    soundEngine.play('cursor');
    selectedId = id;
    gridPane.querySelector('.codex-hero-card.selected')?.classList.remove('selected');
    card.classList.add('selected');
    renderDetail();
  });

  filterBar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-filter]');
    if (!btn) return;
    soundEngine.play('cursor');
    activeFilter = btn.dataset.filter as FilterTab;
    filterBar.querySelectorAll('[data-filter]').forEach((b) => {
      b.classList.toggle('btn-gold', (b as HTMLElement).dataset.filter === activeFilter);
    });
    gridPane.scrollTop = 0;
    renderGrid();
  });

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    gridPane.scrollTop = 0;
    renderGrid();
  });

  container.querySelector('#btn-codex-back')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onBack();
  });

  container.querySelector('#btn-codex-chapters')?.addEventListener('click', () => {
    soundEngine.play('select');
    callbacks.onOpenChapters?.();
  });

  renderGrid();
}
