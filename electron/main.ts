import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ConfirmOptions, ExportResult, IssuedInvoice, Template } from './types.js'
import { defaultTemplate } from './defaultTemplate.js'
import { normalizeInvoice, normalizeTemplate } from './normalize.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.join(__dirname, '..')
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
const RENDERER_DIST = path.join(APP_ROOT, 'dist')
// Vite copies public/ into dist/ on build; in dev we read it from the source folder.
const PUBLIC_DIR = VITE_DEV_SERVER_URL ? path.join(APP_ROOT, 'public') : RENDERER_DIST

// ---------- JSON storage in the user data folder ----------

const dataFile = (name: string) => path.join(app.getPath('userData'), name)

async function readJson<T>(name: string, fallback: () => T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(dataFile(name), 'utf8')) as T
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    const value = fallback()
    await writeJson(name, value)
    return value
  }
}

async function writeJson(name: string, value: unknown) {
  const file = dataFile(name)
  await fs.mkdir(path.dirname(file), { recursive: true })
  // Write to a temp file then rename, so a crash never leaves a half-written file.
  const tmp = `${file}.tmp`
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8')
  await fs.rename(tmp, file)
}

// First launch: seed from local/templates.json (git-ignored, your real details) when running from
// the repo, otherwise from the made-up example.
async function seedTemplates(): Promise<Template[]> {
  try {
    return JSON.parse(await fs.readFile(path.join(app.getAppPath(), 'local', 'templates.json'), 'utf8')) as Template[]
  } catch {
    return [defaultTemplate()]
  }
}

const readTemplates = async () => {
  const seed = await seedTemplates()
  return (await readJson<Template[]>('templates.json', () => seed)).map(normalizeTemplate)
}
const readHistory = async () => (await readJson<IssuedInvoice[]>('invoices.json', () => [])).map(normalizeInvoice)

// ---------- templates ----------

ipcMain.handle('templates:list', () => readTemplates())

ipcMain.handle('templates:save', async (_e, t: Template) => {
  const list = await readTemplates()
  const saved = { ...t, updatedAt: new Date().toISOString() }
  const idx = list.findIndex((x) => x.id === t.id)
  if (idx >= 0) list[idx] = saved
  else list.push(saved)
  await writeJson('templates.json', list)
  return list
})

ipcMain.handle('templates:remove', async (_e, id: string) => {
  const list = (await readTemplates()).filter((x) => x.id !== id)
  await writeJson('templates.json', list)
  return list
})

// ---------- history ----------

ipcMain.handle('history:list', () => readHistory())

ipcMain.handle('history:setPaid', async (_e, id: string, paid: boolean) => {
  const list = (await readHistory()).map((x) => (x.id === id ? { ...x, paid, updatedAt: new Date().toISOString() } : x))
  await writeJson('invoices.json', list)
  return list
})

ipcMain.handle('history:remove', async (_e, id: string) => {
  const list = (await readHistory()).filter((x) => x.id !== id)
  await writeJson('invoices.json', list)
  return list
})

async function existingPdf(id: string): Promise<string | null> {
  const inv = (await readHistory()).find((x) => x.id === id)
  if (!inv?.pdfPath) return null
  try {
    await fs.access(inv.pdfPath)
    return inv.pdfPath
  } catch {
    return null
  }
}

ipcMain.handle('history:openPdf', async (_e, id: string) => {
  const file = await existingPdf(id)
  if (!file) return { ok: false, error: 'The PDF file no longer exists. Use “Export PDF again”.' }
  const err = await shell.openPath(file)
  return err ? { ok: false, error: err } : { ok: true }
})

ipcMain.handle('history:showPdf', async (_e, id: string) => {
  const file = await existingPdf(id)
  if (!file) return { ok: false, error: 'The PDF file no longer exists. Use “Export PDF again”.' }
  shell.showItemInFolder(file)
  return { ok: true }
})

// ---------- dialogs ----------

ipcMain.handle('dialog:confirm', async (e, opts: ConfirmOptions) => {
  const win = BrowserWindow.fromWebContents(e.sender)
  const box = {
    type: opts.danger ? ('warning' as const) : ('question' as const),
    buttons: [opts.okLabel ?? 'OK', 'Cancel'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    title: 'Invoice Me',
    message: opts.message,
    detail: opts.detail,
  }
  const { response } = win ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box)
  // Hand keyboard focus back to the page so inputs keep accepting typing.
  win?.focus()
  e.sender.focus()
  return response === 0
})

// ---------- PDF export ----------

let lastExportDir: string | null = null

ipcMain.handle('invoice:exportPdf', async (e, invoice: IssuedInvoice): Promise<ExportResult> => {
  const win = BrowserWindow.fromWebContents(e.sender)
  if (!win) return { ok: false, error: 'No window' }

  const safeName = `Faktura ${invoice.number}`.replace(/[<>:"/\\|?*]+/g, '-')
  const startDir = invoice.pdfPath ? path.dirname(invoice.pdfPath) : (lastExportDir ?? app.getPath('documents'))
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Save invoice as PDF',
    defaultPath: path.join(startDir, `${safeName}.pdf`),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  })
  win.focus()
  e.sender.focus()
  if (canceled || !filePath) return { ok: false }

  try {
    // Print CSS (see src/invoice.css) hides the app UI and leaves only the A4 invoice.
    const pdf = await e.sender.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margins: { marginType: 'none' },
    })
    await fs.writeFile(filePath, pdf)
    lastExportDir = path.dirname(filePath)

    // Record in history; an invoice number is unique, so re-exporting replaces the entry.
    const now = new Date().toISOString()
    const history = await readHistory()
    const idx = history.findIndex((x) => x.number === invoice.number)
    const record: IssuedInvoice = {
      ...invoice,
      id: idx >= 0 ? history[idx].id : invoice.id,
      paid: idx >= 0 ? history[idx].paid : invoice.paid,
      createdAt: idx >= 0 ? history[idx].createdAt : now,
      updatedAt: now,
      pdfPath: filePath,
    }
    if (idx >= 0) history[idx] = record
    else history.push(record)
    await writeJson('invoices.json', history)

    void shell.openPath(filePath)
    return { ok: true, path: filePath, history }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
})

// ---------- window ----------

function createWindow() {
  const win = new BrowserWindow({
    width: 1500,
    height: 950,
    minWidth: 1100,
    minHeight: 700,
    title: 'Invoice Me',
    icon: path.join(PUBLIC_DIR, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  if (VITE_DEV_SERVER_URL) win.loadURL(VITE_DEV_SERVER_URL)
  else win.loadFile(path.join(RENDERER_DIST, 'index.html'))
}

// Gives the app its own taskbar entry/icon on Windows instead of the generic Electron one.
if (process.platform === 'win32') app.setAppUserModelId('info.mikele.invoiceme')

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.whenReady().then(createWindow)
