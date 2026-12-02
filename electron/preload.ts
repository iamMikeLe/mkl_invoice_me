import { contextBridge, ipcRenderer } from 'electron'
import type { ConfirmOptions, ElectronAPI, IssuedInvoice, Template } from './types.js'

const api: ElectronAPI = {
  templates: {
    list: () => ipcRenderer.invoke('templates:list'),
    save: (t: Template) => ipcRenderer.invoke('templates:save', t),
    remove: (id: string) => ipcRenderer.invoke('templates:remove', id),
  },
  history: {
    list: () => ipcRenderer.invoke('history:list'),
    setPaid: (id: string, paid: boolean) => ipcRenderer.invoke('history:setPaid', id, paid),
    remove: (id: string) => ipcRenderer.invoke('history:remove', id),
    openPdf: (id: string) => ipcRenderer.invoke('history:openPdf', id),
    showPdf: (id: string) => ipcRenderer.invoke('history:showPdf', id),
  },
  confirm: (opts: ConfirmOptions) => ipcRenderer.invoke('dialog:confirm', opts),
  exportPdf: (invoice: IssuedInvoice) => ipcRenderer.invoke('invoice:exportPdf', invoice),
}

contextBridge.exposeInMainWorld('electronAPI', api)
