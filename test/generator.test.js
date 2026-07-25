// Minimal test harness: simulate the DOM with realistic values,
// load app.js, then run buildECPack() and validate the output structure.
'use strict';

const fs = require('fs');
const path = require('path');

// --- mock a single DOM element that can hold value, checked, textContent, innerHTML, dataset ---
function makeEl(id) {
  return {
    id, value: '', textContent: '', innerHTML: '', checked: false,
    style: {}, dataset: {},
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: () => makeEl('child'),
    querySelectorAll: () => [],
    appendChild: () => {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    cloneNode: () => makeEl(id + '_c'),
  };
}

const ids = [
  'authorName','modeName','modeTitle','modeSlug','packageDescription','modeDescription','modeStatus','version',
  'dialoguePrompt','dialogueMaxChars','gossipPrompt','gossipMaxChars',
  'gossipInteractionText','gossipInteractionMaxChars',
  'wantArcDetection','arcDetectionPrompt','arcDetectionMaxChars',
  'wantGreeting','greetingPrompt','greetingMaxChars',
  'actionsList','addActionBtn',
  'wantScene','sceneTitle','sceneLocation','sceneEventKey','sceneMaxTriggers',
  'sceneScript','sceneMarkSeen','sceneRecordMemory','sceneMemoryTextWrap','sceneMemoryText','sceneMinDaysPlayed',
  'childPolicy','romanceLevel','violenceLevel','canonMutation','requiresAdultOptIn',
  'uidOut','modeIdOut','folderNameOut',
  'validationMsg','fileTree','previewArea','tabsPreview','previewContent',
  'previewBtn','copyJsonBtn','downloadZipBtn','translationBuilder',
];
const elById = {};
ids.forEach(id => elById[id] = makeEl(id));

global.window = { addEventListener: () => {} };
global.document = {
  getElementById: (id) => elById[id] || makeEl(id),
  querySelectorAll: () => [],
  querySelector: () => makeEl('q'),
  createElement: () => makeEl('new'),
  body: { appendChild: () => {}, removeChild: () => {} },
  createElementNS: () => makeEl('ns'),
  createTextNode: () => makeEl('tn'),
  documentElement: { setAttribute: () => {}, getAttribute: () => null },
};
Object.defineProperty(global, 'navigator', { value: { clipboard: { writeText: async () => {} } }, configurable: true, writable: true });

global.alert = () => {};
global.setTimeout = () => {};
global.URL = { createObjectURL: () => 'blob://x', revokeObjectURL: () => {} };

// Read app.js source, strip the IIFE-only DOM-wiring API we don't need to expose,
// and re-eval so we can call buildECPack directly.
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

// app.js references module-level functions not exposed on global.
// Wrap it to export them.
const wrapped = `(function(module, exports, require, __dirname, __filename) {
${src}

// expose internals for testing
return {
  buildECPack: typeof buildECPack === 'function' ? buildECPack : null,
  buildManifest: typeof buildManifest === 'function' ? buildManifest : null,
  buildSceneFile: typeof buildSceneFile === 'function' ? buildSceneFile : null,
  buildI18nKeys: typeof buildI18nKeys === 'function' ? buildI18nKeys : null,
  collectFiles: typeof collectFiles === 'function' ? collectFiles : null,
  validatePack: typeof validatePack === 'function' ? validatePack : null,
  getBasics: typeof getBasics === 'function' ? getBasics : null,
  actions: typeof actions !== 'undefined' ? actions : null,
  t: typeof t === 'function' ? t : null,
  applyUiLang: typeof applyUiLang === 'function' ? applyUiLang : null,
};
})()`;
const factory = new Function('module', 'exports', 'require', '__dirname', '__filename', 'return ' + wrapped);
const api = factory({ exports: {} }, {}, require, __dirname, __filename);

if (!api.buildECPack || !api.getBasics) {
  console.error('FAIL: buildECPack or getBasics not exposed:', api);
  process.exit(1);
}

// --- Set realistic form values ---
elById.authorName.value = 'Junji';
elById.modeName.value = 'Witch Mode';
elById.modeTitle.value = 'Witch';
elById.modeSlug.value = 'witch_mode';
elById.packageDescription.value = 'A test witch mode pack.';
elById.modeDescription.value = 'Town residents believe the farmer is a witch.';
elById.modeStatus.value = 'Experimental';
elById.version.value = '1.0.0';
elById.dialoguePrompt.value = '[Experimental mode: Witch Mode]\n- NPC believes farmer is a witch.';
elById.dialogueMaxChars.value = '1800';
elById.gossipPrompt.value = '[Experimental gossip guidance: Witch Mode]\n- Frames behavior as witchy.';
elById.gossipMaxChars.value = '1000';
elById.gossipInteractionText.value = 'Villagers view farmer convos as witch gatherings.';
elById.gossipInteractionMaxChars.value = '700';
elById.wantArcDetection.checked = false;
elById.wantGreeting.checked = false;
elById.wantScene.checked = false;
elById.childPolicy.value = 'allowed_non_romantic';
elById.romanceLevel.value = 'none';
elById.violenceLevel.value = 'none';
elById.canonMutation.value = 'perception_only';
elById.requiresAdultOptIn.checked = false;

// Build
const basics = api.getBasics();
const ec = api.buildECPack();
const manifest = api.buildManifest();
const errs = api.validatePack();
const files = api.collectFiles();

let failures = 0;
function check(name, cond, extra) {
  if (!cond) { failures++; console.error('FAIL:', name, extra || ''); }
  else console.log('PASS:', name);
}

// --- Validate basics ---
check('uniqueId', basics.uniqueId === 'Junji.AliveNpcs.EC.Witch', basics.uniqueId);
check('modeId', basics.modeId === 'Junji.AliveNpcs.EC.Witch/Witch', basics.modeId);
check('folderName', basics.folderName === '[EC] AliveNpcs - Witch Mode', basics.folderName);

// --- Validate manifest ---
check('manifest.Name', manifest.Name === '[EC] AliveNpcs Witch Mode', manifest.Name);
check('manifest.UniqueID', manifest.UniqueID === 'Junji.AliveNpcs.EC.Witch', manifest.UniqueID);
check('manifest.Author', manifest.Author === 'Junji', manifest.Author);
check('manifest.ContentPackFor.UniqueID', manifest.ContentPackFor.UniqueID === 'Lucas.AliveNpcs', manifest.ContentPackFor.UniqueID);
check('manifest.ContentPackFor.MinimumVersion', manifest.ContentPackFor.MinimumVersion === '1.4.0');

// --- Validate EC pack ---
check('ec.schemaVersion', ec.schemaVersion === 1);
check('ec.packageId', ec.packageId === 'Junji.AliveNpcs.EC.Witch', ec.packageId);
check('ec.author', ec.author === 'Junji');
check('ec.aliveNpcsMinVersion', ec.aliveNpcsMinVersion === '1.4.0');
check('ec.modes.length', ec.modes.length === 1);
const mode = ec.modes[0];
check('mode.id', mode.id === 'Junji.AliveNpcs.EC.Witch/Witch');
check('mode.slug', mode.slug === 'witch_mode');
check('mode.exclusiveGroup', mode.exclusiveGroup === 'dialogue-mode');
check('mode.promptBlocks.length === 3', mode.promptBlocks.length === 3, JSON.stringify(mode.promptBlocks));
check('mode.promptBlocks[0].target dialogue', mode.promptBlocks[0].target === 'dialogue');
check('mode.promptBlocks[0].maxChars 1800', mode.promptBlocks[0].maxChars === 1800);
check('mode.promptBlocks[1].target gossip', mode.promptBlocks[1].target === 'gossip');
check('mode.promptBlocks[2].target gossip_interaction', mode.promptBlocks[2].target === 'gossip_interaction');
check('mode.promptBlocks[2].no path (inline text)', !mode.promptBlocks[2].path && typeof mode.promptBlocks[2].text === 'string');
check('mode.sceneEventDirectories empty', Array.isArray(mode.sceneEventDirectories) && mode.sceneEventDirectories.length === 0);
check('mode.storyArcDirectories empty', Array.isArray(mode.storyArcDirectories) && mode.storyArcDirectories.length === 0);
check('mode.arcItemCatalogs empty', Array.isArray(mode.arcItemCatalogs) && mode.arcItemCatalogs.length === 0);
check('mode.safety.childPolicy', mode.safety.childPolicy === 'allowed_non_romantic');
check('mode.safety.romanceLevel', mode.safety.romanceLevel === 'none');
check('mode.safety.violenceLevel', mode.safety.violenceLevel === 'none');
check('mode.safety.canonMutation', mode.safety.canonMutation === 'perception_only');
check('mode.safety.requiresAdultOptIn false', mode.safety.requiresAdultOptIn === false);

// --- Validate files collection ---
check('files has manifest.json', !!files['manifest.json']);
check('files has alive-npcs-ec.json', !!files['alive-npcs-ec.json']);
check('files has dialogue prompt at prompts/witch_mode.txt', !!files['prompts/witch_mode.txt']);
check('files has gossip prompt at prompts/witch_mode_gossip.txt', !!files['prompts/witch_mode_gossip.txt']);
check('files has default.json i18n', !!files['i18n/default.json']);
check('files NO arc detection (unchecked)', !files['prompts/witch_mode_arc_detection.txt']);

// --- Round-trip JSON parse ---
Object.keys(files).forEach(p => {
  if (p.endsWith('.json')) {
    try { JSON.parse(files[p]); }
    catch (e) { failures++; console.error('FAIL: invalid JSON:', p, e.message); }
  }
});

// --- Validate validatePack reports 0 errors with full seed ---
check('validatePack 0 errors', errs.length === 0, JSON.stringify(errs));

// --- Test arc detection toggle ---
elById.wantArcDetection.checked = true;
elById.arcDetectionPrompt.value = '[Arc detection guidance]';
const ec2 = api.buildECPack();
check('arc detection promptBlock added', ec2.modes[0].promptBlocks.length === 4 && ec2.modes[0].promptBlocks[3].target === 'story_arc_detection');
const files2 = api.collectFiles();
check('arc detection txt file present', !!files2['prompts/witch_mode_arc_detection.txt']);

// --- Test greeting target (new in 1.4.7) ---
elById.wantArcDetection.checked = true; // keep arc on — must coexist
elById.wantGreeting.checked = true;
elById.greetingPrompt.value = '[Greeting override: Witch Mode]\n- You and the farmer were close before you left.';
elById.greetingMaxChars.value = '800';
const ec4 = api.buildECPack();
check('greeting promptBlock added (5 total)', ec4.modes[0].promptBlocks.length === 5, JSON.stringify(ec4.modes[0].promptBlocks.map(p=>p.target)));
check('greeting promptBlock target', ec4.modes[0].promptBlocks[4].target === 'greeting');
check('greeting promptBlock path', ec4.modes[0].promptBlocks[4].path === 'prompts/witch_mode_greeting.txt', ec4.modes[0].promptBlocks[4].path);
check('greeting promptBlock maxChars 800', ec4.modes[0].promptBlocks[4].maxChars === 800);
check('dialogue + greeting + arc coexist order', JSON.stringify(ec4.modes[0].promptBlocks.map(p=>p.target)) === JSON.stringify(['dialogue','gossip','gossip_interaction','story_arc_detection','greeting']));
const files4 = api.collectFiles();
check('greeting prompt txt file present', !!files4['prompts/witch_mode_greeting.txt'], Object.keys(files4).filter(p=>p.includes('greeting')));
check('greeting prompt file content matches', files4['prompts/witch_mode_greeting.txt'].includes('Greeting override'));
// turn greeting off — verify it removes block + file
elById.wantGreeting.checked = false;
const ec4b = api.buildECPack();
check('greeting off removes promptBlock', !ec4b.modes[0].promptBlocks.some(p => p.target === 'greeting'));
check('greeting off removes txt file', !api.collectFiles()['prompts/witch_mode_greeting.txt']);

// --- Test scene toggle ---
elById.wantScene.checked = true;
elById.sceneTitle.value = 'Strange Encounter';
elById.sceneLocation.value = 'Farm';
elById.sceneEventKey.value = '9800001';
elById.sceneScript.value = 'continue/farmer 64 15 2/speak Abigail "Hi"/end';
elById.sceneMaxTriggers.value = '1';
elById.sceneMinDaysPlayed.value = '0';
elById.sceneMarkSeen.checked = true;
elById.sceneRecordMemory.checked = false;
const ec3 = api.buildECPack();
check('scene sceneEventDirectories populated', ec3.modes[0].sceneEventDirectories.length === 1 && ec3.modes[0].sceneEventDirectories[0] === 'scenes/witch_mode');
const scene = JSON.parse(api.collectFiles()['scenes/witch_mode/intro.json']);
check('scene.id', scene.id === 'Junji.AliveNpcs.EC.Witch.scene.intro', scene.id);
check('scene.titleKey uses prefix', scene.titleKey === 'ec.witch_mode.scene.intro.title', scene.titleKey);
check('scene.dailyConditions.experimentalDialogueModes includes mode id', scene.dailyConditions.experimentalDialogueModes[0] === 'Junji.AliveNpcs.EC.Witch/Witch');
check('scene.entryConditions.time.min 600', scene.entryConditions.time.min === 600);
check('scene.completion.markSeen true', scene.completion.markSeen === true);

// --- Test malformed slug ---
elById.modeSlug.value = 'Bad Slug Spaces';
const errs2 = api.validatePack();
check('validatePack flags bad slug', errs2.some(e => /snake_case/i.test(e)), JSON.stringify(errs2));
elById.modeSlug.value = 'witch_mode';

// --- UI i18n engine ---
if (api.t && api.applyUiLang) {
  global.t = api.t;
  global.applyUiLang = api.applyUiLang;
  // English defaults
  check('t en app.title', global.t('app.title') === 'EC Pack Creator (No-DLL)');
  check('t en tab.basic', global.t('tab.basic') === '1. Basics');
  check('t en validation.ok', global.t('validation.ok') === '✓ All required fields filled. Pack looks good.');
  check('t en interpolation errorsPrefix', global.t('validation.errorsPrefix', { n: 3 }) === '⚠ 3 issue(s):');
  check('t en greeting.heading', global.t('prompts.greeting.heading') === 'Greeting Override Prompt');
  check('t en greeting.help', global.t('prompts.greeting.help') === "Max about 800 chars. Stated relationship overrides the stranger assumption; mode's dialogue voice still applies.");
  // pt-BR
  global.applyUiLang('pt-BR');
  check('t pt app.title', global.t('app.title') === 'Criador de Pacotes EC (sem DLL)');
  check('t pt tab.basic', global.t('tab.basic') === '1. Básico');
  check('t pt tab.export', global.t('tab.export') === '7. Exportar');
  check('t pt validation.ok', global.t('validation.ok') === '✓ Todos os campos obrigatórios preenchidos. Pacote parece bom.');
  check('t pt interpolation errorsPrefix', global.t('validation.errorsPrefix', { n: 5 }) === '⚠ 5 problema(s):');
  check('t pt interpolation actionName', global.t('validation.actionName', { n: 2 }) === 'Ação #2: nome é obrigatório.');
  check('t pt scene.location label', global.t('scene.location') === 'Local');
  check('t pt loc.Beach', global.t('loc.Beach') === 'Praia (Praia de Pelican Town)');
  check('t pt safety.romance.adult', global.t('safety.romance.adult') === 'adult — temas adultos (desativa o modo para crianças)');
  check('t pt greeting.heading', global.t('prompts.greeting.heading') === 'Prompt de Sobrescrever Saudação');
  check('t pt greeting.label', global.t('prompts.greeting.label') === 'Texto do Prompt de Sobrescrever Saudação');
  // back to english, verify lookup reverses
  global.applyUiLang('en');
  check('t en restored tab.basic', global.t('tab.basic') === '1. Basics');
  check('t en restored greeting.heading', global.t('prompts.greeting.heading') === 'Greeting Override Prompt');
} else {
  failures++; console.error('FAIL: t()/applyUiLang not exposed for testing');
}

// --- Summary ---
console.log('\n' + (failures === 0 ? 'ALL TESTS PASSED' : failures + ' FAILURE(S)'));
process.exit(failures === 0 ? 0 : 1);
