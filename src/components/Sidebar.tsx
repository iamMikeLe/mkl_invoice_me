import { useMemo, useState } from 'react'
import type { IssuedInvoice, Template } from '../../electron/types'
import { formatDateCz, formatMoney, toIsoDate } from '../lib/format'

export type SidebarTab = 'templates' | 'history'

interface Props {
  tab: SidebarTab
  onTab: (t: SidebarTab) => void
  templates: Template[]
  history: IssuedInvoice[]
  selectedTemplateId: string | null
  selectedInvoiceId: string | null
  onSelectTemplate: (id: string) => void
  onSelectInvoice: (id: string) => void
  onNewTemplate: () => void
}

export function invoiceStatus(inv: IssuedInvoice): 'paid' | 'overdue' | 'open' {
  if (inv.paid) return 'paid'
  return inv.dueDate < toIsoDate(new Date()) ? 'overdue' : 'open'
}

const STATUS_LABEL = { paid: 'paid', overdue: 'overdue', open: 'unpaid' } as const

export function Sidebar(p: Props) {
  const [query, setQuery] = useState('')

  const templates = useMemo(() => [...p.templates].sort((a, b) => a.name.localeCompare(b.name, 'cs')), [p.templates])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = p.history
      .filter((h) => !q || `${h.number} ${h.customerName} ${h.templateName}`.toLowerCase().includes(q))
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number))
    const byYear = new Map<string, IssuedInvoice[]>()
    for (const inv of list) {
      const y = inv.issueDate.slice(0, 4)
      byYear.set(y, [...(byYear.get(y) ?? []), inv])
    }
    return [...byYear.entries()]
  }, [p.history, query])

  return (
    <aside className="sidebar">
      <div className="tabs">
        <button className={p.tab === 'templates' ? 'tab active' : 'tab'} onClick={() => p.onTab('templates')}>
          Templates
        </button>
        <button className={p.tab === 'history' ? 'tab active' : 'tab'} onClick={() => p.onTab('history')}>
          History <span className="count">{p.history.length}</span>
        </button>
      </div>

      {p.tab === 'templates' ? (
        <>
          <div className="sidebar-head">
            <button className="primary small wide" onClick={p.onNewTemplate}>+ New template</button>
          </div>
          <ul>
            {templates.map((t) => (
              <li key={t.id}>
                <button
                  className={t.id === p.selectedTemplateId && !p.selectedInvoiceId ? 'tpl active' : 'tpl'}
                  onClick={() => p.onSelectTemplate(t.id)}
                >
                  <span className="tpl-name">{t.name || 'Untitled'}</span>
                  <span className="tpl-sub">{t.customer.name || '—'}</span>
                </button>
              </li>
            ))}
            {templates.length === 0 && <li className="empty">No templates yet.</li>}
          </ul>
        </>
      ) : (
        <>
          <div className="sidebar-head">
            <input placeholder="Search number or client…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <ul>
            {groups.map(([year, invoices]) => {
              const sum = new Map<string, number>()
              for (const i of invoices) sum.set(i.currency, (sum.get(i.currency) ?? 0) + i.total)
              return (
                <li key={year}>
                  <div className="year">
                    <span>{year}</span>
                    <span>{[...sum].map(([cur, v]) => formatMoney(v, cur)).join(' + ')}</span>
                  </div>
                  <ul>
                    {invoices.map((inv) => {
                      const st = invoiceStatus(inv)
                      return (
                        <li key={inv.id}>
                          <button
                            className={inv.id === p.selectedInvoiceId ? 'tpl active' : 'tpl'}
                            onClick={() => p.onSelectInvoice(inv.id)}
                          >
                            <span className="inv-line">
                              <span className="tpl-name">{inv.number}</span>
                              <span className={`pill ${st}`}>{STATUS_LABEL[st]}</span>
                            </span>
                            <span className="tpl-sub">{inv.customerName}</span>
                            <span className="inv-line tpl-sub">
                              <span>{formatDateCz(inv.issueDate)}</span>
                              <span>{formatMoney(inv.total, inv.currency)}</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </li>
              )
            })}
            {groups.length === 0 && (
              <li className="empty">{p.history.length ? 'No matches.' : 'Exported invoices will appear here.'}</li>
            )}
          </ul>
        </>
      )}
    </aside>
  )
}
