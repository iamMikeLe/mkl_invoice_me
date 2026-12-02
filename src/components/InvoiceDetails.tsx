import type { IssuedInvoice } from '../../electron/types'
import { computeTotals, formatDateCz, formatMoney } from '../lib/format'
import { invoiceStatus } from './Sidebar'

interface Props {
  invoice: IssuedInvoice
  templateExists: boolean
  onOpenPdf: () => void
  onShowPdf: () => void
  onReExport: () => void
  onTogglePaid: () => void
  onEdit: () => void
  onNewFromTemplate: () => void
  onDelete: () => void
}

export function InvoiceDetails({ invoice, templateExists, ...on }: Props) {
  const st = invoiceStatus(invoice)
  const totals = computeTotals(invoice.template.items, invoice.template.vatEnabled)
  const rows: [string, string][] = [
    ['Customer', invoice.customerName],
    ['Template', invoice.templateName + (templateExists ? '' : ' (deleted)')],
    ['Issue date', formatDateCz(invoice.meta.issueDate)],
    ['Due date', formatDateCz(invoice.meta.dueDate)],
    ['Variable symbol', invoice.meta.variableSymbol],
    ...(invoice.template.vatEnabled
      ? ([
          ['Excl. VAT', formatMoney(totals.base, invoice.currency)],
          ['VAT', formatMoney(totals.vat, invoice.currency)],
        ] as [string, string][])
      : []),
    ['Total', formatMoney(invoice.total, invoice.currency)],
    ['PDF', invoice.pdfPath ?? '—'],
    ['Exported', new Date(invoice.updatedAt).toLocaleString('cs-CZ')],
  ]

  return (
    <div className="form">
      <section>
        <div className="section-head">
          <h3>Issued invoice {invoice.number}</h3>
          <span className={`pill ${st}`}>{st === 'open' ? 'unpaid' : st}</span>
        </div>
        <dl className="details">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="button-row">
          <button className={invoice.paid ? '' : 'primary'} onClick={on.onTogglePaid}>
            {invoice.paid ? 'Mark as unpaid' : 'Mark as paid'}
          </button>
          <button onClick={on.onOpenPdf} disabled={!invoice.pdfPath}>Open PDF</button>
          <button onClick={on.onShowPdf} disabled={!invoice.pdfPath}>Show in folder</button>
          <button onClick={on.onReExport}>Export PDF again</button>
        </div>
      </section>

      <section>
        <h3>Next steps</h3>
        <div className="button-row">
          <button onClick={on.onNewFromTemplate}>New invoice from this {templateExists ? 'template' : 'invoice'}</button>
          <button onClick={on.onEdit}>Edit & reissue with the same number</button>
          <button className="danger" onClick={on.onDelete}>Delete from history</button>
        </div>
        <p className="hint">
          “Edit & reissue” loads this invoice into the editor. Exporting it again replaces this history entry. Deleting removes
          the entry only, not the PDF file.
        </p>
      </section>
    </div>
  )
}
