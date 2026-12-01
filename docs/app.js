const assetInput = document.querySelector('#asset-input');
const folderInput = document.querySelector('#folder-input');
const dropzone = document.querySelector('#dropzone');
const fileList = document.querySelector('#file-list');
const fileCount = document.querySelector('#file-count');
const openButton = document.querySelector('#open-button');
const clearButton = document.querySelector('#clear-button');
const statusBox = document.querySelector('#status');
const stageEmpty = document.querySelector('#stage-empty');
const playerContainer = document.querySelector('#player-container');
const versionSelect = document.querySelector('#runtime-version');
const libraryGroup = document.querySelector('#library-group');
const libraryCharacter = document.querySelector('#library-character');
const loadHostedButton = document.querySelector('#load-hosted-button');
const rawAssetRoot = 'https://raw.githubusercontent.com/lesuankiet201-hash/spine-viewer/main/assets/';
let files = [];
let activePlayer = null;
let catalogItems = [];

function populateLibrary() {
  const groups = [...new Set(catalogItems.map(item => item.title.split(' / ')[0]))];
  libraryGroup.replaceChildren(new Option('Tất cả bộ Spine', 'all'));
  for (const group of groups) libraryGroup.add(new Option(group, group));
  updateCharacterOptions();
}

function updateCharacterOptions() {
  const group = libraryGroup.value;
  const choices = catalogItems.filter(item => group === 'all' || item.title.startsWith(`${group} / `));
  libraryCharacter.replaceChildren(new Option(`Chọn nhân vật (${choices.length})`, ''));
  for (let index = 0; index < choices.length; index++) {
    const item = choices[index];
    libraryCharacter.add(new Option(item.title, String(catalogItems.indexOf(item))));
  }
  libraryCharacter.disabled = choices.length === 0;
  loadHostedButton.disabled = choices.length === 0;
}

async function loadLibrary() {
  try {
    const response = await fetch('./asset-catalog.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    catalogItems = (await response.json()).items || [];
    populateLibrary();
  } catch (error) {
    libraryGroup.replaceChildren(new Option('Không tải được thư viện', ''));
    libraryCharacter.disabled = true;
    showStatus(`Không đọc được danh sách Spine đã tải lên GitHub. ${error.message || ''}`);
  }
}

libraryGroup.addEventListener('change', updateCharacterOptions);
loadHostedButton.addEventListener('click', async () => {
  const item = catalogItems[Number(libraryCharacter.value)];
  if (!item) return;
  loadHostedButton.disabled = true;
  loadHostedButton.textContent = 'Đang tải nhân vật…';
  try {
    const paths = [...new Set([item.skeleton, item.atlas, ...item.textures])];
    const remoteFiles = await Promise.all(paths.map(async path => {
      const url = rawAssetRoot + path.split('/').map(encodeURIComponent).join('/');
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Không tải được ${path} (HTTP ${response.status})`);
      return new File([await response.arrayBuffer()], path.split('/').pop());
    }));
    if (item.version && [...versionSelect.options].some(option => option.value === item.version)) versionSelect.value = item.version;
    setFiles(remoteFiles);
  } catch (error) {
    showStatus(`Tải asset từ GitHub thất bại. ${error.message || 'Kiểm tra kết nối rồi thử lại.'}`);
  } finally {
    loadHostedButton.disabled = false;
    loadHostedButton.innerHTML = 'Mở nhân vật từ GitHub <span>↗</span>';
  }
});
loadLibrary();

function showStatus(message) {
  statusBox.textContent = message;
  statusBox.classList.add('visible');
}

function setFiles(incoming) {
  files = [...incoming].filter(file => /\.(json|skel|atlas|png|webp|jpe?g)$/i.test(file.name));
  fileCount.textContent = String(files.length).padStart(2, '0');
  fileList.replaceChildren();
  if (!files.length) {
    fileList.innerHTML = '<div class="empty-files">Chưa có file nào</div>';
  } else {
    for (const file of files) {
      const row = document.createElement('div');
      row.className = 'file-item';
      const ext = file.name.split('.').pop().toUpperCase();
      row.innerHTML = `<span class="file-badge">${ext}</span>`;
      const name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = file.webkitRelativePath || file.name;
      name.title = name.textContent;
      row.append(name);
      fileList.append(row);
    }
  }
  const hasSkeleton = files.some(file => /\.(json|skel)$/i.test(file.name));
  const hasAtlas = files.some(file => /\.atlas$/i.test(file.name));
  openButton.disabled = !(hasSkeleton && hasAtlas);
  clearButton.hidden = files.length === 0;
  if (files.length && !(hasSkeleton && hasAtlas)) showStatus('Cần chọn đủ file skeleton (.json hoặc .skel) và file texture atlas (.atlas).');
  else statusBox.classList.remove('visible');
}

assetInput.addEventListener('change', event => setFiles(event.target.files));
folderInput.addEventListener('change', event => setFiles(event.target.files));
for (const eventName of ['dragenter', 'dragover']) dropzone.addEventListener(eventName, event => { event.preventDefault(); dropzone.classList.add('dragover'); });
for (const eventName of ['dragleave', 'drop']) dropzone.addEventListener(eventName, event => { event.preventDefault(); dropzone.classList.remove('dragover'); });
dropzone.addEventListener('drop', event => setFiles(event.dataTransfer.files));

function loadRuntime(version) {
  return new Promise((resolve, reject) => {
    if (window.spine?.SpinePlayer && window.__spineRuntimeVersion === version) return resolve();
    document.querySelector('#runtime-css')?.remove();
    document.querySelector('#runtime-script')?.remove();
    delete window.spine;
    const legacy38 = version === '3.8';
    const css = document.createElement('link');
    css.id = 'runtime-css'; css.rel = 'stylesheet';
    css.href = legacy38
      ? 'https://raw.githubusercontent.com/EsotericSoftware/spine-runtimes/3.8/spine-ts/player/css/spine-player.css'
      : `https://unpkg.com/@esotericsoftware/spine-player@${version}.*/dist/spine-player.min.css`;
    document.head.append(css);
    const script = document.createElement('script');
    script.id = 'runtime-script'; script.async = true;
    script.src = legacy38
      ? 'https://raw.githubusercontent.com/EsotericSoftware/spine-runtimes/3.8/spine-ts/build/spine-player.js'
      : `https://unpkg.com/@esotericsoftware/spine-player@${version}.*/dist/iife/spine-player.min.js`;
    script.onload = () => { window.__spineRuntimeVersion = version; resolve(); };
    script.onerror = () => reject(new Error(`Không tải được runtime Spine ${version}. Kiểm tra kết nối mạng rồi thử lại.`));
    document.head.append(script);
  });
}

async function dataUri(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  const ext = file.name.split('.').pop().toLowerCase();
  const mime = ext === 'json' ? 'application/json' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'application/octet-stream';
  return `data:${mime};base64,${btoa(binary)}`;
}

function exportDirectory(file) {
  const path = file.webkitRelativePath || file.name;
  return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
}

function chooseAssets() {
  const skeletons = files.filter(file => /\.(json|skel)$/i.test(file.name));
  const atlases = files.filter(file => /\.atlas$/i.test(file.name));
  if (!skeletons.length || !atlases.length) return {};
  const pairedSkeleton = skeletons.find(skeleton => atlases.some(atlas => exportDirectory(atlas) === exportDirectory(skeleton)));
  const skeleton = pairedSkeleton || skeletons[0];
  const sameDirectoryAtlases = atlases.filter(atlas => exportDirectory(atlas) === exportDirectory(skeleton));
  const baseName = skeleton.name.replace(/\.(json|skel)$/i, '').replace(/-(pro|ess)$/i, '');
  const atlas = sameDirectoryAtlases.find(file => file.name.replace(/\.atlas$/i, '') === baseName)
    || sameDirectoryAtlases.find(file => /-pma\.atlas$/i.test(file.name) && /-ess\.(json|skel)$/i.test(skeleton.name))
    || sameDirectoryAtlases[0]
    || atlases[0];
  return { skeleton, atlas };
}

async function matchRuntimeToExport(skeleton) {
  if (!skeleton.name.toLowerCase().endsWith('.json')) return;
  try {
    const data = JSON.parse(await skeleton.text());
    const version = String(data.skeleton?.spine || '').match(/^(\d+\.\d+)/)?.[1];
    if ([...versionSelect.options].some(option => option.value === version)) versionSelect.value = version;
  } catch { /* Keep the version chosen by the user when export metadata is missing. */ }
}

openButton.addEventListener('click', async () => {
  const { skeleton, atlas } = chooseAssets();
  if (!skeleton || !atlas) return;
  openButton.disabled = true;
  openButton.textContent = 'Đang tải…';
  statusBox.classList.remove('visible');
  try {
    await matchRuntimeToExport(skeleton);
    await loadRuntime(versionSelect.value);
    const textureNames = new Set((await atlas.text()).split(/\r?\n/).filter(line => /\.(png|webp|jpe?g)$/i.test(line.trim())).map(line => line.trim().split(/[\\/]/).pop()));
    const exportFiles = files.filter(file => exportDirectory(file) === exportDirectory(skeleton));
    const filesForPlayer = exportFiles.length ? exportFiles : files;
    const rawDataURIs = {};
    for (const file of filesForPlayer) {
      if (file === skeleton || file === atlas || textureNames.has(file.name)) rawDataURIs[file.name] = await dataUri(file);
    }
    playerContainer.replaceChildren();
    playerContainer.id = 'player-container';
    stageEmpty.hidden = true;
    const legacy38 = versionSelect.value === '3.8';
    const skeletonConfig = legacy38
      ? (skeleton.name.toLowerCase().endsWith('.json') ? { jsonUrl: skeleton.name } : { skelUrl: skeleton.name })
      : { skeleton: skeleton.name };
    activePlayer = new spine.SpinePlayer('player-container', {
      ...skeletonConfig,
      ...(legacy38 ? { atlasUrl: atlas.name } : { atlas: atlas.name }),
      rawDataURIs,
      alpha: true,
      backgroundColor: '#00000000',
      showControls: true,
      premultipliedAlpha: true,
      success: () => statusBox.classList.remove('visible'),
      error: (_player, reason) => showStatus(`Spine không mở được bộ asset này. ${reason || 'Hãy kiểm tra phiên bản runtime và file atlas.'}`)
    });
  } catch (error) {
    showStatus(error.message || 'Có lỗi khi mở asset Spine.');
  } finally {
    openButton.disabled = false;
    openButton.innerHTML = '<span>▶</span> Mở animation';
  }
});

clearButton.addEventListener('click', () => {
  files = [];
  assetInput.value = '';
  folderInput.value = '';
  playerContainer.replaceChildren();
  stageEmpty.hidden = false;
  statusBox.classList.remove('visible');
  setFiles([]);
});
