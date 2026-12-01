const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');
const tar = require('tar');

let mainWindow;
const userData = app.getPath('userData');
const binaryName = process.platform === 'win32' ? 'N_m3u8DL-RE.exe' : 'N_m3u8DL-RE';
const binaryPath = path.join(userData, binaryName);
const settingsPath = path.join(userData, 'settings.json');
let settings = { downloadFolder: path.join(app.getPath('downloads'), 'Amayori Scoolinary') };
let capturedStreams = new Set();

function log(message) {
  console.log(message);
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('log', message);
}

function isScoolinaryUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['scoolinary.com', 'www.scoolinary.com'].includes(url.hostname);
  } catch { return false; }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000, height: 760, minWidth: 760, minHeight: 560,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  mainWindow.loadFile(path.join(__dirname, 'scoolinary.html'));
}

app.whenReady().then(() => {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsPath, 'utf8')) }; } catch {}
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['https://*/*'] }, (details, callback) => {
    try {
      const url = new URL(details.url);
      if (/\.m3u8(?:[?#]|$)/i.test(url.href) && (url.hostname.endsWith('vimeocdn.com') || url.hostname === 'player.vimeo.com')) {
        capturedStreams.add(url.href);
      }
    } catch {}
    callback({});
  });
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('login', async () => {
  const win = new BrowserWindow({ width: 1000, height: 800, parent: mainWindow, webPreferences: { contextIsolation: true, nodeIntegration: false, session: session.defaultSession } });
  await win.loadURL('https://www.scoolinary.com/');
  win.show();
  return true;
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'] });
  if (!result.canceled && result.filePaths[0]) {
    settings.downloadFolder = result.filePaths[0];
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
  }
  return settings.downloadFolder;
});
ipcMain.handle('get-folder', () => settings.downloadFolder);
ipcMain.handle('open-folder', () => shell.openPath(settings.downloadFolder));

ipcMain.handle('install-engine', async () => {
  try {
    log('Controllo l’ultima versione di N_m3u8DL-RE…');
    const response = await fetch('https://api.github.com/repos/nilaoda/N_m3u8DL-RE/releases/latest', { headers: { 'User-Agent': 'Amayori' } });
    if (!response.ok) throw new Error(`GitHub API: ${response.status}`);
    const release = await response.json();
    const platform = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'osx' : 'linux';
    const arch = process.arch === 'arm64' ? ['arm64', 'aarch64'] : ['x64', 'amd64'];
    const asset = release.assets.find(item => {
      const name = item.name.toLowerCase();
      return name.includes(platform) && arch.some(value => name.includes(value)) && /\.(zip|tar\.gz|tgz)$/.test(name);
    });
    if (!asset) throw new Error('Archivio compatibile non trovato per questo sistema.');
    const download = await fetch(asset.browser_download_url);
    if (!download.ok) throw new Error(`Download engine: ${download.status}`);
    const archivePath = path.join(userData, asset.name);
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(archivePath, Buffer.from(await download.arrayBuffer()));
    if (asset.name.endsWith('.zip')) new AdmZip(archivePath).extractAllTo(userData, true);
    else await tar.x({ file: archivePath, cwd: userData });
    fs.unlinkSync(archivePath);
    const findBinary = directory => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isFile() && entry.name === binaryName) return full;
        if (entry.isDirectory() && !['node_modules'].includes(entry.name)) {
          const nested = findBinary(full);
          if (nested) return nested;
        }
      }
      return null;
    };
    const found = findBinary(userData);
    if (!found) throw new Error(`${binaryName} non trovato nell’archivio.`);
    if (found !== binaryPath) fs.copyFileSync(found, binaryPath);
    if (process.platform !== 'win32') fs.chmodSync(binaryPath, 0o755);
    log('Engine installato.');
    return { success: true };
  } catch (error) {
    log(`Installazione engine fallita: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('fetch-course', async (_event, courseUrl) => {
  if (!isScoolinaryUrl(courseUrl) || !new URL(courseUrl).pathname.includes('/courses/')) {
    throw new Error('Inserisci un URL HTTPS di un corso Scoolinary.');
  }
  const win = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, nodeIntegration: false, session: session.defaultSession } });
  try {
    log('Apro la pagina del corso…');
    await win.loadURL(courseUrl);
    const course = await win.webContents.executeJavaScript(`(() => {
      const clean = value => (value || '').replace(/\\s+/g, ' ').trim();
      const title = clean(document.querySelector('h1')?.innerText) || clean(document.title).split('|')[0];
      const links = [...document.querySelectorAll('a[href*="/courses/"][href*="/lessons/"]')];
      const seen = new Set();
      const lessons = links.map(a => ({ title: clean(a.innerText) || clean(a.getAttribute('aria-label')), url: new URL(a.href, location.href).href }))
        .filter(item => item.title && !seen.has(item.url) && seen.add(item.url));
      return { title, lessons };
    })()`);
    if (!course.lessons.length) throw new Error('Nessuna lezione trovata. Verifica di aver effettuato l’accesso e che il corso sia accessibile al tuo account.');
    const origin = new URL(courseUrl).origin;
    course.lessons = course.lessons.filter(item => new URL(item.url).origin === origin);
    log(`Trovate ${course.lessons.length} lezioni: acquisisco gli URL video disponibili…`);
    for (let i = 0; i < course.lessons.length; i++) {
      const lesson = course.lessons[i];
      capturedStreams.clear();
      log(`Lezione ${i + 1}/${course.lessons.length}: ${lesson.title}`);
      await win.loadURL(lesson.url);
      await new Promise(resolve => setTimeout(resolve, 4500));
      try {
        await win.webContents.executeJavaScript(`(() => {
          const nodes = [...document.querySelectorAll('button,[role="button"]')];
          const play = nodes.find(node => /play|riproduci/i.test((node.getAttribute('aria-label') || '') + ' ' + (node.innerText || '')));
          if (play) play.click();
        })()`);
      } catch {}
      if (!capturedStreams.size) await new Promise(resolve => setTimeout(resolve, 5000));
      const streams = [...capturedStreams];
      lesson.streamUrl = streams.find(url => new URL(url).hostname.endsWith('vimeocdn.com') && /playlist\/av|media\.m3u8/i.test(url))
        || streams.find(url => new URL(url).hostname.endsWith('vimeocdn.com'))
        || streams[0] || '';
      if (!lesson.streamUrl) log(`Stream non rilevato per “${lesson.title}”. Riprova dopo aver riprodotto il video nel sito.`);
    }
    return { title: course.title, lessons: course.lessons };
  } finally { win.destroy(); }
});

ipcMain.handle('download-lessons', async (_event, { title, lessons, languages }) => {
  if (!fs.existsSync(binaryPath)) throw new Error('N_m3u8DL-RE non è installato. Usa prima “Installa engine”.');
  const safe = value => String(value).replace(/[\\/:?%*:|"<>]/g, '-').trim() || 'Lezione';
  const selected = lessons.filter(item => item.selected && item.streamUrl);
  if (!selected.length) throw new Error('Seleziona almeno una lezione con stream rilevato.');
  for (let i = 0; i < selected.length; i++) {
    const lesson = selected[i];
    const directory = path.join(settings.downloadFolder, safe(title));
    fs.mkdirSync(directory, { recursive: true });
    const args = [lesson.streamUrl, '--save-dir', directory, '--save-name', `${String(i + 1).padStart(2, '0')}_${safe(lesson.title)}`, '--auto-subtitle-fix', '--sub-format', 'SRT', '--no-ansi-color'];
    if (languages?.length) args.push('--select-subtitle', languages.includes('all') ? 'all' : `lang=${languages.join('|')}:for=all`);
    log(`Download: ${lesson.title}`);
    await new Promise((resolve, reject) => {
      const child = spawn(binaryPath, args, { windowsHide: true });
      child.stdout.on('data', data => log(data.toString().trim()));
      child.stderr.on('data', data => log(data.toString().trim()));
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve() : reject(new Error(`N_m3u8DL-RE terminato con codice ${code}`)));
    });
  }
  log('Download completati.');
  return { success: true };
});
