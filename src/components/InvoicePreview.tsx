import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { InvoiceMeta, Party, Template } from '../../electron/types'
import { computeTotals, formatDateCz, formatMoney, formatQuantity, lineTotal } from '../lib/format'
import { buildSpd } from '../lib/qrPlatba'

interface Props {
  template: Template
  meta: InvoiceMeta
}

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null
  return (
    <div className="inv-row">
      <span className="inv-label">{label}</span>
      <span>{value}</span>
    </div>
  )
}

function PartyHeader({ title, party }: { title: string; party: Party }) {
  return (
    <>
      <div className="inv-dash" />
      <div className="inv-section-title">{title}</div>
      <div className="inv-party-name">{party.name}</div>
      <div className="inv-muted">{party.street}</div>
      <div className="inv-muted">{party.city}</div>
    </>
  )
}

export function InvoicePreview({ template, meta }: Props) {
  const { supplier, customer, items, currency, vatEnabled } = template
  const totals = computeTotals(items, vatEnabled)
  const total = totals.total
  const [qr, setQr] = useState<string | null>(null)

  useEffect(() => {
    const spd = buildSpd({
      bankAccount: supplier.bankAccount,
      amount: total,
      currency,
      variableSymbol: meta.variableSymbol,
      dueDate: meta.dueDate,
      message: `Faktura ${meta.number}`,
    })
    if (!spd) {
      setQr(null)
      return
    }
    let alive = true
    QRCode.toDataURL(spd, { errorCorrectionLevel: 'M', margin: 0, width: 300 })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null))
    return () => {
      alive = false
    }
  }, [supplier.bankAccount, total, currency, meta.variableSymbol, meta.dueDate, meta.number])

  const contacts = [supplier.email, supplier.phone, supplier.web].filter(Boolean)

  return (
    <div className="invoice-page">
      <div className="inv-grid">
        <div />
        <div>
          <div className="inv-title-bar" />
          <h1 className="inv-title">
            Faktura <span>{meta.number}</span>
          </h1>
        </div>

        <div>
          <PartyHeader title="Dodavatel" party={supplier} />
          <div className="inv-block">
            <Row label="IČO" value={supplier.ico} />
            <Row label="DIČ" value={supplier.dic} />
            {!vatEnabled && supplier.vatNote && <div>{supplier.vatNote}</div>}
          </div>
          <div className="inv-block">
            <Row label="Bankovní účet" value={supplier.bankAccount} />
            <Row label="Variabilní symbol" value={meta.variableSymbol} />
            <Row label="Způsob platby" value={supplier.paymentMethod} />
          </div>
        </div>

        <div>
          <PartyHeader title="Odběratel" party={customer} />
          <div className="inv-block">
            <Row label="IČO" value={customer.ico} />
            <Row label="DIČ" value={customer.dic} />
          </div>
          <div className="inv-block">
            <Row label="Datum vystavení" value={formatDateCz(meta.issueDate)} />
            <Row label="Datum splatnosti" value={formatDateCz(meta.dueDate)} />
            {vatEnabled && <Row label="Datum zdan. plnění" value={formatDateCz(meta.taxableDate)} />}
          </div>
        </div>
      </div>

      <table className="inv-items">
        <thead>
          <tr>
            <th colSpan={3} />
            <th className="num">Cena za MJ</th>
            {vatEnabled && <th className="num">DPH</th>}
            <th className="num">{vatEnabled ? 'Bez DPH' : 'Celkem'}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id}>
              <td className="qty">{formatQuantity(it.quantity)}</td>
              <td className="unit">{it.unit}</td>
              <td>{it.description}</td>
              <td className="num">{formatMoney(it.unitPrice, currency)}</td>
              {vatEnabled && <td className="num">{it.vatRate} %</td>}
              <td className="num">{formatMoney(lineTotal(it), currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="inv-summary">
        <div>
          {qr && (
            <figure className="inv-qr">
              <img src={qr} alt="QR Platba" />
              <figcaption>QR Platba</figcaption>
            </figure>
          )}
        </div>
        <div>
          {vatEnabled && (
            <table className="inv-vat">
              <thead>
                <tr>
                  <th>Sazba</th>
                  <th className="num">Základ</th>
                  <th className="num">DPH</th>
                  <th className="num">Celkem</th>
                </tr>
              </thead>
              <tbody>
                {totals.byRate.map((r) => (
                  <tr key={r.rate}>
                    <td>{r.rate} %</td>
                    <td className="num">{formatMoney(r.base, currency)}</td>
                    <td className="num">{formatMoney(r.vat, currency)}</td>
                    <td className="num">{formatMoney(r.total, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="inv-total-bar" />
          {vatEnabled && <div className="inv-total-label">Celkem k úhradě</div>}
          <div className="inv-total">{formatMoney(total, currency)}</div>
        </div>
      </div>

      <footer className="inv-footer">
        {supplier.registryNote} {contacts.join(', ')}
      </footer>
    </div>
  )
}
