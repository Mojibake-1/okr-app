// ============================================================
// OKR App - Main Application Logic
// ============================================================

// === Storage Utility ===
const STORAGE_KEY = 'okr_app_data';

function getDefaultData() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const weekNum = getWeekNumber(now);

  return {
    user: { name: '李元昊', avatar: '' },
    currentPeriodType: 'month', // week, month, quarter, year
    currentPeriodKey: `${year}-${String(month).padStart(2, '0')}`,
    periods: {},
    settings: {}
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to load data:', e);
  }
  return getDefaultData();
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save data:', e);
  }
}

function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

// === Period Helpers ===
function getPeriodLabel(type, key) {
  switch (type) {
    case 'week': {
      const parts = key.split('-W');
      return `${parts[0]} 年 W${parts[1]}`;
    }
    case 'month': {
      const parts = key.split('-');
      return `${parts[0]} 年 ${parseInt(parts[1])} 月`;
    }
    case 'quarter': {
      const parts = key.split('-Q');
      return `${parts[0]} Q${parts[1]}`;
    }
    case 'year': {
      return `${key} 年度 OKR`;
    }
    default:
      return key;
  }
}

function getCurrentPeriodKey(type) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  switch (type) {
    case 'week':
      return `${year}-W${String(getWeekNumber(now)).padStart(2, '0')}`;
    case 'month':
      return `${year}-${String(month).padStart(2, '0')}`;
    case 'quarter':
      return `${year}-Q${Math.ceil(month / 3)}`;
    case 'year':
      return `${year}`;
    default:
      return `${year}-${String(month).padStart(2, '0')}`;
  }
}

function getAdjacentPeriodKey(type, key, delta) {
  switch (type) {
    case 'week': {
      const parts = key.split('-W');
      let year = parseInt(parts[0]);
      let week = parseInt(parts[1]) + delta;
      if (week < 1) { year--; week = 52; }
      if (week > 52) { year++; week = 1; }
      return `${year}-W${String(week).padStart(2, '0')}`;
    }
    case 'month': {
      const parts = key.split('-');
      let year = parseInt(parts[0]);
      let month = parseInt(parts[1]) + delta;
      if (month < 1) { year--; month = 12; }
      if (month > 12) { year++; month = 1; }
      return `${year}-${String(month).padStart(2, '0')}`;
    }
    case 'quarter': {
      const parts = key.split('-Q');
      let year = parseInt(parts[0]);
      let q = parseInt(parts[1]) + delta;
      if (q < 1) { year--; q = 4; }
      if (q > 4) { year++; q = 1; }
      return `${year}-Q${q}`;
    }
    case 'year': {
      return `${parseInt(key) + delta}`;
    }
    default:
      return key;
  }
}

function getPeriodTabs(type, key) {
  // Return current + year tab
  const currentLabel = getPeriodLabel(type, key);
  const now = new Date();
  const yearKey = `${now.getFullYear()}`;
  const yearLabel = `${now.getFullYear()} 年度 OKR`;

  if (type === 'year') {
    return [{ key, label: currentLabel, type, active: true }];
  }

  return [
    { key, label: currentLabel, type, active: true },
    { key: yearKey, label: yearLabel, type: 'year', active: false }
  ];
}

// === App State ===
let appData = loadData();
let activePopover = null;

// === Render Functions ===
function renderSidebar() {
  const container = document.getElementById('sidebarUserList');
  const avatarSvg = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='16' fill='%233370FF'/><text x='16' y='21' text-anchor='middle' fill='white' font-size='14' font-weight='600'>${encodeURIComponent(appData.user.name[0])}</text></svg>`;

  container.innerHTML = `
    <div class="sidebar-user-item active">
      <div class="user-avatar">
        <img src="${avatarSvg}" alt="avatar" />
      </div>
      <span class="user-name">${appData.user.name}</span>
    </div>
  `;
}

function renderPeriodSelector() {
  const container = document.getElementById('periodTabs');
  const tabs = getPeriodTabs(appData.currentPeriodType, appData.currentPeriodKey);

  container.innerHTML = tabs.map(tab => `
    <button class="period-tab ${tab.active ? 'active' : ''}" 
            data-key="${tab.key}" data-type="${tab.type}">
      ${tab.label}
    </button>
  `).join('');

  // Attach click events
  container.querySelectorAll('.period-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const type = btn.dataset.type;
      appData.currentPeriodType = type;
      appData.currentPeriodKey = key;
      saveData(appData);
      renderAll();
    });
  });
}

function getObjectives() {
  const periodKey = appData.currentPeriodKey;
  if (!appData.periods[periodKey]) {
    appData.periods[periodKey] = { objectives: [] };
  }
  return appData.periods[periodKey].objectives;
}

function renderOKRList() {
  const container = document.getElementById('okrList');
  const objectives = getObjectives();

  if (objectives.length === 0) {
    container.innerHTML = `
      <div class="okr-empty">
        <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
          <rect x="25" y="15" width="70" height="55" rx="6" fill="#F0F4FF" stroke="#C9CDD4" stroke-width="1.5"/>
          <circle cx="60" cy="35" r="10" fill="#E1EAFF" stroke="#3370FF" stroke-width="1.5"/>
          <line x1="40" y1="55" x2="80" y2="55" stroke="#DEE0E3" stroke-width="2" stroke-linecap="round"/>
          <line x1="45" y1="62" x2="75" y2="62" stroke="#DEE0E3" stroke-width="2" stroke-linecap="round"/>
          <path d="M55 28 L58 31 L65 24" stroke="#3370FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        </svg>
        <span class="okr-empty-text">暂无内容</span>
      </div>
    `;
    return;
  }

  container.innerHTML = objectives.map((obj, idx) => renderOKRCard(obj, idx)).join('');
  attachOKRCardEvents();
}

function renderOKRCard(obj, idx) {
  const oNum = idx + 1;
  const totalWeight = obj.keyResults.reduce((sum, kr) => sum + (kr.weight || 0), 0);
  const objProgress = obj.keyResults.length > 0
    ? Math.round(obj.keyResults.reduce((sum, kr) => sum + (kr.progress || 0) * (kr.weight || 0) / 100, 0))
    : 0;

  const statusText = obj.status === 'published' ? '已保存' : '草稿';

  return `
    <div class="okr-card ${obj.status === 'draft' ? 'editing' : ''}" data-obj-id="${obj.id}">
      <div class="okr-card-header">
        <div class="okr-add-align">+ 添加对齐</div>
        <div class="objective-row">
          <span class="objective-badge">O${oNum}</span>
          <input type="text" class="objective-title" 
                 value="${escapeHtml(obj.title)}" 
                 placeholder="添加 Objective：描述你想达到的状态..."
                 data-obj-id="${obj.id}" />
          <div class="objective-meta">
            <div class="meta-column">
              <span class="meta-label">进度</span>
              <span class="meta-value obj-progress" data-obj-id="${obj.id}">${objProgress > 0 ? objProgress + '%' : '暂无'}</span>
            </div>
            <div class="meta-column">
              <span class="meta-label">权重</span>
              <span class="meta-value">100%</span>
            </div>
          </div>
          <button class="objective-delete-btn" data-obj-id="${obj.id}" title="删除 Objective">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <line x1="3" y1="3" x2="11" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              <line x1="11" y1="3" x2="3" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="kr-list">
        ${obj.keyResults.map((kr, krIdx) => renderKRRow(kr, krIdx, obj.id)).join('')}
      </div>
      <button class="add-kr-btn" data-obj-id="${obj.id}">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <line x1="6" y1="1" x2="6" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <line x1="1" y1="6" x2="11" y2="6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        添加 Key Result
      </button>
      <div class="okr-card-footer">
        <button class="btn-primary btn-publish" data-obj-id="${obj.id}">发布</button>
        <button class="btn-outlined btn-cancel-edit" data-obj-id="${obj.id}">取消</button>
        <button class="btn-icon" title="权限设置">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <rect x="3" y="6" width="8" height="6" rx="1.5" stroke="#646A73" stroke-width="1.2" fill="none"/>
            <path d="M5 6V4.5C5 3.12 6.12 2 7.5 2v0C8.88 2 10 3.12 10 4.5V6" stroke="#646A73" stroke-width="1.2" fill="none" stroke-linecap="round"/>
          </svg>
        </button>
        <span class="save-status">${statusText}</span>
      </div>
    </div>
  `;
}

function renderKRRow(kr, krIdx, objId) {
  const krNum = krIdx + 1;
  const progressText = kr.progress > 0 ? `${kr.progress}%` : '暂无';
  const progressWidth = kr.progress || 0;

  return `
    <div class="kr-row" data-kr-id="${kr.id}" data-obj-id="${objId}">
      <span class="kr-badge">KR${krNum}</span>
      <input type="text" class="kr-title"
             value="${escapeHtml(kr.title)}"
             placeholder="你的 Key Result 能被数字衡量吗？如可以，请填入起始值和目标值"
             data-kr-id="${kr.id}" data-obj-id="${objId}" />
      <div class="kr-meta">
        <div class="progress-display" data-kr-id="${kr.id}" data-obj-id="${objId}" title="点击设置进度">
          <div class="progress-bar-mini">
            <div class="progress-bar-mini-fill" style="width: ${progressWidth}%"></div>
          </div>
          <span class="kr-progress">${progressText}</span>
        </div>
        <input type="text" class="kr-weight-input"
               value="${kr.weight ? kr.weight.toFixed(1) + '%' : '0%'}"
               data-kr-id="${kr.id}" data-obj-id="${objId}" />
      </div>
      <button class="kr-delete-btn" data-kr-id="${kr.id}" data-obj-id="${objId}" title="删除">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <line x1="10" y1="2" x2="2" y2="10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
  `;
}

function attachOKRCardEvents() {
  // Objective title change
  document.querySelectorAll('.objective-title').forEach(input => {
    input.addEventListener('change', (e) => {
      const objId = e.target.dataset.objId;
      const obj = findObjective(objId);
      if (obj) {
        obj.title = e.target.value;
        obj.status = 'draft';
        saveData(appData);
        renderOKRList();
      }
    });
  });

  // KR title change
  document.querySelectorAll('.kr-title').forEach(input => {
    input.addEventListener('change', (e) => {
      const objId = e.target.dataset.objId;
      const krId = e.target.dataset.krId;
      const kr = findKR(objId, krId);
      if (kr) {
        kr.title = e.target.value;
        const obj = findObjective(objId);
        if (obj) obj.status = 'draft';
        saveData(appData);
      }
    });
  });

  // KR weight change
  document.querySelectorAll('.kr-weight-input').forEach(input => {
    input.addEventListener('focus', (e) => {
      const val = parseFloat(e.target.value);
      e.target.value = isNaN(val) ? '' : val.toFixed(1);
      e.target.select();
    });
    input.addEventListener('blur', (e) => {
      const objId = e.target.dataset.objId;
      const krId = e.target.dataset.krId;
      const kr = findKR(objId, krId);
      if (kr) {
        let val = parseFloat(e.target.value);
        if (isNaN(val) || val < 0) val = 0;
        if (val > 100) val = 100;
        kr.weight = val;
        saveData(appData);
        renderOKRList();
      }
    });
  });

  // Add KR buttons
  document.querySelectorAll('.add-kr-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const objId = btn.dataset.objId;
      addKR(objId);
    });
  });

  // Publish buttons
  document.querySelectorAll('.btn-publish').forEach(btn => {
    btn.addEventListener('click', () => {
      const objId = btn.dataset.objId;
      const obj = findObjective(objId);
      if (obj) {
        obj.status = 'published';
        saveData(appData);
        renderOKRList();
      }
    });
  });

  // Cancel edit buttons
  document.querySelectorAll('.btn-cancel-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const objId = btn.dataset.objId;
      const obj = findObjective(objId);
      if (obj) {
        obj.status = 'published';
        saveData(appData);
        renderOKRList();
      }
    });
  });

  // Delete objective buttons
  document.querySelectorAll('.objective-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const objId = btn.dataset.objId;
      if (confirm('确定要删除该 Objective 及其所有 Key Results 吗？')) {
        deleteObjective(objId);
      }
    });
  });

  // Delete KR buttons
  document.querySelectorAll('.kr-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const objId = btn.dataset.objId;
      const krId = btn.dataset.krId;
      deleteKR(objId, krId);
    });
  });

  // Progress click
  document.querySelectorAll('.progress-display').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      showProgressPopover(el);
    });
  });
}

// === CRUD Operations ===
function addObjective(title = '', keyResults = []) {
  const objectives = getObjectives();
  const newObj = {
    id: generateId(),
    title: title,
    weight: 100,
    progress: 0,
    status: 'draft',
    keyResults: keyResults.length > 0 ? keyResults : []
  };
  objectives.push(newObj);
  saveData(appData);
  renderOKRList();

  // Focus on new objective title
  setTimeout(() => {
    const input = document.querySelector(`.objective-title[data-obj-id="${newObj.id}"]`);
    if (input) input.focus();
  }, 50);
}

function addKR(objId) {
  const obj = findObjective(objId);
  if (!obj) return;

  const newKR = {
    id: generateId(),
    title: '',
    weight: 0,
    progress: 0
  };
  obj.keyResults.push(newKR);

  // Redistribute weights equally
  redistributeWeights(obj);

  obj.status = 'draft';
  saveData(appData);
  renderOKRList();

  // Focus on new KR title
  setTimeout(() => {
    const input = document.querySelector(`.kr-title[data-kr-id="${newKR.id}"]`);
    if (input) input.focus();
  }, 50);
}

function deleteObjective(objId) {
  const objectives = getObjectives();
  const idx = objectives.findIndex(o => o.id === objId);
  if (idx !== -1) {
    objectives.splice(idx, 1);
    saveData(appData);
    renderOKRList();
  }
}

function deleteKR(objId, krId) {
  const obj = findObjective(objId);
  if (!obj) return;

  const idx = obj.keyResults.findIndex(kr => kr.id === krId);
  if (idx !== -1) {
    obj.keyResults.splice(idx, 1);
    redistributeWeights(obj);
    obj.status = 'draft';
    saveData(appData);
    renderOKRList();
  }
}

function redistributeWeights(obj) {
  const count = obj.keyResults.length;
  if (count === 0) return;
  const weight = parseFloat((100 / count).toFixed(1));
  obj.keyResults.forEach(kr => {
    kr.weight = weight;
  });
}

function findObjective(objId) {
  const objectives = getObjectives();
  return objectives.find(o => o.id === objId);
}

function findKR(objId, krId) {
  const obj = findObjective(objId);
  if (!obj) return null;
  return obj.keyResults.find(kr => kr.id === krId);
}

// === Progress Popover ===
function showProgressPopover(element) {
  closePopover();

  const objId = element.dataset.objId;
  const krId = element.dataset.krId;
  const kr = findKR(objId, krId);
  if (!kr) return;

  const rect = element.getBoundingClientRect();
  const popover = document.createElement('div');
  popover.className = 'progress-popover';
  popover.style.top = `${rect.bottom + 8}px`;
  popover.style.left = `${rect.left - 60}px`;
  popover.innerHTML = `
    <input type="range" min="0" max="100" value="${kr.progress || 0}" />
    <span class="progress-value">${kr.progress || 0}%</span>
  `;

  document.body.appendChild(popover);
  activePopover = popover;

  const rangeInput = popover.querySelector('input[type="range"]');
  const valueSpan = popover.querySelector('.progress-value');

  rangeInput.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    valueSpan.textContent = `${val}%`;
    kr.progress = val;
    saveData(appData);
    // Update the mini progress bar
    const fill = element.querySelector('.progress-bar-mini-fill');
    const text = element.querySelector('.kr-progress');
    if (fill) fill.style.width = `${val}%`;
    if (text) text.textContent = val > 0 ? `${val}%` : '暂无';
    // Update objective progress
    const obj = findObjective(objId);
    if (obj) {
      const objProgressEl = document.querySelector(`.obj-progress[data-obj-id="${objId}"]`);
      if (objProgressEl) {
        const objProgress = Math.round(obj.keyResults.reduce((sum, k) => sum + (k.progress || 0) * (k.weight || 0) / 100, 0));
        objProgressEl.textContent = objProgress > 0 ? `${objProgress}%` : '暂无';
      }
    }
  });

  // Close on outside click
  setTimeout(() => {
    document.addEventListener('click', handlePopoverClose);
  }, 10);
}

function handlePopoverClose(e) {
  if (activePopover && !activePopover.contains(e.target)) {
    closePopover();
  }
}

function closePopover() {
  if (activePopover) {
    activePopover.remove();
    activePopover = null;
    document.removeEventListener('click', handlePopoverClose);
  }
}

// === Period Navigation ===
function setupPeriodNavigation() {
  document.getElementById('periodPrev').addEventListener('click', () => {
    appData.currentPeriodKey = getAdjacentPeriodKey(appData.currentPeriodType, appData.currentPeriodKey, -1);
    saveData(appData);
    renderAll();
  });

  document.getElementById('periodNext').addEventListener('click', () => {
    appData.currentPeriodKey = getAdjacentPeriodKey(appData.currentPeriodType, appData.currentPeriodKey, 1);
    saveData(appData);
    renderAll();
  });
}

// === Period Type Dropdown ===
function setupPeriodTypeDropdown() {
  const btn = document.getElementById('periodTypeBtn');
  const dropdown = document.getElementById('periodTypeDropdown');

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (dropdown.classList.contains('hidden')) {
      const rect = btn.getBoundingClientRect();
      dropdown.style.top = `${rect.bottom + 4}px`;
      dropdown.style.left = `${rect.right - 140}px`;
      dropdown.classList.remove('hidden');
      // Mark active
      dropdown.querySelectorAll('.dropdown-item').forEach(item => {
        item.classList.toggle('active', item.dataset.type === appData.currentPeriodType);
      });
    } else {
      dropdown.classList.add('hidden');
    }
  });

  dropdown.querySelectorAll('.dropdown-item').forEach(item => {
    item.addEventListener('click', () => {
      const newType = item.dataset.type;
      appData.currentPeriodType = newType;
      appData.currentPeriodKey = getCurrentPeriodKey(newType);
      saveData(appData);
      dropdown.classList.add('hidden');
      renderAll();
    });
  });

  document.addEventListener('click', () => {
    dropdown.classList.add('hidden');
  });
}

// === Sidebar Collapse ===
function setupSidebarCollapse() {
  const btn = document.getElementById('sidebarCollapseBtn');
  const sidebar = document.getElementById('sidebar');

  btn.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    btn.classList.toggle('collapsed');

    if (sidebar.classList.contains('collapsed')) {
      btn.style.left = '0';
    } else {
      btn.style.left = `${parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width')) - 1}px`;
    }
  });
}

// === Bottom Actions ===
function setupBottomActions() {
  // Add Objective
  document.getElementById('addObjectiveBtn').addEventListener('click', () => {
    addObjective();
  });

  // Import Modal
  document.getElementById('importBtn').addEventListener('click', () => {
    showImportModal();
  });

  // Batch Paste Modal
  document.getElementById('batchPasteBtn').addEventListener('click', () => {
    document.getElementById('batchPasteModal').classList.remove('hidden');
  });
}

// === Import Modal ===
function showImportModal() {
  const modal = document.getElementById('importModal');
  const select = document.getElementById('importPeriodSelect');
  const body = document.getElementById('importModalBody');

  // Populate period options
  const periods = Object.keys(appData.periods).filter(k => k !== appData.currentPeriodKey);
  select.innerHTML = periods.length > 0
    ? periods.map(k => `<option value="${k}">周期：${k}</option>`).join('')
    : '<option value="">无可用周期</option>';

  // Show objectives for selected period
  renderImportItems(select.value);

  select.addEventListener('change', () => {
    renderImportItems(select.value);
  });

  modal.classList.remove('hidden');
}

function renderImportItems(periodKey) {
  const body = document.getElementById('importModalBody');
  if (!periodKey || !appData.periods[periodKey] || appData.periods[periodKey].objectives.length === 0) {
    body.innerHTML = `
      <div class="modal-empty">
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
          <rect x="15" y="20" width="50" height="40" rx="4" stroke="#C9CDD4" stroke-width="2" fill="#F5F6F7"/>
          <line x1="25" y1="35" x2="55" y2="35" stroke="#DEE0E3" stroke-width="2" stroke-linecap="round"/>
          <line x1="25" y1="42" x2="45" y2="42" stroke="#DEE0E3" stroke-width="2" stroke-linecap="round"/>
          <line x1="25" y1="49" x2="50" y2="49" stroke="#DEE0E3" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span class="modal-empty-text">暂无内容</span>
      </div>
    `;
    return;
  }

  const objectives = appData.periods[periodKey].objectives;
  body.innerHTML = objectives.map(obj => `
    <div class="import-item">
      <input type="checkbox" data-obj-id="${obj.id}" class="import-checkbox" />
      <div class="import-item-content">
        <div class="import-item-title">${escapeHtml(obj.title)}</div>
        ${obj.keyResults.map(kr => `
          <div class="import-item-kr">· ${escapeHtml(kr.title)}</div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

function setupImportModal() {
  // Close
  document.getElementById('importModalClose').addEventListener('click', () => {
    document.getElementById('importModal').classList.add('hidden');
  });
  document.getElementById('importCancelBtn').addEventListener('click', () => {
    document.getElementById('importModal').classList.add('hidden');
  });

  // Select all
  document.getElementById('importSelectAll').addEventListener('change', (e) => {
    document.querySelectorAll('.import-checkbox').forEach(cb => {
      cb.checked = e.target.checked;
    });
  });

  // Confirm
  document.getElementById('importConfirmBtn').addEventListener('click', () => {
    const select = document.getElementById('importPeriodSelect');
    const periodKey = select.value;
    if (!periodKey || !appData.periods[periodKey]) {
      document.getElementById('importModal').classList.add('hidden');
      return;
    }

    const checkedIds = Array.from(document.querySelectorAll('.import-checkbox:checked'))
      .map(cb => cb.dataset.objId);

    if (checkedIds.length === 0) {
      document.getElementById('importModal').classList.add('hidden');
      return;
    }

    const sourceObjs = appData.periods[periodKey].objectives
      .filter(o => checkedIds.includes(o.id));

    sourceObjs.forEach(srcObj => {
      addObjective(srcObj.title, srcObj.keyResults.map(kr => ({
        id: generateId(),
        title: kr.title,
        weight: kr.weight,
        progress: 0
      })));
    });

    document.getElementById('importModal').classList.add('hidden');
  });

  // Click overlay to close
  document.getElementById('importModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('importModal')) {
      document.getElementById('importModal').classList.add('hidden');
    }
  });
}

// === Batch Paste Modal ===
function setupBatchPasteModal() {
  document.getElementById('batchPasteModalClose').addEventListener('click', () => {
    document.getElementById('batchPasteModal').classList.add('hidden');
  });
  document.getElementById('batchPasteCancelBtn').addEventListener('click', () => {
    document.getElementById('batchPasteModal').classList.add('hidden');
  });

  document.getElementById('batchPasteConfirmBtn').addEventListener('click', () => {
    const text = document.getElementById('batchPasteTextarea').value.trim();
    if (!text) {
      document.getElementById('batchPasteModal').classList.add('hidden');
      return;
    }

    parseBatchPaste(text);
    document.getElementById('batchPasteTextarea').value = '';
    document.getElementById('batchPasteModal').classList.add('hidden');
  });

  document.getElementById('batchPasteModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('batchPasteModal')) {
      document.getElementById('batchPasteModal').classList.add('hidden');
    }
  });
}

function parseBatchPaste(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  let currentObj = null;

  for (const line of lines) {
    // Match O or Objective patterns
    const oMatch = line.match(/^O\d*[\s.:：]+(.+)/i);
    if (oMatch) {
      if (currentObj) {
        redistributeWeights(currentObj);
        const objectives = getObjectives();
        objectives.push(currentObj);
      }
      currentObj = {
        id: generateId(),
        title: oMatch[1].trim(),
        weight: 100,
        progress: 0,
        status: 'draft',
        keyResults: []
      };
      continue;
    }

    // Match KR patterns
    const krMatch = line.match(/^KR\d*[\s.:：]+(.+)/i);
    if (krMatch && currentObj) {
      currentObj.keyResults.push({
        id: generateId(),
        title: krMatch[1].trim(),
        weight: 0,
        progress: 0
      });
    }
  }

  // Push the last objective
  if (currentObj) {
    redistributeWeights(currentObj);
    const objectives = getObjectives();
    objectives.push(currentObj);
  }

  saveData(appData);
  renderOKRList();
}

// === Header Tabs ===
function setupHeaderTabs() {
  document.querySelectorAll('.header-nav-item').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.header-nav-item').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });
}

// === Utility ===
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// === Render All ===
function renderAll() {
  renderSidebar();
  renderPeriodSelector();
  renderOKRList();
}

// === Initialize ===
function init() {
  renderAll();
  setupPeriodNavigation();
  setupPeriodTypeDropdown();
  setupSidebarCollapse();
  setupBottomActions();
  setupImportModal();
  setupBatchPasteModal();
  setupHeaderTabs();
}

// Start app
init();
