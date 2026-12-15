const STORAGE_KEYS = {
  THEME: 'gondola_sim_theme_v1',
  DRAFT: 'gondola_sim_draft_v2',
  PROJECTS: 'gondola_sim_projects_v2'
};

const VALID_TYPES = ['shelf', 'basket', 'rack'];
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 1.6;
const ZOOM_STEP = 0.1;

function createDefaultState() {
  return {
    projectName: 'Novo Layout',
    gondolaHeightCm: 200,
    selectedModuleIndex: 0,
    zoom: 1,
    focusMode: false,
    modules: [
      {
        id: 1,
        shelves: [
          { type: 'shelf', heightCm: 45, label: 'Sabão em pó' },
          { type: 'basket', heightCm: 85, label: 'Palha de aço' },
          { type: 'shelf', heightCm: 125, label: 'Detergente' },
          { type: 'rack', heightCm: 165, label: 'Rodos e vassouras' }
        ]
      },
      {
        id: 2,
        shelves: [
          { type: 'shelf', heightCm: 45, label: '' },
          { type: 'shelf', heightCm: 85, label: '' },
          { type: 'shelf', heightCm: 125, label: '' },
          { type: 'shelf', heightCm: 165, label: '' }
        ]
      },
      {
        id: 3,
        shelves: [
          { type: 'shelf', heightCm: 45, label: '' },
          { type: 'shelf', heightCm: 85, label: '' },
          { type: 'shelf', heightCm: 125, label: '' },
          { type: 'shelf', heightCm: 165, label: '' }
        ]
      }
    ]
  };
}

let state = loadDraftState();

// Elementos do DOM
const gondolaViewport = document.getElementById('gondolaViewport');
const gondolaZoomWrapper = document.getElementById('gondolaZoomWrapper');
const gondolaStage = document.getElementById('gondolaStage');
const gondolaContainer = document.getElementById('gondolaContainer');
const heightRuler = document.getElementById('heightRuler');
const moduleCountDisplay = document.getElementById('moduleCountDisplay');
const totalLengthDisplay = document.getElementById('totalLengthDisplay');
const selectedModuleNumber = document.getElementById('selectedModuleNumber');
const shelfCountDisplay = document.getElementById('shelfCountDisplay');
const shelvesList = document.getElementById('shelvesList');
const gondolaHeightSelect = document.getElementById('gondolaHeightSelect');
const themeSelect = document.getElementById('themeSelect');
const activeProjectLabel = document.getElementById('activeProjectLabel');
const saveStatusText = document.getElementById('saveStatusText');

const zoomDisplay = document.getElementById('zoomDisplay');
const focusZoomDisplay = document.getElementById('focusZoomDisplay');
const focusFloatingBar = document.getElementById('focusFloatingBar');

const btnAddModule = document.getElementById('btnAddModule');
const btnRemoveModule = document.getElementById('btnRemoveModule');
const btnAddShelf = document.getElementById('btnAddShelf');
const btnApplyAll = document.getElementById('btnApplyAll');
const btnQuickSave = document.getElementById('btnQuickSave');
const btnExportImage = document.getElementById('btnExportImage');
const btnFocusExportImage = document.getElementById('btnFocusExportImage');

const btnZoomOut = document.getElementById('btnZoomOut');
const btnZoomIn = document.getElementById('btnZoomIn');
const btnZoomFit = document.getElementById('btnZoomFit');
const btnFocusZoomOut = document.getElementById('btnFocusZoomOut');
const btnFocusZoomIn = document.getElementById('btnFocusZoomIn');
const btnFocusZoomFit = document.getElementById('btnFocusZoomFit');
const btnToggleFocus = document.getElementById('btnToggleFocus');
const btnRestoreControls = document.getElementById('btnRestoreControls');

// Modal de Projetos
const projectsModal = document.getElementById('projectsModal');
const btnOpenProjectsModal = document.getElementById('btnOpenProjectsModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const projectNameInput = document.getElementById('projectNameInput');
const btnSaveNamedProject = document.getElementById('btnSaveNamedProject');
const btnNewBlankProject = document.getElementById('btnNewBlankProject');
const btnExportJson = document.getElementById('btnExportJson');
const importJsonInput = document.getElementById('importJsonInput');
const savedProjectsList = document.getElementById('savedProjectsList');

const PIXELS_PER_CM = 2.3;
const MIN_SHELF_HEIGHT = 25;

function getMaxShelfHeight() {
  return state.gondolaHeightCm - 15;
}

function normalizeType(type) {
  return VALID_TYPES.includes(type) ? type : 'shelf';
}

function clampZoom(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(num * 100) / 100));
}

function cloneShelves(shelves) {
  return shelves.map((s) => ({
    type: normalizeType(s.type),
    heightCm: Number(s.heightCm) || 50,
    label: String(s.label || '')
  }));
}

function sanitizeProjectData(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.modules) || raw.modules.length === 0) {
    return createDefaultState();
  }
  const heightCm = [170, 200, 220].includes(Number(raw.gondolaHeightCm))
    ? Number(raw.gondolaHeightCm)
    : 200;

  const modules = raw.modules.map((mod, idx) => ({
    id: mod.id || idx + 1,
    shelves: Array.isArray(mod.shelves) ? cloneShelves(mod.shelves) : []
  }));

  const selectedIndex = Math.min(
    Math.max(Number(raw.selectedModuleIndex) || 0, 0),
    modules.length - 1
  );

  return {
    projectName: String(raw.projectName || 'Projeto Salvo').trim() || 'Projeto Salvo',
    gondolaHeightCm: heightCm,
    selectedModuleIndex: selectedIndex,
    zoom: clampZoom(raw.zoom ?? 1),
    focusMode: Boolean(raw.focusMode),
    modules
  };
}

// --- Exportação da Gôndola como Imagem PNG (somente a gôndola e seus módulos) ---
function getCanvasPalette() {
  const isDark = document.body.classList.contains('theme-dark');
  if (isDark) {
    return {
      bg: '#0f172a',
      gondolaBack: '#1e293b',
      gondolaStripe: '#273549',
      post: '#020617',
      shelf: '#334155',
      shelfEdge: '#64748b',
      priceTag: '#eab308',
      basketBg: '#1e293b',
      basketWire: '#94a3b8',
      hookMetal: '#cbd5e1',
      hookAccent: '#f59e0b',
      baseBg: '#0f172a',
      baseBorder: '#020617',
      baseText: '#e2e8f0',
      labelBg: 'rgba(15, 23, 42, 0.9)',
      labelText: '#f8fafc',
      markerBg: '#0f172a',
      markerEmptyBg: 'rgba(15, 23, 42, 0.72)',
      markerBorder: '#3b82f6',
      markerEmptyBorder: '#64748b',
      markerText: '#f8fafc',
      markerEmptyText: '#94a3b8',
      heightTagBg: 'rgba(15, 23, 42, 0.92)',
      heightTagText: '#f8fafc'
    };
  }

  return {
    bg: '#f8fafc',
    gondolaBack: '#e2e8f0',
    gondolaStripe: '#cbd5e1',
    post: '#334155',
    shelf: '#ffffff',
    shelfEdge: '#94a3b8',
    priceTag: '#facc15',
    basketBg: '#f1f5f9',
    basketWire: '#475569',
    hookMetal: '#1e293b',
    hookAccent: '#d97706',
    baseBg: '#475569',
    baseBorder: '#1e293b',
    baseText: '#f8fafc',
    labelBg: 'rgba(15, 23, 42, 0.88)',
    labelText: '#f8fafc',
    markerBg: '#ffffff',
    markerEmptyBg: 'rgba(255, 255, 255, 0.78)',
    markerBorder: '#2563eb',
    markerEmptyBorder: '#94a3b8',
    markerText: '#0f172a',
    markerEmptyText: '#64748b',
    heightTagBg: 'rgba(255, 255, 255, 0.92)',
    heightTagText: '#0f172a'
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderGondolaToCanvas() {
  const palette = getCanvasPalette();
  const scale = 2.4;
  const pxPerCm = 2.3;

  const moduleWidth = 220;
  const postWidth = 10;
  const topPadding = 16;
  const bottomPadding = 16;
  const gondolaHeightPx = state.gondolaHeightCm * pxPerCm;
  const totalGondolaWidth = postWidth + state.modules.length * (moduleWidth + postWidth);

  const canvasWidth = totalGondolaWidth + 32;
  const canvasHeight = gondolaHeightPx + topPadding + bottomPadding;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasWidth * scale);
  canvas.height = Math.round(canvasHeight * scale);

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Fundo limpo apenas ao redor da gôndola
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const originX = 16;
  const originY = topPadding;
  const baseY = originY + gondolaHeightPx;

  // Painel traseiro de todos os módulos
  state.modules.forEach((mod, modIndex) => {
    const modX = originX + postWidth + modIndex * (moduleWidth + postWidth);

    ctx.fillStyle = palette.gondolaBack;
    ctx.fillRect(modX, originY, moduleWidth, gondolaHeightPx);

    // Listras horizontais sutis do fundo perfurado
    ctx.fillStyle = palette.gondolaStripe;
    for (let y = originY + 24; y < baseY - 22; y += 26) {
      ctx.fillRect(modX, y, moduleWidth, 2);
    }

    // Etiqueta superior do módulo
    const modTitle = `Módulo ${modIndex + 1}`;
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    const titleW = ctx.measureText(modTitle).width + 16;
    const titleX = modX + (moduleWidth - titleW) / 2;
    const titleY = originY + 8;

    ctx.fillStyle = palette.labelBg;
    drawRoundedRect(ctx, titleX, titleY, titleW, 18, 4);
    ctx.fill();

    ctx.fillStyle = palette.labelText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(modTitle, titleX + titleW / 2, titleY + 9.5);

    // Renderizar níveis (prateleiras, cestos, gancheiras)
    mod.shelves.forEach((shelf) => {
      const type = normalizeType(shelf.type);
      const itemBottomY = baseY - shelf.heightCm * pxPerCm;
      const cleanLabel = String(shelf.label || '').trim();

      let fixtureTopY = itemBottomY;

      if (type === 'basket') {
        const basketH = 28;
        const basketX = modX + 4;
        const basketW = moduleWidth - 8;
        const basketY = itemBottomY - basketH;
        fixtureTopY = basketY;

        ctx.fillStyle = palette.basketBg;
        ctx.fillRect(basketX, basketY, basketW, basketH);

        // Grade vertical e horizontal do cesto
        ctx.strokeStyle = palette.basketWire;
        ctx.lineWidth = 1.4;
        for (let gx = basketX + 11; gx < basketX + basketW - 4; gx += 12) {
          ctx.beginPath();
          ctx.moveTo(gx, basketY);
          ctx.lineTo(gx, basketY + basketH);
          ctx.stroke();
        }
        for (let gy = basketY + 7; gy < basketY + basketH; gy += 8) {
          ctx.beginPath();
          ctx.moveTo(basketX, gy);
          ctx.lineTo(basketX + basketW, gy);
          ctx.stroke();
        }

        // Divisória central
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(basketX + basketW / 2, basketY);
        ctx.lineTo(basketX + basketW / 2, basketY + basketH);
        ctx.stroke();

        // Borda externa do cesto
        ctx.strokeRect(basketX, basketY, basketW, basketH);
      } else if (type === 'rack') {
        const rackH = 8;
        const rackX = modX + 3;
        const rackW = moduleWidth - 6;
        const rackY = itemBottomY - rackH;
        fixtureTopY = rackY;

        // Barra superior da gancheira
        ctx.fillStyle = palette.hookMetal;
        drawRoundedRect(ctx, rackX, rackY, rackW, rackH, 2);
        ctx.fill();

        // 6 pequenos ganchos pendurados
        const hookCount = 6;
        const hooksAreaX = rackX + 10;
        const hooksAreaW = rackW - 20;
        const step = hookCount > 1 ? hooksAreaW / (hookCount - 1) : 0;

        ctx.strokeStyle = palette.hookAccent;
        ctx.lineWidth = 2.2;
        for (let h = 0; h < hookCount; h++) {
          const hx = hooksAreaX + h * step;
          const hy = rackY + rackH;

          ctx.beginPath();
          ctx.moveTo(hx - 4, hy);
          ctx.lineTo(hx - 4, hy + 10);
          ctx.arc(hx, hy + 10, 4, Math.PI, 0, true);
          ctx.lineTo(hx + 4, hy + 7);
          ctx.stroke();
        }
      } else {
        // Prateleira padrão
        const shelfH = 14;
        const tagH = 5;
        const shelfX = modX + 2;
        const shelfW = moduleWidth - 4;
        const shelfY = itemBottomY - shelfH;
        fixtureTopY = shelfY;

        ctx.fillStyle = palette.shelf;
        ctx.strokeStyle = palette.shelfEdge;
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, shelfX, shelfY, shelfW, shelfH, 2);
        ctx.fill();
        ctx.stroke();

        // Porta-etiqueta amarelo na frente
        ctx.fillStyle = palette.priceTag;
        ctx.fillRect(shelfX + 1, shelfY + shelfH - tagH, shelfW - 2, tagH);
      }

      // Tag de altura em cm acima do expositor
      const heightText = `${shelf.heightCm} cm`;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      const hTagW = ctx.measureText(heightText).width + 8;
      const hTagX = modX + moduleWidth - hTagW - 6;
      const hTagY = fixtureTopY - 15;

      ctx.fillStyle = palette.heightTagBg;
      drawRoundedRect(ctx, hTagX, hTagY, hTagW, 13, 3);
      ctx.fill();

      ctx.fillStyle = palette.heightTagText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(heightText, hTagX + hTagW - 4, hTagY + 7);

      // Marcador de produto
      const markerH = 22;
      const markerX = modX + 8;
      const markerW = moduleWidth - 16;
      const markerY = fixtureTopY - markerH - 3;

      ctx.fillStyle = cleanLabel ? palette.markerBg : palette.markerEmptyBg;
      drawRoundedRect(ctx, markerX, markerY, markerW, markerH, 4);
      ctx.fill();

      const borderColor =
        type === 'basket'
          ? palette.markerBorder
          : type === 'rack'
          ? palette.hookAccent
          : palette.markerBorder;

      ctx.strokeStyle = cleanLabel ? borderColor : palette.markerEmptyBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Faixa lateral esquerda destacada
      ctx.fillStyle = cleanLabel ? borderColor : palette.markerEmptyBorder;
      ctx.fillRect(markerX, markerY, 4, markerH);

      ctx.fillStyle = cleanLabel ? palette.markerText : palette.markerEmptyText;
      ctx.font = cleanLabel
        ? '700 11px "Segoe UI", system-ui, sans-serif'
        : 'italic 500 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const displayText = cleanLabel || 'Sem produto';
      ctx.fillText(displayText, markerX + markerW / 2 + 1, markerY + markerH / 2 + 0.5, markerW - 14);
    });

    // Base inferior do módulo
    const baseH = 22;
    const baseTop = baseY - baseH;
    ctx.fillStyle = palette.baseBg;
    ctx.fillRect(modX, baseTop, moduleWidth, baseH);
    ctx.fillStyle = palette.baseBorder;
    ctx.fillRect(modX, baseTop, moduleWidth, 3);

    ctx.fillStyle = palette.baseText;
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BASE (0 - 20 cm)', modX + moduleWidth / 2, baseTop + baseH / 2 + 1);
  });

  // Colunas verticais da gôndola (antes do 1º módulo e após cada módulo)
  ctx.fillStyle = palette.post;
  for (let i = 0; i <= state.modules.length; i++) {
    const postX = originX + i * (moduleWidth + postWidth);
    ctx.fillRect(postX, originY, postWidth, gondolaHeightPx);
  }

  return canvas;
}

function exportGondolaAsImage() {
  try {
    const canvas = renderGondolaToCanvas();
    const safeName = (state.projectName || 'gondola')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9-_]+/gi, '-');
    const fileName = `${safeName || 'gondola'}-${state.modules.length}mod.png`;

    canvas.toBlob((blob) => {
      if (!blob) {
        alert('Não foi possível gerar a imagem.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      saveStatusText.textContent = `Imagem "${fileName}" exportada`;
    }, 'image/png');
  } catch {
    alert('Erro ao gerar a imagem da gôndola.');
  }
}

// --- Zoom e Modo Foco ---
function syncZoomBoxSize() {
  const zoom = clampZoom(state.zoom);
  document.documentElement.style.setProperty('--zoom-scale', String(zoom));

  requestAnimationFrame(() => {
    const rawWidth = gondolaStage.offsetWidth;
    const rawHeight = gondolaStage.offsetHeight;
    gondolaZoomWrapper.style.width = `${Math.ceil(rawWidth * zoom)}px`;
    gondolaZoomWrapper.style.height = `${Math.ceil(rawHeight * zoom)}px`;
  });

  const label = `${Math.round(zoom * 100)}%`;
  zoomDisplay.textContent = label;
  focusZoomDisplay.textContent = label;
}

function setZoom(newZoom, shouldPersist = true) {
  state.zoom = clampZoom(newZoom);
  syncZoomBoxSize();
  if (shouldPersist) persistDraft();
}

function fitGondolaToScreen(shouldPersist = true) {
  const availableWidth = Math.max(220, gondolaViewport.clientWidth - 20);
  const availableHeight = Math.max(220, gondolaViewport.clientHeight - 75);
  const rawWidth = gondolaStage.offsetWidth || 720;
  const rawHeight = gondolaStage.offsetHeight || 480;

  const zoomByWidth = availableWidth / rawWidth;
  const zoomByHeight = availableHeight / rawHeight;
  const idealZoom = Math.min(zoomByWidth, zoomByHeight);

  setZoom(idealZoom, shouldPersist);
}

function setFocusMode(enabled, shouldPersist = true) {
  state.focusMode = Boolean(enabled);
  document.body.classList.toggle('focus-mode', state.focusMode);
  focusFloatingBar.classList.toggle('hidden', !state.focusMode);
  syncZoomBoxSize();
  if (shouldPersist) persistDraft();
}

// --- Tema (Claro / Escuro) ---
function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.body.classList.toggle('theme-dark', isDark);
  themeSelect.value = isDark ? 'dark' : 'light';
  localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
}

function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  applyTheme(savedTheme);
}

// --- Rascunho e Projetos Salvos ---
function loadDraftState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!raw) return createDefaultState();
    return sanitizeProjectData(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

function persistDraft(statusMessage = 'Rascunho salvo automaticamente') {
  try {
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(state));
    saveStatusText.textContent = statusMessage;
  } catch {
    saveStatusText.textContent = 'Aviso: não foi possível salvar no navegador';
  }
}

function getSavedProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setSavedProjects(projects) {
  localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
}

function saveCurrentAsProject(customName) {
  const name = (customName || state.projectName || '').trim() || `Gôndola ${new Date().toLocaleDateString('pt-BR')}`;
  state.projectName = name;

  const projects = getSavedProjects();
  const snapshot = {
    id: String(Date.now()),
    name,
    updatedAt: new Date().toLocaleString('pt-BR'),
    data: sanitizeProjectData(state)
  };

  const existingIdx = projects.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existingIdx >= 0) {
    snapshot.id = projects[existingIdx].id;
    projects[existingIdx] = snapshot;
  } else {
    projects.unshift(snapshot);
  }

  setSavedProjects(projects);
  persistDraft(`Projeto "${name}" salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
  renderSavedProjectsList();
  updateUI(false);
}

function loadProjectById(projectId) {
  const projects = getSavedProjects();
  const found = projects.find((p) => p.id === projectId);
  if (!found) return;

  state = sanitizeProjectData({ ...found.data, projectName: found.name });
  updateUI();
  closeModal();
}

function deleteProjectById(projectId) {
  const filtered = getSavedProjects().filter((p) => p.id !== projectId);
  setSavedProjects(filtered);
  renderSavedProjectsList();
}

function renderSavedProjectsList() {
  const projects = getSavedProjects();
  savedProjectsList.innerHTML = '';

  if (projects.length === 0) {
    savedProjectsList.innerHTML = `<p class="helper-text">Nenhum projeto salvo ainda. Digite um nome acima e clique em Salvar.</p>`;
    return;
  }

  projects.forEach((proj) => {
    const modCount = proj.data?.modules?.length || 1;
    const item = document.createElement('div');
    item.className = 'saved-project-item';

    item.innerHTML = `
      <div class="saved-project-info">
        <strong>${escapeHtml(proj.name)}</strong>
        <small>${modCount} módulo(s) • Atualizado em ${escapeHtml(proj.updatedAt || '')}</small>
      </div>
      <div class="saved-project-buttons">
        <button class="btn btn-primary" data-load="${proj.id}">Abrir</button>
        <button class="btn btn-danger" data-delete="${proj.id}" title="Excluir projeto">Excluir</button>
      </div>
    `;

    item.querySelector('[data-load]').addEventListener('click', () => loadProjectById(proj.id));
    item.querySelector('[data-delete]').addEventListener('click', () => deleteProjectById(proj.id));

    savedProjectsList.appendChild(item);
  });
}

// --- Modal ---
function openModal() {
  projectNameInput.value = state.projectName;
  renderSavedProjectsList();
  projectsModal.classList.remove('hidden');
  projectsModal.setAttribute('aria-hidden', 'false');
  projectNameInput.focus();
}

function closeModal() {
  projectsModal.classList.add('hidden');
  projectsModal.setAttribute('aria-hidden', 'true');
}

// --- Renderização da Gôndola ---
function renderRuler() {
  const heightPx = state.gondolaHeightCm * PIXELS_PER_CM;
  heightRuler.style.height = `${heightPx}px`;
  heightRuler.innerHTML = '';

  for (let cm = 0; cm <= state.gondolaHeightCm; cm += 25) {
    const mark = document.createElement('div');
    mark.className = 'ruler-mark';
    mark.style.bottom = `${cm * PIXELS_PER_CM}px`;
    mark.textContent = `${cm}cm`;
    heightRuler.appendChild(mark);
  }
}

function focusMarkerInput(moduleIndex, shelfIndex) {
  if (state.focusMode) {
    setFocusMode(false, false);
  }
  state.selectedModuleIndex = moduleIndex;
  updateUI();

  requestAnimationFrame(() => {
    const targetInput = shelvesList.querySelector(`[data-marker="${shelfIndex}"]`);
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  });
}

function createFixtureElement(shelf) {
  const type = normalizeType(shelf.type);
  const el = document.createElement('div');
  el.style.bottom = `${shelf.heightCm * PIXELS_PER_CM}px`;

  if (type === 'basket') {
    el.className = 'gondola-basket';
  } else if (type === 'rack') {
    el.className = 'gondola-rack';
    const hooksWrap = document.createElement('div');
    hooksWrap.className = 'rack-hooks';
    for (let i = 0; i < 6; i++) {
      const hook = document.createElement('span');
      hook.className = 'rack-hook';
      hooksWrap.appendChild(hook);
    }
    el.appendChild(hooksWrap);
  } else {
    el.className = 'gondola-shelf';
  }

  return el;
}

function renderGondola() {
  const heightPx = state.gondolaHeightCm * PIXELS_PER_CM;
  gondolaContainer.style.height = `${heightPx}px`;
  gondolaContainer.innerHTML = '';

  state.modules.forEach((mod, modIndex) => {
    const modEl = document.createElement('div');
    modEl.className = `gondola-module ${modIndex === state.selectedModuleIndex ? 'selected' : ''}`;
    modEl.title = `Clique para editar o Módulo ${modIndex + 1}`;

    modEl.addEventListener('click', () => {
      if (state.selectedModuleIndex !== modIndex) {
        state.selectedModuleIndex = modIndex;
        updateUI(false);
      }
    });

    const label = document.createElement('div');
    label.className = 'module-label';
    label.textContent = `Módulo ${modIndex + 1}`;
    modEl.appendChild(label);

    mod.shelves.forEach((shelf, shelfIndex) => {
      const fixtureEl = createFixtureElement(shelf);

      const tag = document.createElement('span');
      tag.className = 'shelf-height-tag';
      tag.textContent = `${shelf.heightCm} cm`;
      fixtureEl.appendChild(tag);

      const marker = document.createElement('div');
      const cleanLabel = (shelf.label || '').trim();
      marker.className = `shelf-product-marker ${cleanLabel ? '' : 'empty'}`;
      marker.textContent = cleanLabel || '+ Marcador de produto';
      marker.title = cleanLabel
        ? `Produto: ${cleanLabel} (clique para editar)`
        : 'Clique para escrever o produto deste item';

      marker.addEventListener('click', (e) => {
        e.stopPropagation();
        focusMarkerInput(modIndex, shelfIndex);
      });

      fixtureEl.appendChild(marker);
      modEl.appendChild(fixtureEl);
    });

    const baseEl = document.createElement('div');
    baseEl.className = 'gondola-base';
    baseEl.textContent = 'BASE (0 - 20 cm)';
    modEl.appendChild(baseEl);

    gondolaContainer.appendChild(modEl);
  });

  const count = state.modules.length;
  moduleCountDisplay.textContent = count;
  totalLengthDisplay.textContent = `${count},00 m`;
  btnRemoveModule.disabled = count <= 1;
  gondolaHeightSelect.value = String(state.gondolaHeightCm);
  activeProjectLabel.textContent = `Projeto: ${state.projectName}`;
  syncZoomBoxSize();
}

function renderSidebar() {
  const currentModule = state.modules[state.selectedModuleIndex];
  selectedModuleNumber.textContent = state.selectedModuleIndex + 1;
  shelfCountDisplay.textContent = currentModule.shelves.length;

  const indexedShelves = currentModule.shelves
    .map((shelf, originalIndex) => ({ shelf, originalIndex }))
    .sort((a, b) => b.shelf.heightCm - a.shelf.heightCm);

  shelvesList.innerHTML = '';

  if (indexedShelves.length === 0) {
    shelvesList.innerHTML = `<p class="helper-text">Nenhum item aéreo neste módulo (apenas a base).</p>`;
    return;
  }

  indexedShelves.forEach((item, displayIdx) => {
    const { shelf, originalIndex } = item;
    const currentType = normalizeType(shelf.type);
    const card = document.createElement('div');
    card.className = 'shelf-item-card';

    const maxH = getMaxShelfHeight();

    card.innerHTML = `
      <div class="shelf-item-top">
        <span>Nível ${indexedShelves.length - displayIdx}</span>
        <button class="btn btn-danger" style="padding: 2px 8px; font-size: 0.75rem;" data-remove="${originalIndex}">
          Remover
        </button>
      </div>

      <div class="type-row">
        <label for="type-${originalIndex}">Tipo de expositor</label>
        <select id="type-${originalIndex}" class="type-select" data-type="${originalIndex}">
          <option value="shelf" ${currentType === 'shelf' ? 'selected' : ''}>Prateleira</option>
          <option value="basket" ${currentType === 'basket' ? 'selected' : ''}>Cesto (itens soltos)</option>
          <option value="rack" ${currentType === 'rack' ? 'selected' : ''}>Gancheira (ganchos / pendurar)</option>
        </select>
      </div>

      <div class="marker-field">
        <label for="marker-${originalIndex}">Marcador de produto</label>
        <input
          id="marker-${originalIndex}"
          type="text"
          class="marker-input"
          placeholder="Ex.: Sabão em pó, Palha de aço, Rodos..."
          maxlength="40"
          value="${escapeHtml(shelf.label)}"
          data-marker="${originalIndex}"
        />
      </div>

      <div class="shelf-item-controls">
        <input
          type="range"
          min="${MIN_SHELF_HEIGHT}"
          max="${maxH}"
          step="5"
          value="${shelf.heightCm}"
          data-slider="${originalIndex}"
        />
        <input
          type="number"
          min="${MIN_SHELF_HEIGHT}"
          max="${maxH}"
          step="5"
          value="${shelf.heightCm}"
          data-input="${originalIndex}"
        />
      </div>
    `;

    card.querySelector('[data-remove]').addEventListener('click', () => {
      currentModule.shelves.splice(originalIndex, 1);
      updateUI();
    });

    card.querySelector('[data-type]').addEventListener('change', (e) => {
      currentModule.shelves[originalIndex].type = normalizeType(e.target.value);
      updateUI();
    });

    const markerInput = card.querySelector('[data-marker]');
    markerInput.addEventListener('input', (e) => {
      currentModule.shelves[originalIndex].label = e.target.value;
      renderGondola();
      persistDraft();
    });

    const slider = card.querySelector('[data-slider]');
    const numInput = card.querySelector('[data-input]');

    slider.addEventListener('input', (e) => {
      const newVal = Number(e.target.value);
      currentModule.shelves[originalIndex].heightCm = newVal;
      numInput.value = newVal;
      renderGondola();
      persistDraft();
    });

    slider.addEventListener('change', () => {
      renderSidebar();
    });

    numInput.addEventListener('change', (e) => {
      let newVal = Number(e.target.value);
      if (newVal < MIN_SHELF_HEIGHT) newVal = MIN_SHELF_HEIGHT;
      if (newVal > maxH) newVal = maxH;
      currentModule.shelves[originalIndex].heightCm = newVal;
      updateUI();
    });

    shelvesList.appendChild(card);
  });
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function updateUI(shouldPersist = true) {
  document.body.classList.toggle('focus-mode', Boolean(state.focusMode));
  focusFloatingBar.classList.toggle('hidden', !state.focusMode);
  renderRuler();
  renderGondola();
  renderSidebar();
  if (shouldPersist) {
    persistDraft();
  }
}

// --- Eventos de Zoom, Foco e Exportação de Imagem ---
btnZoomOut.addEventListener('click', () => setZoom(state.zoom - ZOOM_STEP));
btnZoomIn.addEventListener('click', () => setZoom(state.zoom + ZOOM_STEP));
btnZoomFit.addEventListener('click', () => fitGondolaToScreen());

btnFocusZoomOut.addEventListener('click', () => setZoom(state.zoom - ZOOM_STEP));
btnFocusZoomIn.addEventListener('click', () => setZoom(state.zoom + ZOOM_STEP));
btnFocusZoomFit.addEventListener('click', () => fitGondolaToScreen());

zoomDisplay.style.cursor = 'pointer';
zoomDisplay.title = 'Clique para voltar a 100%';
zoomDisplay.addEventListener('click', () => setZoom(1));

focusZoomDisplay.style.cursor = 'pointer';
focusZoomDisplay.title = 'Clique para voltar a 100%';
focusZoomDisplay.addEventListener('click', () => setZoom(1));

btnToggleFocus.addEventListener('click', () => setFocusMode(true));
btnRestoreControls.addEventListener('click', () => setFocusMode(false));

btnExportImage.addEventListener('click', exportGondolaAsImage);
btnFocusExportImage.addEventListener('click', exportGondolaAsImage);

window.addEventListener('resize', () => {
  syncZoomBoxSize();
});

// --- Outros Eventos ---
themeSelect.addEventListener('change', (e) => applyTheme(e.target.value));

btnQuickSave.addEventListener('click', () => {
  if (state.projectName === 'Novo Layout') {
    openModal();
  } else {
    saveCurrentAsProject(state.projectName);
  }
});

btnOpenProjectsModal.addEventListener('click', openModal);
btnCloseModal.addEventListener('click', closeModal);

projectsModal.addEventListener('click', (e) => {
  if (e.target === projectsModal) closeModal();
});

btnSaveNamedProject.addEventListener('click', () => {
  saveCurrentAsProject(projectNameInput.value);
});

projectNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    saveCurrentAsProject(projectNameInput.value);
  }
});

btnNewBlankProject.addEventListener('click', () => {
  const currentZoom = state.zoom;
  const currentFocus = state.focusMode;
  state = createDefaultState();
  state.zoom = currentZoom;
  state.focusMode = currentFocus;
  state.projectName = 'Novo Layout';
  state.modules.forEach((m) => m.shelves.forEach((s) => (s.label = '')));
  updateUI();
  closeModal();
});

btnExportJson.addEventListener('click', () => {
  const payload = JSON.stringify(sanitizeProjectData(state), null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (state.projectName || 'gondola').toLowerCase().replace(/[^a-z0-9-_]+/gi, '-');
  a.href = url;
  a.download = `${safeName}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

importJsonInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(String(ev.target?.result || ''));
      state = sanitizeProjectData(parsed);
      updateUI();
      closeModal();
    } catch {
      alert('Arquivo JSON inválido.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

btnAddModule.addEventListener('click', () => {
  const lastModule = state.modules[state.modules.length - 1];
  const newShelves = lastModule
    ? lastModule.shelves.map((s) => ({ type: normalizeType(s.type), heightCm: s.heightCm, label: '' }))
    : [{ type: 'shelf', heightCm: 50, label: '' }, { type: 'shelf', heightCm: 90, label: '' }];

  state.modules.push({
    id: Date.now(),
    shelves: newShelves
  });

  state.selectedModuleIndex = state.modules.length - 1;
  updateUI();
});

btnRemoveModule.addEventListener('click', () => {
  if (state.modules.length <= 1) return;
  state.modules.pop();
  if (state.selectedModuleIndex >= state.modules.length) {
    state.selectedModuleIndex = state.modules.length - 1;
  }
  updateUI();
});

btnAddShelf.addEventListener('click', () => {
  const currentModule = state.modules[state.selectedModuleIndex];
  const maxH = getMaxShelfHeight();

  let suggestedHeight = 45;
  const sorted = [...currentModule.shelves].map((s) => s.heightCm).sort((a, b) => a - b);

  for (let h = MIN_SHELF_HEIGHT; h <= maxH; h += 20) {
    const tooClose = sorted.some((existing) => Math.abs(existing - h) < 18);
    if (!tooClose) {
      suggestedHeight = h;
      break;
    }
  }

  currentModule.shelves.push({ type: 'shelf', heightCm: suggestedHeight, label: '' });
  updateUI();
});

btnApplyAll.addEventListener('click', () => {
  const templateShelves = cloneShelves(state.modules[state.selectedModuleIndex].shelves);
  state.modules.forEach((mod) => {
    mod.shelves = cloneShelves(templateShelves);
  });
  updateUI();
});

gondolaHeightSelect.addEventListener('change', (e) => {
  state.gondolaHeightCm = Number(e.target.value);
  const maxH = getMaxShelfHeight();

  state.modules.forEach((mod) => {
    mod.shelves.forEach((shelf) => {
      if (shelf.heightCm > maxH) shelf.heightCm = maxH;
    });
  });

  updateUI();
});

// Inicialização
initTheme();
updateUI();