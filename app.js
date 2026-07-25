'use strict';

// ============================================================
//  AliveNPCs EC Pack Creator - client-side generator
//  Builds a valid no-DLL AliveNPCs EC pack and zips it.
// ============================================================

const STARD_MODS_HINT = 'Extract inside Stardew Valley/Mods/. The folder must be at Mods/[EC] AliveNpcs <ModeName>/.';
const ALIVE_MIN_VERSION = '1.4.0';

// ---- DOM helpers ----
const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const setText = (node, txt) => { node.textContent = txt; };

// ---- pascal / slug helpers ----
function toPascalCase(s) {
  if (!s) return '';
  return s.replace(/[^a-zA-Z0-9]+/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}
function toSnakeCase(s) {
  if (!s) return '';
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
function escapeJson(s) {
  if (typeof s !== 'string') return s;
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '').replace(/\t/g, '\\t');
}

// ============================================================
//  Tab navigation
// ============================================================
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

function activateTab(tabId) {
  tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  tabPanels.forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabId));
  if (tabId === 'export') renderExport();
  if (tabId === 'i18n') renderTranslations();
  if (tabId === 'basic') updateDerived();
}
tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.tab)));

// ============================================================
//  State - actions & locales
// ============================================================
let actions = [];  // array of action objects

function readActionFromDom(node) {
  return {
    id: node.dataset.actionId,
    actionName: node.querySelector('.a-name').value,
    actionSlug: node.querySelector('.a-slug').value,
    label: node.querySelector('.a-label').value,
    tooltip: node.querySelector('.a-tooltip').value,
    promptText: node.querySelector('.a-prompt').value,
    maxPromptChars: parseInt(node.querySelector('.a-maxchars').value) || 2200,
    contextScopes: Array.from(node.querySelectorAll('.a-scopes input:checked')).map(cb => cb.value),
    availabilityEnabled: node.querySelector('.a-avail-enabled').checked,
    npcNames: node.querySelector('.a-npcnames').value,
    minHearts: parseInt(node.querySelector('.a-minhearts').value) || 0,
    timeFrom: parseInt(node.querySelector('.a-timefrom').value) || 0,
    timeTo: parseInt(node.querySelector('.a-timeto').value) || 2400,
  };
}

const CONTEXT_SCOPE_OPTIONS = [
  'currentDialogue','conversationHistory','gossip','emotionalProfile',
  'storyArcs','socialDrama','worldState','playerInventory','npcSchedule','farmProgress'
];

const NPC_NAMES = [
  'Abigail','Alex','Caroline','Clint','Demetrius','Dwarf','Elliott','Emily',
  'Evelyn','George','Gus','Haley','Jas','Jodi','Kent','Krobus','Leah','Lewis',
  'Linus','Marnie','Maru','Pam','Penny','Pierre','Robin','Sam','Sandy','Sebastian',
  'Shane','Vincent','Willy','Wizard','Leo'
];

function renderActionBlock(a) {
  const node = el('div', 'action-block');
  node.dataset.actionId = a.id || ('act-' + Date.now() + '-' + Math.floor(Math.random()*999));

  const header = el('div', '', `<h3>${t('actions.fld.blockTitle', { n: '?' })}</h3>`);
  const remove = el('button', 'remove-btn', '×');
  remove.title = t('actions.fld.removeTitle');
  remove.addEventListener('click', () => {
    node.remove(); recalcActions();
  });
  header.appendChild(remove);
  node.appendChild(header);

  const grid = el('div', 'action-grid');
  grid.innerHTML = `
    <div class="field"><label>${t('actions.fld.name')}</label><input class="a-name" type="text" value="${escapeJson(a.actionName||'')}" placeholder="${tAttr('actions.fld.name.ph')}"/></div>
    <div class="field"><label>${t('actions.fld.slug')}</label><input class="a-slug" type="text" value="${escapeJson(a.actionSlug||'')}" placeholder="${tAttr('actions.fld.slug.ph')}"/></div>
    <div class="field full"><label>${t('actions.fld.label')}</label><input class="a-label" type="text" value="${escapeJson(a.label||'')}" placeholder="${tAttr('actions.fld.label.ph')}"/></div>
    <div class="field full"><label>${t('actions.fld.tooltip')}</label><input class="a-tooltip" type="text" value="${escapeJson(a.tooltip||'')}" placeholder="${tAttr('actions.fld.tooltip.ph')}"/></div>
    <div class="field full"><label>${t('actions.fld.prompt')}</label><textarea class="a-prompt" rows="6" placeholder="${tAttr('actions.fld.prompt.ph')}"></textarea></div>
    <div class="field"><label>${t('actions.fld.maxChars')}</label><input class="a-maxchars" type="number" value="${a.maxPromptChars||2200}" min="1"/></div>
    <div class="field">
      <label>${t('actions.fld.scopes')}</label>
      <div class="checkbox-row a-scopes">
        ${CONTEXT_SCOPE_OPTIONS.map(s => `<label><input type="checkbox" value="${s}" ${(a.contextScopes||[]).includes(s)?'checked':''}/> ${s}</label>`).join('')}
      </div>
    </div>
    <div class="field full">
      <label><input type="checkbox" class="a-avail-enabled" ${a.availabilityEnabled?'checked':''}/> ${t('actions.fld.avail')}</label>
    </div>
    <div class="field full a-avail-wrap" style="display:none;">
      <div class="action-grid">
        <div class="field">
          <label>${t('actions.fld.npcNames')}</label>
          <input class="a-npcnames" type="text" value="${escapeJson(a.npcNames||'')}" placeholder="${tAttr('actions.fld.npcNames.ph')}"/>
        </div>
        <div class="field">
          <label>${t('actions.fld.minHearts')}</label>
          <input class="a-minhearts" type="number" value="${a.minHearts||0}" min="0" max="14"/>
        </div>
        <div class="field">
          <label>${t('actions.fld.timeFrom')}</label>
          <input class="a-timefrom" type="number" value="${a.timeFrom||600}" min="0" max="2600" title="${tAttr('actions.fld.timeFrom.title')}"/>
        </div>
        <div class="field">
          <label>${t('actions.fld.timeTo')}</label>
          <input class="a-timeto" type="number" value="${a.timeTo||2400}" min="0" max="2600"/>
        </div>
      </div>
      <div class="checkbox-row" style="margin-top:6px;">
        <span class="hint-inline">${t('actions.fld.quickNpc')}</span>
        ${NPC_NAMES.slice(0,12).map(n => `<label><input type="checkbox" class="a-npc-quick" value="${n}"/> ${n}</label>`).join('')}
      </div>
    </div>
  `;
  node.appendChild(grid);

  // wire availability toggle
  const availEnabled = grid.querySelector('.a-avail-enabled');
  const availWrap = grid.querySelector('.a-avail-wrap');
  availEnabled.addEventListener('change', () => { availWrap.style.display = availEnabled.checked ? '' : 'none'; });
  availWrap.style.display = availEnabled.checked ? '' : 'none';

  // npc quick-pick
  availWrap.querySelectorAll('.a-npc-quick').forEach(cb => {
    cb.addEventListener('change', () => syncNpcNames(availWrap));
    cb.checked = (a.npcNames||'').split(',').map(s=>s.trim()).includes(cb.value);
  });

  node.addEventListener('input', recalcActions);
  node.addEventListener('change', recalcActions);

  return node;
}

function syncNpcNames(availWrap) {
  const checked = Array.from(availWrap.querySelectorAll('.a-npc-quick:checked')).map(cb => cb.value);
  const manual = availWrap.querySelector('.a-npcnames').value.split(',').map(s=>s.trim()).filter(s => s && !NPC_NAMES.includes(s));
  const merged = [...new Set([...checked, ...manual])];
  availWrap.querySelector('.a-npcnames').value = merged.join(', ');
  recalcActions();
}

function recalcActions() {
  actions = Array.from(document.querySelectorAll('.action-block')).map(n => readActionFromDom(n));
  refreshActionIndexes();
}
function refreshActionIndexes() {
  document.querySelectorAll('.action-block h3').forEach((h, i) => {
    h.textContent = t('actions.fld.blockTitle', { n: i + 1 });
  });
}

const actionsList = $('actionsList');
$('addActionBtn').addEventListener('click', () => {
  const a = {
    actionName: '', actionSlug: '', label: '', tooltip: '', promptText: '',
    maxPromptChars: 2200,
    contextScopes: ['currentDialogue','conversationHistory','worldState'],
    availabilityEnabled: false, npcNames: '', minHearts: 0, timeFrom: 600, timeTo: 2400
  };
  const node = renderActionBlock(a);
  actionsList.appendChild(node);
  recalcActions();
});

// ============================================================
//  Derived fields (basics tab)
// ============================================================
function getBasics() {
  const authorName = $('authorName').value.trim();
  const modeName = $('modeName').value.trim();
  const modeTitle = $('modeTitle').value.trim() || toPascalCase(modeName);
  const modeSlug = $('modeSlug').value.trim() || toSnakeCase(modeTitle || modeName);

  const pascalTitle = toPascalCase(modeTitle) || 'ModeName';
  const pascalAuthor = toPascalCase(authorName) || 'Author';
  const uniqueId = `${pascalAuthor}.AliveNpcs.EC.${pascalTitle}`;
  const modeId = `${uniqueId}/${modeTitle}`;
  const packageName = modeName ? `[EC] AliveNpcs ${modeName}` : '';
  const folderName = modeName ? `[EC] AliveNpcs - ${modeName}` : '';
  const displayKeyPrefix = `ec.${modeSlug}`;
  const dialoguePromptPath = `prompts/${modeSlug}.txt`;
  const gossipPromptPath = `prompts/${modeSlug}_gossip.txt`;
  const arcDetectionPath = `prompts/${modeSlug}_arc_detection.txt`;
  const greetingPath = `prompts/${modeSlug}_greeting.txt`;

  return {
    authorName, modeName, modeTitle, modeSlug,
    pascalAuthor, pascalTitle, uniqueId, modeId, packageName, folderName,
    displayKeyPrefix,
    packageDescription: $('packageDescription').value.trim(),
    modeDescription: $('modeDescription').value.trim(),
    modeStatus: $('modeStatus').value.trim() || 'Experimental',
    version: $('version').value.trim() || '1.0.0',
    dialoguePromptPath, gossipPromptPath, arcDetectionPath, greetingPath
  };
}

function updateDerived() {
  const b = getBasics();
  setText($('uidOut'), b.uniqueId || '—');
  setText($('modeIdOut'), b.modeId || '—');
  setText($('folderNameOut'), b.folderName || '—');
  // auto-fill slug from title if empty
  if (!$('modeSlug').value.trim() && b.modeSlug) {
    $('modeSlug').value = b.modeSlug;
  }
}

['authorName','modeName','modeTitle','modeSlug'].forEach(id =>
  $(id).addEventListener('input', () => {
    const b = getBasics();
    $('modeSlug').placeholder = b.modeSlug || toSnakeCase($('modeTitle').value || $('modeName').value);
    updateDerived();
  })
);

// ============================================================
//  Safety & scene toggles
// ============================================================
$('sceneRecordMemory').addEventListener('change', () => {
  $('sceneMemoryTextWrap').style.display = $('sceneRecordMemory').checked ? '' : 'none';
});

// ============================================================
//  Build i18n keys/values
// ============================================================
function buildI18nKeys() {
  const b = getBasics();
  const p = b.displayKeyPrefix;
  const keys = {};
  // package
  keys[`${p}.package.name`] = b.packageName;
  keys[`${p}.package.description`] = b.packageDescription;
  // mode
  keys[`${p}.mode.name`] = b.modeName;
  keys[`${p}.mode.description`] = b.modeDescription;
  keys[`${p}.mode.status`] = b.modeStatus;
  // actions
  recalcActions();
  actions.forEach(a => {
    const slug = a.actionSlug || (a.actionName ? toSnakeCase(a.actionName) : 'action');
    keys[`${p}.action.${slug}.label`] = a.label || a.actionName;
    keys[`${p}.action.${slug}.tooltip`] = a.tooltip || '';
  });
  // scene
  if ($('wantScene').checked) {
    keys[`${p}.scene.intro.title`] = $('sceneTitle').value || ('Intro: ' + b.modeName);
    keys[`${p}.scene.intro.script`] = $('sceneScript').value || '';
  }
  return { keys, prefix: p };
}

// ============================================================
//  Translation UI
// ============================================================
const translationsData = {}; // locale -> { key: value }

function renderTranslations() {
  const { keys } = buildI18nKeys();
  // sync structure into translationsData, preserving existing values
  ['default', ...selectedLocales()].forEach(loc => {
    const old = translationsData[loc] || {};
    const fresh = {};
    Object.keys(keys).forEach(k => { fresh[k] = (old[k] !== undefined ? old[k] : keys[k]); });
    translationsData[loc] = fresh;
  });

  const wrap = $('translationBuilder');
  wrap.innerHTML = '';
  selectedLocales().forEach(loc => {
    const set = translationsData[loc] || {};
    const det = el('details', 'translation-entry');
    if (loc !== 'default') det.open = false;
    const summ = el('summary', '', `<strong>${loc}</strong> · ${Object.keys(set).length} keys`);
    det.appendChild(summ);
    const tbl = el('div', 'translation-table');
    Object.keys(set).forEach(k => {
      const row = el('div', 'tr-row');
      const key = el('div', 'tr-key', k);
      const inp = document.createElement('textarea');
      inp.className = 'tr-val'; inp.rows = 1;
      inp.value = set[k]; inp.dataset.locale = loc; inp.dataset.key = k;
      inp.addEventListener('input', e => { translationsData[loc][k] = e.target.value; });
      row.appendChild(key); row.appendChild(inp); tbl.appendChild(row);
    });
    det.appendChild(tbl);
    wrap.appendChild(det);
  });
  if (selectedLocales().length === 0) {
    wrap.innerHTML = `<p class="hint">${t('i18n.noExtra')}</p>`;
  }
}

function selectedLocales() {
  const defaults = ['default'];
  const extra = Array.from(document.querySelectorAll('.locale-opt:checked')).map(cb => cb.value);
  return [...defaults, ...extra];
}
document.querySelectorAll('.locale-opt').forEach(cb => cb.addEventListener('change', () => {
  // prune dropped locales
  const all = selectedLocales();
  Object.keys(translationsData).forEach(loc => {
    if (!all.includes(loc)) delete translationsData[loc];
  });
  renderTranslations();
}));

// ============================================================
//  Build alive-npcs-ec.json
// ============================================================
function buildECPack() {
  const b = getBasics();
  const { keys } = buildI18nKeys();
  const p = b.displayKeyPrefix;

  recalcActions();

  const promptBlocks = [
    { path: b.dialoguePromptPath, maxChars: parseInt($('dialogueMaxChars').value) || 1800, target: 'dialogue' },
    { path: b.gossipPromptPath, maxChars: parseInt($('gossipMaxChars').value) || 1000, target: 'gossip' },
    { text: $('gossipInteractionText').value, maxChars: parseInt($('gossipInteractionMaxChars').value) || 700, target: 'gossip_interaction' }
  ];

  if ($('wantArcDetection').checked) {
    promptBlocks.push({ path: b.arcDetectionPath, maxChars: parseInt($('arcDetectionMaxChars').value) || 800, target: 'story_arc_detection' });
  }

  if ($('wantGreeting').checked) {
    promptBlocks.push({ path: b.greetingPath, maxChars: parseInt($('greetingMaxChars').value) || 800, target: 'greeting' });
  }

  const dialogueActions = actions.map(a => {
    const slug = a.actionSlug || (a.actionName ? toSnakeCase(a.actionName) : 'action');
    const actId = `${b.uniqueId}/${a.actionName || 'Action'}`;
    const ao = {
      id: actId,
      labelKey: `${p}.action.${slug}.label`,
      tooltipKey: `${p}.action.${slug}.tooltip`,
      promptPath: `prompts/${slug}.txt`,
      maxPromptChars: parseInt(a.maxPromptChars) || 2200,
      placement: 'response-menu',
      contextScopes: a.contextScopes.length ? a.contextScopes : ['currentDialogue','conversationHistory','worldState'],
      recordConversation: true
    };
    if (a.availabilityEnabled) {
      ao.availability = {
        npcNames: (a.npcNames || '').split(',').map(s => s.trim()).filter(Boolean),
        minHearts: parseInt(a.minHearts) || 0,
        timeFrom: parseInt(a.timeFrom) || 0,
        timeTo: parseInt(a.timeTo) || 2400
      };
    }
    return ao;
  });

  const mode = {
    id: b.modeId,
    legacyAliases: [],
    slug: b.modeSlug,
    displayNameKey: `${p}.mode.name`,
    descriptionKey: `${p}.mode.description`,
    featureStatusKey: `${p}.mode.status`,
    exclusiveGroup: 'dialogue-mode',
    promptBlocks,
    dialogueActions,
    sceneEventDirectories: $('wantScene').checked ? [`scenes/${b.modeSlug}`] : [],
    storyArcDirectories: [],
    arcItemCatalogs: [],
    safety: {
      childPolicy: $('childPolicy').value,
      romanceLevel: $('romanceLevel').value,
      violenceLevel: $('violenceLevel').value,
      canonMutation: $('canonMutation').value,
      requiresAdultOptIn: $('requiresAdultOptIn').checked
    }
  };

  return {
    schemaVersion: 1,
    packageId: b.uniqueId,
    displayNameKey: `${p}.package.name`,
    descriptionKey: `${p}.package.description`,
    author: b.authorName,
    version: b.version,
    aliveNpcsMinVersion: ALIVE_MIN_VERSION,
    modes: [mode]
  };
}

function buildManifest() {
  const b = getBasics();
  return {
    Name: b.packageName,
    Author: b.authorName,
    Version: b.version,
    Description: b.packageDescription,
    UniqueID: b.uniqueId,
    ContentPackFor: { UniqueID: 'Lucas.AliveNpcs', MinimumVersion: ALIVE_MIN_VERSION },
    UpdateKeys: []
  };
}

function buildSceneFile() {
  const b = getBasics();
  return {
    schemaVersion: 1,
    id: `${b.uniqueId}.scene.intro`,
    enabled: true,
    title: '',
    titleKey: `${b.displayKeyPrefix}.scene.intro.title`,
    location: $('sceneLocation').value,
    eventKey: $('sceneEventKey').value || '9800001',
    weight: 100,
    maxTriggersPerSave: parseInt($('sceneMaxTriggers').value) || 1,
    cooldownDays: 0,
    dailyConditions: {
      experimentalDialogueModes: [b.modeId],
      chance: 1,
      minDaysPlayed: parseInt($('sceneMinDaysPlayed').value) || 0
    },
    entryConditions: {
      time: { min: 600, max: 2600 }
    },
    scene: {
      scriptKey: `${b.displayKeyPrefix}.scene.intro.script`,
      script: '',
      branches: {}
    },
    completion: {
      markSeen: $('sceneMarkSeen').checked,
      recordMemory: $('sceneRecordMemory').checked,
      memoryText: $('sceneMemoryText').value || '',
      memoryTextKey: ''
    }
  };
}

// ============================================================
//  Assembly: collect all files into a flat path->content map
// ============================================================
function collectFiles() {
  const b = getBasics();
  const { keys } = buildI18nKeys();
  const files = {}; // path -> content(string)

  // manifest.json
  files['manifest.json'] = JSON.stringify(buildManifest(), null, 2);

  // alive-npcs-ec.json
  files['alive-npcs-ec.json'] = JSON.stringify(buildECPack(), null, 2);

  // prompts
  files[b.dialoguePromptPath] = $('dialoguePrompt').value || '';
  files[b.gossipPromptPath] = $('gossipPrompt').value || '';
  if ($('wantArcDetection').checked) {
    files[b.arcDetectionPath] = $('arcDetectionPrompt').value || '';
  }
  if ($('wantGreeting').checked) {
    files[b.greetingPath] = $('greetingPrompt').value || '';
  }
  // action prompts
  actions.forEach(a => {
    const slug = a.actionSlug || (a.actionName ? toSnakeCase(a.actionName) : 'action');
    files[`prompts/${slug}.txt`] = a.promptText || '';
  });

  // i18n
  // default: ensure translationsData.default has all current keys
  translationsData.default = keys;
  selectedLocales().forEach(loc => {
    const set = translationsData[loc] || {};
    // ensure completeness
    Object.keys(keys).forEach(k => { if (set[k] === undefined) set[k] = keys[k]; });
    files[`i18n/${loc === 'default' ? 'default' : loc}.json`] = JSON.stringify(set, null, 2);
  });

  // scene
  if ($('wantScene').checked) {
    files[`scenes/${b.modeSlug}/intro.json`] = JSON.stringify(buildSceneFile(), null, 2);
  }

  return files;
}

function fileList() {
  const b = getBasics();
  const root = b.folderName;
  const files = collectFiles();
  return Object.keys(files).map(p => `${root}/${p}`).sort();
}

// ============================================================
//  Validation
// ============================================================
function validatePack() {
  const b = getBasics();
  const errs = [];
  if (!b.authorName) errs.push(t('validation.authorName'));
  if (!b.modeName) errs.push(t('validation.modeName'));
  if (!b.modeTitle) errs.push(t('validation.modeTitle'));
  if (!b.modeSlug) errs.push(t('validation.modeSlug'));
  if (!b.packageDescription) errs.push(t('validation.packageDescription'));
  if (!b.modeDescription) errs.push(t('validation.modeDescription'));
  if (!b.uniqueId || b.uniqueId.match(/^(Author|Test|User)\./i)) {
    errs.push(t('validation.genericAuthor'));
  }
  if (!($('dialoguePrompt').value || '').trim()) errs.push(t('validation.dialoguePrompt'));
  if (b.modeSlug && !/^[a-z0-9_]+$/.test(b.modeSlug)) errs.push(t('validation.slugFormat'));

  actions.forEach((a, i) => {
    if (!a.actionName) errs.push(t('validation.actionName', { n: i + 1 }));
    if (!a.actionSlug) errs.push(t('validation.actionSlug', { n: i + 1 }));
    if (!a.promptText || !a.promptText.trim()) errs.push(t('validation.actionPrompt', { n: i + 1 }));
  });

  return errs;
}

// ============================================================
//  Export rendering
// ============================================================
let activePreviewFile = null;

function renderExport() {
  const errs = validatePack();
  const msg = $('validationMsg');
  if (errs.length) {
    msg.className = 'validation-msg err';
    msg.innerHTML = t('validation.errorsPrefix', { n: errs.length }) + '<br>• ' + errs.join('<br>• ');
    msg.style.display = 'block';
  } else {
    msg.className = 'validation-msg ok';
    msg.textContent = t('validation.ok');
    msg.style.display = 'block';
  }

  // file tree
  const tree = el('div');
  const files = fileList();
  let treeText = '';
  const grouped = {};
  files.forEach(f => {
    const parts = f.split('/');
    let cur = '';
    parts.forEach((p, i) => {
      cur = cur ? cur + '/' + p : p;
      if (i === parts.length - 1) grouped[cur] = true;
      else grouped[cur + '/'] = true;
    });
  });
  treeText = files.join('\n');
  setText($('fileTree'), treeText);
}

$('previewBtn').addEventListener('click', () => {
  activateTab('export');
  const files = collectFiles();
  const b = getBasics();
  const root = b.folderName;
  const wrap = $('previewArea');
  const tabs = $('tabsPreview');
  const content = $('previewContent');
  tabs.innerHTML = '';
  Object.keys(files).forEach((p, i) => {
    const btn = el('button', 'preview-tab-btn', p);
    if (i === 0) btn.classList.add('active');
    btn.addEventListener('click', () => {
      tabs.querySelectorAll('.preview-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      setText(content, files[p]);
    });
    tabs.appendChild(btn);
  });
  setText(content, Object.values(files)[0] || '');
  wrap.style.display = '';
});

$('copyJsonBtn').addEventListener('click', async () => {
  try {
    const txt = JSON.stringify(buildECPack(), null, 2);
    await navigator.clipboard.writeText(txt);
    const btn = $('copyJsonBtn');
    const old = btn.getAttribute('data-original-text') || btn.textContent;
    btn.setAttribute('data-original-text', old);
    btn.textContent = t('export.copied');
    setTimeout(() => { btn.textContent = old; }, 1500);
  } catch (e) {
    alert(t('validation.copyFailed'));
  }
});

// ============================================================
//  ZIP download
// ============================================================
$('downloadZipBtn').addEventListener('click', async () => {
  const errs = validatePack();
  if (errs.length) {
    activateTab('export');
    alert(t('validation.fixBeforeDownload', { n: errs.length }) + '\n\n• ' + errs.join('\n• '));
    return;
  }
  if (typeof JSZip === 'undefined') {
    alert(t('validation.jszipMissing'));
    return;
  }

  const b = getBasics();
  const root = b.folderName;
  const files = collectFiles();

  const zip = new JSZip();
  const folder = zip.folder(root);
  Object.keys(files).forEach(p => folder.file(p, files[p]));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${root}.zip`.replace(/[\[\]]/g, '').replace(/\s+/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);

  const msg = $('validationMsg');
  msg.className = 'validation-msg ok';
  msg.textContent = t('validation.downloaded', { file: a.download, hint: STARD_MODS_HINT });
  msg.style.display = 'block';
});

// ============================================================
//  Init
// ============================================================
function initializeToolWithExamples() {
  // Example filled values so the user sees the expected shape.
  $('authorName').value = 'YourAlias';
  $('modeName').value = 'Witch Mode';
  $('modeTitle').value = 'Witch';
  $('modeSlug').value = 'witch_mode';
  $('packageDescription').value = 'All residents secretly believe the farmer is a witch.';
  $('modeDescription').value = 'NPCs perceive the farmer as a witch and react accordingly — suspicion, curiosity, and rumors fly across Pelican Town.';
  $('modeStatus').value = 'Experimental';
  $('dialoguePrompt').value =
`[Experimental mode: Witch Mode]
- The NPC sincerely believes the farmer is a witch, but this is treated as a perception layer, not canon — no save state, laws, or permanent lore change.
- Weave in comments about local superstitions, cautious glances, small gifts (herbs, charms), and whispered rumors to other villagers.
- Keep it playful and character-specific: Abigail is intrigued, Pierre is nervous, Lewis fears a tourism opportunity, the Wizard is smug about it.
- The farmer is not confirmed to be a witch by the game; this is purely how the town perceives them while the mode is active.`;
  $('gossipPrompt').value =
`[Experimental gossip guidance: Witch Mode]
- When judging whether today's interactions become gossip, villagers may interpret noteworthy farmer behavior (visiting the Wizard, picking strange plants, being out at night) through the lens of "the farmer might be a witch."
- Keep the witch premise playful and perception-based: it can shape rumors, diary summaries, and small-town chatter, but must not rewrite permanent canon or claim the farmer legally is a witch.
- Prefer concrete spooky-looking angles when relevant: night wandering, foraging herbs, talking to Wizard, odd gifts to NPCs.`;
  $('gossipInteractionText').value = 'Under the active Witch Mode EC, villagers frame the farmer\'s public conversations as possible witch gatherings.';
  updateDerived();
}

// Auto-seed example values on first visit (clearable by editing).
initializeToolWithExamples();

// Default safety
$('childPolicy').value = 'allowed_non_romantic';
$('romanceLevel').value = 'none';
$('violenceLevel').value = 'none';
$('canonMutation').value = 'perception_only';

 // Hook change events to refresh derived previews and translations
['authorName','modeName','modeTitle','modeSlug','packageDescription','modeDescription','modeStatus','version',
 'dialoguePrompt','gossipPrompt','gossipInteractionText','arcDetectionPrompt','greetingPrompt',
 'wantArcDetection','wantGreeting','wantScene','sceneTitle','sceneLocation','sceneEventKey',
 'sceneMaxTriggers','sceneScript','sceneRecordMemory','sceneMemoryText','sceneMinDaysPlayed',
 'childPolicy','romanceLevel','violenceLevel','canonMutation','requiresAdultOptIn'
].forEach(id => {
  const e = $(id);
  if (e) e.addEventListener('input', () => { updateDerived(); if ($('tab-i18n').classList.contains('active')) renderTranslations(); });
});

// ============================================================
//  Interface i18n (UI language switcher)
// ============================================================
// Supports English and Brazilian Portuguese. Other languages can be added
// by extending STRINGS below. Use localStorage so the choice persists.

const STRINGS = {
  'en': {
    'app.title': 'EC Pack Creator (No-DLL)',
    'app.subtitle': 'Build a Stardew Valley AliveNPCs Experimental Content pack in your browser, then download it as a ready-to-install .zip',

    'tab.basic': '1. Basics',
    'tab.prompts': '2. Prompts',
    'tab.actions': '3. Actions',
    'tab.scene': '4. Scene',
    'tab.safety': '5. Safety',
    'tab.i18n': '6. Languages',
    'tab.export': '7. Export',

    'basic.heading': 'Mod & Author Info',
    'basic.hint': 'This identifies your content pack. The UniqueID must be globally unique.',
    'basic.authorName': 'Author Name <span class="req">*</span>',
    'basic.authorName.help': 'Used in UniqueID and manifest author field. Choose something distinctive.',
    'basic.modeName': 'Mode Name <span class="req">*</span>',
    'basic.modeTitle': 'Mode Title (for mode ID) <span class="req">*</span>',
    'basic.modeTitle.help': 'Short title used in the mode ID. Usually 1-2 words, no spaces.',
    'basic.modeSlug': 'Mode Slug <span class="req">*</span>',
    'basic.modeSlug.help': 'snake_case URL-safe name. Auto-filled from Mode Type if left empty.',
    'basic.packageDescription': 'Package Description <span class="req">*</span>',
    'basic.modeDescription': 'Mode Description <span class="req">*</span>',
    'basic.modeStatus': 'Mode Status (featureStatus)',
    'basic.version': 'Pack Version',
    'basic.uniqueId': 'UniqueID:',
    'basic.modeId': 'Mode ID:',
    'basic.folderName': 'Folder Name:',

    'prompts.dialogue.heading': 'Dialogue Prompt <span class="target-pill">target: dialogue</span>',
    'prompts.dialogue.hint': 'The main prompt injected when an NPC generates dialogue. This is the core of any mode.',
    'prompts.dialogue.label': 'Dialogue Prompt Text <span class="req">*</span>',
    'prompts.dialogue.help': 'Max about 1800 chars. Conventional cap for dialogue target.',
    'prompts.maxChars': 'Max Chars (truncation cap)',
    'prompts.maxChars.short': 'Max Chars',
    'prompts.gossip.heading': 'Gossip Prompt <span class="target-pill">target: gossip</span>',
    'prompts.gossip.hint': 'Injected into the end-of-day gossip analysis. Shapes how NPCs interpret farmer behavior through the mode\'s lens.',
    'prompts.gossip.label': 'Gossip Prompt Text',
    'prompts.gossip.help': 'Max about 1000 chars. Gossip prompts should be shorter than dialogue.',
    'prompts.gossipInteraction.heading': 'Gossip Interaction <span class="target-pill">target: gossip_interaction</span>',
    'prompts.gossipInteraction.hint': 'Short inline text for NPC-to-NPC social moments. Typically 1-2 sentences.',
    'prompts.gossipInteraction.label': 'Gossip Interaction Text',
    'prompts.gossipInteraction.help': 'Keep under 200 chars for best results. This is inline text, not a file.',
    'prompts.arc.heading': 'Story Arc Detection Prompt',
    'prompts.arc.hint': 'Biases what the story arc detector notices. Optional — include if your mode has story arc content.',
    'prompts.arc.label': 'Arc Detection Prompt Text',
    'prompts.arc.help': 'Max about 800 chars.',

    'prompts.greeting.heading': 'Greeting Override Prompt',
    'prompts.greeting.hint': "Overrides the stranger/introduction greeting (used when the farmer and NPC have no history). Ideal for return/comeback modes where the NPC actually knows the player. New in AliveNpcs 1.4.7.",
    'prompts.greeting.label': 'Greeting Override Prompt Text',
    'prompts.greeting.help': "Max about 800 chars. Stated relationship overrides the stranger assumption; mode's dialogue voice still applies.",

    'actions.heading': 'Dialogue Actions',
    'actions.hint': 'Custom response-menu buttons. Optional — leave empty for a basic pack. Each action adds a button with its own prompt and availability rules.',
    'actions.add': '+ Add Action',
    'actions.fld.blockTitle': 'Action #{n}',
    'actions.fld.removeTitle': 'Remove action',
    'actions.fld.name': 'Action Name',
    'actions.fld.name.ph': 'e.g. Tell Joke',
    'actions.fld.slug': 'Slug (snake_case)',
    'actions.fld.slug.ph': 'tell_joke',
    'actions.fld.label': 'Button Label',
    'actions.fld.label.ph': 'Tell a Joke',
    'actions.fld.tooltip': 'Tooltip',
    'actions.fld.tooltip.ph': 'A light-hearted joke',
    'actions.fld.prompt': 'Action Prompt',
    'actions.fld.prompt.ph': "[Tell Joke action]\n- The NPC reacts in-character, weaving the mode's twist into their response.\n- Do not permanently change canon, relationships, maps, items, or save state.",
    'actions.fld.maxChars': 'Max Prompt Chars',
    'actions.fld.scopes': 'Context Scopes',
    'actions.fld.avail': 'Restrict availability (NPC names, hearts, time)',
    'actions.fld.npcNames': 'NPC Names (comma-separated, leave empty = all NPCs)',
    'actions.fld.npcNames.ph': 'Abigail, Sam, Sebastian',
    'actions.fld.minHearts': 'Min Hearts',
    'actions.fld.timeFrom': 'Time From',
    'actions.fld.timeFrom.title': 'Stardew time in 24h, e.g. 900 = 9am',
    'actions.fld.timeTo': 'Time To',
    'actions.fld.quickNpc': 'Quick-pick NPCs:',

    'scene.heading': 'Include Intro Scene',
    'scene.hint': 'Advanced — adds a scene event triggered on specific conditions. Most packs don\'t need this.',
    'scene.title': 'Scene Title',
    'scene.location': 'Location',
    'scene.eventKey': 'Event Key',
    'scene.eventKey.help': 'Use high numbers (9800000+) to avoid clashing with base game events.',
    'scene.maxTriggers': 'Max Triggers Per Save',
    'scene.maxTriggers.help': '1 = fires only once per save file.',
    'scene.minDays': 'Min Days Played',
    'scene.script': 'Scene Script',
    'scene.script.help': 'Stardew Valley event format. Always end EC scenes with <code>AliveNpcsSceneComplete {sceneId}</code> followed by <code>end</code>.',
    'scene.markSeen': 'Mark scene as seen after it runs',
    'scene.recordMemory': 'Record a memory entry after the scene',
    'scene.memoryText': 'Memory Text',

    'loc.Farm': 'Farm',
    'loc.Town': 'Town (Pelican Town square)',
    'loc.SeedShop': "SeedShop (Pierre's)",
    'loc.Saloon': 'Saloon (Stardrop Saloon)',
    'loc.Mine': 'Mine (Mines entrance)',
    'loc.Forest': 'Forest (Cindersap Forest)',
    'loc.Beach': 'Beach (Pelican Town beach)',
    'loc.Mountain': 'Mountain (Mountain lake area)',
    'loc.WizardHouse': "WizardHouse (Wizard's tower)",
    'loc.Hospital': "Hospital (Harvey's clinic)",
    'loc.Blacksmith': "Blacksmith (Clint's smithy)",

    'safety.heading': 'Safety Settings',
    'safety.hint': 'Defines how AliveNPCs handles this mode around child/child-coded NPCs. Only <code>romanceLevel</code> and <code>requiresAdultOptIn</code> have real engine effects in the current build, but always set all fields accurately for forward compatibility.',
    'safety.childPolicy': 'Child Policy',
    'safety.childPolicy.allowed': 'allowed_non_romantic — children can appear in non-romantic dialogue',
    'safety.childPolicy.notAllowed': 'not_allowed — children excluded entirely',
    'safety.romanceLevel': 'Romance Level',
    'safety.romance.none': 'none — no romance',
    'safety.romance.mild': 'mild — light flirtation',
    'safety.romance.moderate': 'moderate — ongoing romantic themes',
    'safety.romance.adult': 'adult — adult themes (disables mode for children)',
    'safety.romance.explicit': 'explicit — explicit content (disables mode for children)',
    'safety.violenceLevel': 'Violence Level',
    'safety.violence.none': 'none',
    'safety.violence.mild': 'mild',
    'safety.violence.moderate': 'moderate',
    'safety.violence.high': 'high',
    'safety.canonMutation': 'Canon Mutation',
    'safety.canon.perception': 'perception_only — NPCs perceive change, canon unchanged',
    'safety.canon.template': 'template_only — only modifies template behavior',
    'safety.requiresAdultOptIn': 'Requires Adult Opt-In <span class="hint-inline">(disables mode for children)</span>',

    'i18n.heading': 'Languages',
    'i18n.hint': 'Always generates <code>default.json</code> (English). Tick any additional locales you want to translate. Translation values can be edited inline below.',
    'i18n.default': 'default (English, fallback)',
    'i18n.translations.heading': 'Translations',
    'i18n.translations.hint': 'Edit the translated values for each locale. Keys are auto-managed from the Basic and Action tabs.',
    'i18n.noExtra': 'No additional locales selected. "default" (English) will still be generated automatically using the values from your other tabs.',

    'export.heading': 'Export & Download',
    'export.hint': 'Preview the generated files, then download the complete pack as a .zip ready to extract into <code>Mods/</code>.',
    'export.download': '⬇ Download ZIP',
    'export.preview': 'Preview Files',
    'export.copy': 'Copy alive-npcs-ec.json',
    'export.preview.heading': 'File Preview',
    'export.copied': '✓ Copied!',

    'footer.line1': 'AliveNPCs EC Pack Creator — client-side, no tracking. Hosted on GitHub Pages.',
    'footer.line2': 'Generated packs are compatible with <strong>AliveNpcs 1.4.0+</strong>. Extract the ZIP directly into your <code>Mods/</code> folder.',

    'validation.authorName': 'Author Name is required.',
    'validation.modeName': 'Mode Name is required.',
    'validation.modeTitle': 'Mode Title is required.',
    'validation.modeSlug': 'Mode Slug is required.',
    'validation.packageDescription': 'Package Description is required.',
    'validation.modeDescription': 'Mode Description is required.',
    'validation.genericAuthor': 'Author name looks too generic — choose something more distinctive.',
    'validation.dialoguePrompt': 'Dialogue Prompt text is required.',
    'validation.slugFormat': 'Mode Slug must be snake_case (letters, digits, underscore only).',
    'validation.actionName': 'Action #{n}: name is required.',
    'validation.actionSlug': 'Action #{n}: slug is required.',
    'validation.actionPrompt': 'Action #{n}: prompt is required.',
    'validation.errorsPrefix': '⚠ {n} issue(s):',
    'validation.ok': '✓ All required fields filled. Pack looks good.',
    'validation.copyFailed': 'Copy failed — your browser blocked clipboard access.',
    'validation.fixBeforeDownload': 'Please fix {n} issue(s) before downloading:',
    'validation.jszipMissing': 'JSZip library failed to load. Check your internet connection and refresh.',
    'validation.downloaded': '✓ Downloaded {file}. {hint}',
  },

  'pt-BR': {
    'app.title': 'Criador de Pacotes EC (sem DLL)',
    'app.subtitle': 'Crie um pacote de Conteúdo Experimental do AliveNpcs para Stardew Valley no navegador e baixe como .zip pronto para instalar.',

    'tab.basic': '1. Básico',
    'tab.prompts': '2. Prompts',
    'tab.actions': '3. Ações',
    'tab.scene': '4. Cena',
    'tab.safety': '5. Segurança',
    'tab.i18n': '6. Idiomas',
    'tab.export': '7. Exportar',

    'basic.heading': 'Info do Mod & Autor',
    'basic.hint': 'Isto identifica seu pacote de conteúdo. O UniqueID precisa ser globalmente único.',
    'basic.authorName': 'Nome do Autor <span class="req">*</span>',
    'basic.authorName.help': 'Usado no UniqueID e no campo author do manifest. Escolha algo distintivo.',
    'basic.modeName': 'Nome do Modo <span class="req">*</span>',
    'basic.modeTitle': 'Título do Modo (para o ID do modo) <span class="req">*</span>',
    'basic.modeTitle.help': 'Título curto usado no ID do modo. Geralmente 1-2 palavras, sem espaços.',
    'basic.modeSlug': 'Slug do Modo <span class="req">*</span>',
    'basic.modeSlug.help': 'Nome em snake_case seguro para URL. Preenchido automaticamente a partir do Título se vazio.',
    'basic.packageDescription': 'Descrição do Pacote <span class="req">*</span>',
    'basic.modeDescription': 'Descrição do Modo <span class="req">*</span>',
    'basic.modeStatus': 'Status do Modo (featureStatus)',
    'basic.version': 'Versão do Pacote',
    'basic.uniqueId': 'UniqueID:',
    'basic.modeId': 'ID do Modo:',
    'basic.folderName': 'Nome da Pasta:',

    'prompts.dialogue.heading': 'Prompt de Diálogo <span class="target-pill">target: dialogue</span>',
    'prompts.dialogue.hint': 'O prompt principal injetado quando um NPC gera diálogo. É o núcleo de qualquer modo.',
    'prompts.dialogue.label': 'Texto do Prompt de Diálogo <span class="req">*</span>',
    'prompts.dialogue.help': 'Máx. cerca de 1800 caracteres. Limite convencional para o alvo dialogue.',
    'prompts.maxChars': 'Máx. Caracteres (limite de truncamento)',
    'prompts.maxChars.short': 'Máx. Caracteres',
    'prompts.gossip.heading': 'Prompt de Fofoca <span class="target-pill">target: gossip</span>',
    'prompts.gossip.hint': 'Injetado na análise de fofoca ao final do dia. Molda como os NPCs interpretam o comportamento do jogador pela lente do modo.',
    'prompts.gossip.label': 'Texto do Prompt de Fofoca',
    'prompts.gossip.help': 'Máx. cerca de 1000 caracteres. Prompts de fofoca devem ser mais curtos que os de diálogo.',
    'prompts.gossipInteraction.heading': 'Interação de Fofoca <span class="target-pill">target: gossip_interaction</span>',
    'prompts.gossipInteraction.hint': 'Texto curto inline para momentos sociais entre NPCs. Geralmente 1-2 frases.',
    'prompts.gossipInteraction.label': 'Texto da Interação de Fofoca',
    'prompts.gossipInteraction.help': 'Mantenha abaixo de 200 caracteres para melhores resultados. É texto inline, não um arquivo.',
    'prompts.arc.heading': 'Prompt de Detecção de Arco Narrativo',
    'prompts.arc.hint': 'Influencia o que o detector de arcos nota. Opcional — inclua se seu modo tiver conteúdo de arco narrativo.',
    'prompts.arc.label': 'Texto do Prompt de Detecção de Arco',
    'prompts.arc.help': 'Máx. cerca de 800 caracteres.',

    'prompts.greeting.heading': 'Prompt de Sobrescrever Saudação',
    'prompts.greeting.hint': 'Sobrescreve a saudação de estranhos/apresentação (usada quando o jogador e o NPC não têm histórico). Ideal para modos de retorno/reaparecimento em que o NPC já conhece o jogador. Novo no AliveNpcs 1.4.7.',
    'prompts.greeting.label': 'Texto do Prompt de Sobrescrever Saudação',
    'prompts.greeting.help': "Máx. cerca de 800 caracteres. O relacionamento declarado sobrescreve a suposição de estranho; a voz de diálogo do modo ainda se aplica.",

    'actions.heading': 'Ações de Diálogo',
    'actions.hint': 'Botões personalizados no menu de resposta. Opcional — deixe vazio para um pacote básico. Cada ação adiciona um botão com seu próprio prompt e regras de disponibilidade.',
    'actions.add': '+ Adicionar Ação',
    'actions.fld.blockTitle': 'Ação #{n}',
    'actions.fld.removeTitle': 'Remover ação',
    'actions.fld.name': 'Nome da Ação',
    'actions.fld.name.ph': 'ex. Contar Piada',
    'actions.fld.slug': 'Slug (snake_case)',
    'actions.fld.slug.ph': 'contar_piada',
    'actions.fld.label': 'Rótulo do Botão',
    'actions.fld.label.ph': 'Contar uma Piada',
    'actions.fld.tooltip': 'Dica de ferramenta',
    'actions.fld.tooltip.ph': 'Uma piada leve',
    'actions.fld.prompt': 'Prompt da Ação',
    'actions.fld.prompt.ph': "[Ação: Contar Piada]\n- O NPC reage em personagem, tecendo a reviravolta do modo na resposta.\n- Não altere permanentemente canon, relacionamentos, mapas, itens ou estado do save.",
    'actions.fld.maxChars': 'Máx. Caracteres do Prompt',
    'actions.fld.scopes': 'Escopos de Contexto',
    'actions.fld.avail': 'Restringir disponibilidade (nomes de NPC, corações, horário)',
    'actions.fld.npcNames': 'Nomes de NPC (separados por vírgula; vazio = todos os NPCs)',
    'actions.fld.npcNames.ph': 'Abigail, Sam, Sebastian',
    'actions.fld.minHearts': 'Mín. Corações',
    'actions.fld.timeFrom': 'Horário Inicial',
    'actions.fld.timeFrom.title': 'Horário Stardew em 24h, ex. 900 = 9h',
    'actions.fld.timeTo': 'Horário Final',
    'actions.fld.quickNpc': 'Selecionar NPCs:',

    'scene.heading': 'Incluir Cena de Introdução',
    'scene.hint': 'Avançado — adiciona um evento de cena disparado em condições específicas. A maioria dos pacotes não precisa disso.',
    'scene.title': 'Título da Cena',
    'scene.location': 'Local',
    'scene.eventKey': 'Chave do Evento',
    'scene.eventKey.help': 'Use números altos (9800000+) para evitar conflito com eventos do jogo base.',
    'scene.maxTriggers': 'Máx. Disparos por Save',
    'scene.maxTriggers.help': '1 = dispara apenas uma vez por save.',
    'scene.minDays': 'Mín. Dias Jogados',
    'scene.script': 'Script da Cena',
    'scene.script.help': 'Formato de evento do Stardew Valley. Sempre termine cenas EC com <code>AliveNpcsSceneComplete {sceneId}</code> seguido de <code>end</code>.',
    'scene.markSeen': 'Marcar cena como vista após executar',
    'scene.recordMemory': 'Registrar uma entrada de memória após a cena',
    'scene.memoryText': 'Texto da Memória',

    'loc.Farm': 'Fazenda',
    'loc.Town': 'Vila (Praça de Pelican Town)',
    'loc.SeedShop': 'SeedShop (Loja do Pierre)',
    'loc.Saloon': 'Saloon (Stardrop Saloon)',
    'loc.Mine': 'Mina (Entrada das Minas)',
    'loc.Forest': 'Floresta (Floresta de Cindersap)',
    'loc.Beach': 'Praia (Praia de Pelican Town)',
    'loc.Mountain': 'Montanha (Área do lago da montanha)',
    'loc.WizardHouse': 'WizardHouse (Torre do Mago)',
    'loc.Hospital': 'Hospital (Clínica do Harvey)',
    'loc.Blacksmith': 'Blacksmith (Ferreiro do Clint)',

    'safety.heading': 'Configurações de Segurança',
    'safety.hint': 'Define como o AliveNPCs trata este modo em torno de NPCs infantis/identificados como infant. Apenas <code>romanceLevel</code> e <code>requiresAdultOptIn</code> têm efeitos reais no motor na versão atual, mas sempre preencha todos os campos com precisão para compatibilidade futura.',
    'safety.childPolicy': 'Política para Crianças',
    'safety.childPolicy.allowed': 'allowed_non_romantic — crianças podem aparecer em diálogos não-românticos',
    'safety.childPolicy.notAllowed': 'not_allowed — crianças excluídas totalmente',
    'safety.romanceLevel': 'Nível de Romance',
    'safety.romance.none': 'none — sem romance',
    'safety.romance.mild': 'mild — flerte leve',
    'safety.romance.moderate': 'moderate — temas românticos contínuos',
    'safety.romance.adult': 'adult — temas adultos (desativa o modo para crianças)',
    'safety.romance.explicit': 'explicit — conteúdo explícito (desativa o modo para crianças)',
    'safety.violenceLevel': 'Nível de Violência',
    'safety.violence.none': 'none',
    'safety.violence.mild': 'mild',
    'safety.violence.moderate': 'moderate',
    'safety.violence.high': 'high',
    'safety.canonMutation': 'Mutação de Canon',
    'safety.canon.perception': 'perception_only — NPCs percebem mudança, canon inalterado',
    'safety.canon.template': 'template_only — apenas modifica comportamento de template',
    'safety.requiresAdultOptIn': 'Requer Opt-In Adulto <span class="hint-inline">(desativa o modo para crianças)</span>',

    'i18n.heading': 'Idiomas',
    'i18n.hint': 'Sempre gera <code>default.json</code> (inglês). Marque quaisquer localidades adicionais que deseja traduzir. Os valores traduzidos podem ser editados inline abaixo.',
    'i18n.default': 'default (inglês, fallback)',
    'i18n.translations.heading': 'Traduções',
    'i18n.translations.hint': 'Edite os valores traduzidos de cada localidade. As chaves são gerenciadas automaticamente pelas abas Básico e Ações.',
    'i18n.noExtra': 'Nenhuma localidade adicional selecionada. "default" (inglês) ainda será gerado automaticamente usando os valores das suas outras abas.',

    'export.heading': 'Exportar & Baixar',
    'export.hint': 'Visualize os arquivos gerados e baixe o pacote completo como .zip pronto para extrair em <code>Mods/</code>.',
    'export.download': '⬇ Baixar ZIP',
    'export.preview': 'Visualizar Arquivos',
    'export.copy': 'Copiar alive-npcs-ec.json',
    'export.preview.heading': 'Visualização do Arquivo',
    'export.copied': '✓ Copiado!',

    'footer.line1': 'Criador de Pacotes EC AliveNpcs — client-side, sem rastreamento. Hospedado no GitHub Pages.',
    'footer.line2': 'Pacotes gerados são compatíveis com <strong>AliveNpcs 1.4.0+</strong>. Extraia o ZIP diretamente na sua pasta <code>Mods/</code>.',

    'validation.authorName': 'Nome do Autor é obrigatório.',
    'validation.modeName': 'Nome do Modo é obrigatório.',
    'validation.modeTitle': 'Título do Modo é obrigatório.',
    'validation.modeSlug': 'Slug do Modo é obrigatório.',
    'validation.packageDescription': 'Descrição do Pacote é obrigatória.',
    'validation.modeDescription': 'Descrição do Modo é obrigatória.',
    'validation.genericAuthor': 'O nome do autor parece genérico demais — escolha algo mais distintivo.',
    'validation.dialoguePrompt': 'Texto do Prompt de Diálogo é obrigatório.',
    'validation.slugFormat': 'O Slug do Modo deve estar em snake_case (apenas letras, dígitos e underline).',
    'validation.actionName': 'Ação #{n}: nome é obrigatório.',
    'validation.actionSlug': 'Ação #{n}: slug é obrigatório.',
    'validation.actionPrompt': 'Ação #{n}: prompt é obrigatório.',
    'validation.errorsPrefix': '⚠ {n} problema(s):',
    'validation.ok': '✓ Todos os campos obrigatórios preenchidos. Pacote parece bom.',
    'validation.copyFailed': 'Falha ao copiar — seu navegador bloqueou o acesso à área de transferência.',
    'validation.fixBeforeDownload': 'Por favor corrija {n} problema(s) antes de baixar:',
    'validation.jszipMissing': 'Falha ao carregar a biblioteca JSZip. Verifique sua conexão e recarregue a página.',
    'validation.downloaded': '✓ Baixado {file}. {hint}',
  }
};

let uiLang = (function() {
  try {
    const saved = localStorage.getItem('ecCreatorUiLang');
    if (saved && STRINGS[saved]) return saved;
  } catch (e) {}
  const nav = (navigator.language || 'en').toLowerCase();
  if (nav.startsWith('pt')) return 'pt-BR';
  return 'en';
})();

function t(key, vars) {
  const dict = STRINGS[uiLang] || STRINGS['en'];
  let s = dict[key];
  if (s === undefined) { s = STRINGS['en'][key]; }
  if (s === undefined) return key;
  if (vars) {
    Object.keys(vars).forEach(k => { s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]); });
  }
  return s;
}
// Same as t() but escapes double quotes and angle brackets for attribute use
function tAttr(key, vars) {
  return t(key, vars).replace(/&/g, '&').replace(/"/g, '"').replace(/</g, '<').replace(/>/g, '>');
}

function applyUiLang(lang) {
  uiLang = lang;
  try { localStorage.setItem('ecCreatorUiLang', lang); } catch (e) {}
  document.documentElement.setAttribute('lang', lang === 'pt-BR' ? 'pt-BR' : 'en');
  document.documentElement.setAttribute('data-ui-lang', lang);

  // Plain text content via data-i18n
  document.querySelectorAll('[data-i18n]').forEach(node => {
    const key = node.getAttribute('data-i18n');
    node.innerHTML = t(key);
  });
  // HTML content (contains <code> etc.) via data-i18n-html
  document.querySelectorAll('[data-i18n-html]').forEach(node => {
    const key = node.getAttribute('data-i18n-html');
    node.innerHTML = t(key);
  });

  // Re-render dynamic pieces that used t()
  if (typeof renderExport === 'function' && $('tab-export').classList.contains('active')) renderExport();
  refreshActionIndexes();
  // Re-seed example if inputs still untouched (optional; not invasive)
}

// Wire the select
const uiLangSelect = document.getElementById('uiLang');
if (uiLangSelect) {
  uiLangSelect.value = uiLang;
  uiLangSelect.addEventListener('change', () => applyUiLang(uiLangSelect.value));
}

// Apply on load
applyUiLang(uiLang);
