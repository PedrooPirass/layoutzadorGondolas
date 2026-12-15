const STORAGE_KEYS = {
  THEME: 'gondola_sim_theme_v1',
  DRAFT: 'gondola_sim_draft_v2',
  PROJECTS: 'gondola_sim_projects_v2'
};

const VALID_TYPES = ['shelf', 'basket', 'rack'];
const MIN_ZOOM = 0.25; // Permite diminuir bem além do padrão (até 25%)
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

// --- Eventos de Zoom e Foco ---
btnZoomOut.addEventListener('click', () => setZoom(state.zoom - ZOOM_STEP));
btnZoomIn.addEventListener('click', () => setZoom(state.zoom + ZOOM_STEP));
btnZoomFit.addEventListener('click', () => fitGondolaToScreen());

btnFocusZoomOut.addEventListener('click', () => setZoom(state.zoom - ZOOM_STEP));
btnFocusZoomIn.addEventListener('click', () => setZoom(state.zoom + ZOOM_STEP));
btnFocusZoomFit.addEventListener('click', () => fitGondolaToScreen());

// Clicar na porcentagem do zoom restaura para 100%
zoomDisplay.style.cursor = 'pointer';
zoomDisplay.title = 'Clique para voltar a 100%';
zoomDisplay.addEventListener('click', () => setZoom(1));

focusZoomDisplay.style.cursor = 'pointer';
focusZoomDisplay.title = 'Clique para voltar a 100%';
focusZoomDisplay.addEventListener('click', () => setZoom(1));

btnToggleFocus.addEventListener('click', () => setFocusMode(true));
btnRestoreControls.addEventListener('click', () => setFocusMode(false));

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