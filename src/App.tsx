import { useEffect, useMemo, useRef, useState } from 'react'
import type { InvoiceMeta, IssuedInvoice, Template } from '../electron/types'
import { InvoiceDetails } from './components/InvoiceDetails'
import { InvoiceForm } from './components/InvoiceForm'
import { InvoicePreview } from './components/InvoicePreview'
import { Sidebar, type SidebarTab } from './components/Sidebar'
import { computeTotals, metaFor, newId } from './lib/format'

const api = window.electronAPI

const sameContent = (a: Template, b: Template) =>
  JSON.stringify({ ...a, updatedAt: '' }) === JSON.stringify({ ...b, updatedAt: '' })

function blankFrom(base: Template | null): Template {
  return {
    id: newId(),
    name: 'New template',
    supplier: base
      ? structuredClone(base.supplier)
      : { name: '', street: '', city: '', ico: '', dic: '', vatNote: 'Neplátce DPH', bankAccount: '', paymentMethod: 'Převodem', registryNote: '', email: '', phone: '', web: '' },
    customer: { name: '', street: '', city: '', ico: '', dic: '' },
    items: [{ id: newId(), quantity: 1, unit: 'MD', description: '', unitPrice: base?.items[0]?.unitPrice ?? 0, vatRate: 21 }],
    currency: base?.currency ?? 'CZK',
    vatEnabled: base?.vatEnabled ?? false,
    dueDays: base?.dueDays ?? 14,
    // Sharing the pattern keeps all clients on one continuous number series.
    numberPattern: base?.numberPattern ?? '{YYYY}-{NNN}',
    variableSymbolPattern: base?.variableSymbolPattern ?? '{YYYY}{NNN}',
    updatedAt: new Date().toISOString(),
  }
}

type Status = { kind: 'ok' | 'error'; text: string }

export default function App() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [history, setHistory] = useState<IssuedInvoice[]>([])
  const [draft, setDraft] = useState<Template | null>(null)
  const [meta, setMeta] = useState<InvoiceMeta | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [tab, setTab] = useState<SidebarTab>('templates')
  const [status, setStatus] = useState<Status | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(0.7)

  // Scale the A4 preview (210mm ≈ 794px) to fit the preview pane width.
  useEffect(() => {
    const el = previewRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      setZoom(Math.min(1.2, Math.max(0.3, (entry.contentRect.width - 4) / 794)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    Promise.all([api.templates.list(), api.history.list()]).then(([tpls, hist]) => {
      setTemplates(tpls)
      setHistory(hist)
      if (tpls[0]) load(tpls[0], hist)
    })
  }, [])

  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setStatus(null), status.kind === 'error' ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [status])

  const viewing = history.find((h) => h.id === viewingId) ?? null
  const saved = useMemo(() => templates.find((t) => t.id === draft?.id) ?? null, [templates, draft?.id])
  const isNew = draft !== null && saved === null
  const dirty = draft !== null && (isNew || !sameContent(draft, saved!))

  function load(t: Template, hist = history) {
    setDraft(structuredClone(t))
    setMeta(metaFor(t, hist))
    setViewingId(null)
  }

  const confirmDiscard = async () =>
    !dirty ||
    (await api.confirm({
      message: 'Discard unsaved template changes?',
      detail: `“${draft?.name}” has changes that are not saved.`,
      okLabel: 'Discard',
      danger: true,
    }))

  // ---------- templates ----------

  async function selectTemplate(id: string) {
    if (id === draft?.id) {
      setViewingId(null) // back to the editor, keeping the current draft
      return
    }
    if (!(await confirmDiscard())) return
    const t = templates.find((x) => x.id === id)
    if (t) load(t)
  }

  async function createNew() {
    if (!(await confirmDiscard())) return
    setTab('templates')
    load(blankFrom(draft))
  }

  async function save() {
    if (!draft) return
    setTemplates(await api.templates.save(draft))
    setStatus({ kind: 'ok', text: `Template “${draft.name}” saved.` })
  }

  async function saveAsNew() {
    if (!draft) return
    const copy: Template = { ...structuredClone(draft), id: newId(), name: `${draft.name} (copy)` }
    setTemplates(await api.templates.save(copy))
    setDraft(copy)
    setStatus({ kind: 'ok', text: `Saved as “${copy.name}”. Rename it in the Template name field.` })
  }

  async function removeTemplate() {
    if (!draft) return
    if (isNew) {
      if (templates[0]) load(templates[0])
      else setDraft(null)
      return
    }
    const ok = await api.confirm({
      message: `Delete template “${draft.name}”?`,
      detail: 'Issued invoices stay in history.',
      okLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    const list = await api.templates.remove(draft.id)
    setTemplates(list)
    if (list[0]) load(list[0])
    else {
      setDraft(null)
      setMeta(null)
    }
  }

  // ---------- export ----------

  async function exportInvoice(template: Template, invMeta: InvoiceMeta, existing: IssuedInvoice | null) {
    const number = invMeta.number.trim()
    if (!number) {
      setStatus({ kind: 'error', text: 'Invoice number is empty.' })
      return
    }
    const clash = history.find((h) => h.number === number)
    if (clash && clash.id !== existing?.id) {
      const ok = await api.confirm({
        message: `Invoice ${number} was already issued. Replace it in history?`,
        detail: `Issued to ${clash.customerName} on ${clash.issueDate}.`,
        okLabel: 'Replace',
        danger: true,
      })
      if (!ok) return
    }
    const invoice: IssuedInvoice = {
      id: existing?.id ?? newId(),
      number,
      templateId: template.id,
      templateName: template.name,
      customerName: template.customer.name,
      issueDate: invMeta.issueDate,
      dueDate: invMeta.dueDate,
      total: computeTotals(template.items, template.vatEnabled).total,
      currency: template.currency,
      paid: existing?.paid ?? false,
      pdfPath: existing?.pdfPath ?? clash?.pdfPath ?? null,
      template: structuredClone(template),
      meta: { ...invMeta, number },
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const res = await api.exportPdf(invoice)
    if (res.error) setStatus({ kind: 'error', text: `Export failed: ${res.error}` })
    if (!res.ok || !res.history) return

    setHistory(res.history)
    setStatus({ kind: 'ok', text: `Invoice ${number} recorded and saved as ${res.path?.split(/[\\/]/).pop()}` })
    // Show the issued invoice. The editor is ready with the next free number.
    const recorded = res.history.find((h) => h.number === number)
    if (recorded) {
      setViewingId(recorded.id)
      setTab('history')
    }
    if (!existing && draft && template.id === draft.id) setMeta(metaFor(draft, res.history))
  }

  // ---------- history ----------

  function selectInvoice(id: string) {
    setViewingId(id)
  }

  async function togglePaid(inv: IssuedInvoice) {
    setHistory(await api.history.setPaid(inv.id, !inv.paid))
  }

  async function deleteInvoice(inv: IssuedInvoice) {
    const ok = await api.confirm({
      message: `Remove invoice ${inv.number} from history?`,
      detail: 'The PDF file is kept.',
      okLabel: 'Remove',
      danger: true,
    })
    if (!ok) return
    const list = await api.history.remove(inv.id)
    setHistory(list)
    setViewingId(null)
  }

  async function openPdf(inv: IssuedInvoice, reveal: boolean) {
    const res = reveal ? await api.history.showPdf(inv.id) : await api.history.openPdf(inv.id)
    if (!res.ok) setStatus({ kind: 'error', text: res.error ?? 'Could not open the PDF.' })
  }

  async function newFromInvoice(inv: IssuedInvoice) {
    if (!(await confirmDiscard())) return
    const tpl = templates.find((t) => t.id === inv.templateId)
    // If the template was deleted, start a new unsaved template from the invoice snapshot.
    load(tpl ?? { ...structuredClone(inv.template), id: newId(), name: inv.templateName })
    setTab('templates')
  }

  async function editInvoice(inv: IssuedInvoice) {
    if (!(await confirmDiscard())) return
    setDraft(structuredClone(inv.template))
    setMeta(structuredClone(inv.meta))
    setViewingId(null)
    setTab('templates')
  }

  // ---------- render ----------

  const previewTemplate = viewing?.template ?? draft
  const previewMeta = viewing?.meta ?? meta

  return (
    <div className="app">
      <div className="app-chrome">
        <Sidebar
          tab={tab}
          onTab={setTab}
          templates={templates}
          history={history}
          selectedTemplateId={draft?.id ?? null}
          selectedInvoiceId={viewingId}
          onSelectTemplate={selectTemplate}
          onSelectInvoice={selectInvoice}
          onNewTemplate={createNew}
        />

        <main className="editor">
          {viewing ? (
            <>
              <div className="toolbar">
                <div className="toolbar-title">Invoice {viewing.number}</div>
                <div className="toolbar-actions">
                  <button onClick={() => setViewingId(null)} disabled={!draft}>← Back to editor</button>
                </div>
              </div>
              <div className="editor-scroll">
                <InvoiceDetails
                  invoice={viewing}
                  templateExists={templates.some((t) => t.id === viewing.templateId)}
                  onOpenPdf={() => openPdf(viewing, false)}
                  onShowPdf={() => openPdf(viewing, true)}
                  onReExport={() => exportInvoice(viewing.template, viewing.meta, viewing)}
                  onTogglePaid={() => togglePaid(viewing)}
                  onEdit={() => editInvoice(viewing)}
                  onNewFromTemplate={() => newFromInvoice(viewing)}
                  onDelete={() => deleteInvoice(viewing)}
                />
              </div>
            </>
          ) : draft && meta ? (
            <>
              <div className="toolbar">
                <div className="toolbar-title">
                  {draft.name || 'Untitled'}
                  {dirty && <span className="badge">{isNew ? 'not saved' : 'modified'}</span>}
                </div>
                <div className="toolbar-actions">
                  {!isNew && dirty && <button onClick={() => saved && load(saved)}>Revert</button>}
                  <button onClick={saveAsNew}>Save as new</button>
                  <button onClick={save} disabled={!dirty}>Save</button>
                  <button className="danger" onClick={removeTemplate}>{isNew ? 'Discard' : 'Delete'}</button>
                </div>
              </div>
              <div className="editor-scroll">
                <InvoiceForm draft={draft} meta={meta} history={history} onDraft={setDraft} onMeta={setMeta} />
              </div>
            </>
          ) : (
            <div className="empty-state">
              <p>No template selected.</p>
              <button className="primary" onClick={createNew}>Create a template</button>
            </div>
          )}
        </main>
      </div>

      <section className="preview-pane">
        <div className="preview-toolbar app-chrome">
          <span>{viewing ? `Preview · issued ${viewing.number}` : 'Preview'}</span>
          {!viewing && (
            <button className="primary" onClick={() => draft && meta && exportInvoice(draft, meta, null)} disabled={!draft}>
              Export PDF & record
            </button>
          )}
        </div>
        <div className="preview-scroll">
          <div ref={previewRef} />
          {previewTemplate && previewMeta && (
            <div className="preview-scale" style={{ zoom }}>
              <InvoicePreview template={previewTemplate} meta={previewMeta} />
            </div>
          )}
        </div>
      </section>

      {status && <div className={`toast app-chrome ${status.kind}`}>{status.text}</div>}
    </div>
  )
}
