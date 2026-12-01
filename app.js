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
let files = [];
let activePlayer = null;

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
    const css = document.createElement('link');
    css.id = 'runtime-css'; css.rel = 'stylesheet';
    css.href = `https://unpkg.com/@esotericsoftware/spine-player@${version}.*/dist/spine-player.min.css`;
    document.head.append(css);
    const script = document.createElement('script');
    script.id = 'runtime-script'; script.async = true;
    script.src = `https://unpkg.com/@esotericsoftware/spine-player@${version}.*/dist/iife/spine-player.min.js`;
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

openButton.addEventListener('click', async () => {
  const skeleton = files.find(file => /\.(json|skel)$/i.test(file.name));
  const atlas = files.find(file => /\.atlas$/i.test(file.name));
  if (!skeleton || !atlas) return;
  openButton.disabled = true;
  openButton.textContent = 'Đang tải…';
  statusBox.classList.remove('visible');
  try {
    await loadRuntime(versionSelect.value);
    const rawDataURIs = {};
    for (const file of files) rawDataURIs[file.name] = await dataUri(file);
    playerContainer.replaceChildren();
    playerContainer.id = 'player-container';
    stageEmpty.hidden = true;
    activePlayer = new spine.SpinePlayer('player-container', {
      skeleton: skeleton.name,
      atlas: atlas.name,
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
