import type { InvoiceMeta, IssuedInvoice, LineItem, Party, Supplier, Template } from '../../electron/types'
import { NumberInput } from './NumberInput'
import {
  addDays,
  applyPattern,
  computeTotals,
  formatMoney,
  hasSequence,
  lineTotal,
  newId,
  nextSequence,
  sequenceOf,
} from '../lib/format'

interface Props {
  draft: Template
  meta: InvoiceMeta
  history: IssuedInvoice[]
  onDraft: (t: Template) => void
  onMeta: (m: InvoiceMeta) => void
}

interface FieldProps {
  label: string
  value: string | number
  onChange: (v: string) => void
  type?: string
  wide?: boolean
  placeholder?: string
  hint?: React.ReactNode
  action?: React.ReactNode
}

function Field({ label, value, onChange, type = 'text', wide, placeholder, hint, action }: FieldProps) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      <div className="field-input">
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          step={type === 'number' ? 'any' : undefined}
        />
        {action}
      </div>
      {hint}
    </label>
  )
}

const VAT_RATES = [21, 12, 0]

/** Number + VS with the next free sequence for the given patterns and issue date. */
function numbered(t: Template, meta: InvoiceMeta, history: IssuedInvoice[], issueDate = meta.issueDate): InvoiceMeta {
  const seq = nextSequence(t.numberPattern, issueDate, history)
  return {
    ...meta,
    number: applyPattern(t.numberPattern, issueDate, seq),
    variableSymbol: applyPattern(t.variableSymbolPattern, issueDate, seq),
  }
}

export function InvoiceForm({ draft, meta, history, onDraft, onMeta }: Props) {
  const setCustomer = (patch: Partial<Party>) => onDraft({ ...draft, customer: { ...draft.customer, ...patch } })
  const setSupplier = (patch: Partial<Supplier>) => onDraft({ ...draft, supplier: { ...draft.supplier, ...patch } })
  const setItem = (id: string, patch: Partial<LineItem>) =>
    onDraft({ ...draft, items: draft.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const addItem = () => {
    const last = draft.items.at(-1)
    onDraft({
      ...draft,
      items: [
        ...draft.items,
        {
          id: newId(),
          quantity: 1,
          unit: last?.unit ?? 'ks',
          description: '',
          unitPrice: last?.unitPrice ?? 0,
          vatRate: last?.vatRate ?? 21,
        },
      ],
    })
  }
  const removeItem = (id: string) => onDraft({ ...draft, items: draft.items.filter((i) => i.id !== id) })
  const moveItem = (idx: number, dir: -1 | 1) => {
    const items = [...draft.items]
    const j = idx + dir
    if (j < 0 || j >= items.length) return
    ;[items[idx], items[j]] = [items[j], items[idx]]
    onDraft({ ...draft, items })
  }

  // Changing the issue date re-derives number, VS, due date and DUZP.
  const setIssueDate = (issueDate: string) => {
    if (!issueDate) return
    onMeta(
      numbered(draft, { ...meta, issueDate, taxableDate: issueDate, dueDate: addDays(issueDate, draft.dueDays) }, history, issueDate),
    )
  }

  // Typing a number that fits the pattern keeps the variable symbol in sync with it.
  const setNumber = (number: string) => {
    const seq = sequenceOf(draft.numberPattern, meta.issueDate, number)
    onMeta({
      ...meta,
      number,
      variableSymbol: seq !== null ? applyPattern(draft.variableSymbolPattern, meta.issueDate, seq) : meta.variableSymbol,
    })
  }

  const setPatterns = (patch: Partial<Pick<Template, 'numberPattern' | 'variableSymbolPattern'>>) => {
    const next = { ...draft, ...patch }
    onDraft(next)
    onMeta(numbered(next, meta, history))
  }

  const issued = history.find((h) => h.number === meta.number.trim())
  const totals = computeTotals(draft.items, draft.vatEnabled)
  const s = draft.supplier
  const c = draft.customer

  return (
    <div className="form">
      <section>
        <h3>Template</h3>
        <div className="grid">
          <Field label="Template name" value={draft.name} onChange={(name) => onDraft({ ...draft, name })} wide />
        </div>
      </section>

      <section>
        <h3>Invoice</h3>
        <div className="grid">
          <Field
            label="Invoice number"
            value={meta.number}
            onChange={setNumber}
            action={
              hasSequence(draft.numberPattern) && (
                <button className="icon" title="Use next free number" onClick={() => onMeta(numbered(draft, meta, history))}>
                  ↻
                </button>
              )
            }
            hint={
              issued && (
                <span className="warn">
                  Already issued to {issued.customerName}. Exporting will replace that invoice in history.
                </span>
              )
            }
          />
          <Field
            label="Variable symbol"
            value={meta.variableSymbol}
            onChange={(variableSymbol) => onMeta({ ...meta, variableSymbol })}
          />
          <Field label="Issue date" type="date" value={meta.issueDate} onChange={setIssueDate} />
          <Field label="Due date" type="date" value={meta.dueDate} onChange={(dueDate) => onMeta({ ...meta, dueDate })} />
          {draft.vatEnabled && (
            <Field
              label="Taxable supply date (DUZP)"
              type="date"
              value={meta.taxableDate}
              onChange={(taxableDate) => onMeta({ ...meta, taxableDate })}
            />
          )}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h3>Items</h3>
          <label className="check">
            <input
              type="checkbox"
              checked={draft.vatEnabled}
              onChange={(e) => onDraft({ ...draft, vatEnabled: e.target.checked })}
            />
            Charge VAT (plátce DPH)
          </label>
        </div>
        <div className="items">
          {draft.items.map((it, idx) => (
            <div className={draft.vatEnabled ? 'item-row vat' : 'item-row'} key={it.id}>
              <label className="desc">
                <span>Description</span>
                <input value={it.description} onChange={(e) => setItem(it.id, { description: e.target.value })} />
              </label>
              <label>
                <span>Qty</span>
                <NumberInput value={it.quantity} onChange={(quantity) => setItem(it.id, { quantity })} />
              </label>
              <label>
                <span>Unit</span>
                <input value={it.unit} onChange={(e) => setItem(it.id, { unit: e.target.value })} />
              </label>
              <label>
                <span>{draft.vatEnabled ? 'Unit price excl. VAT' : 'Unit price'}</span>
                <NumberInput value={it.unitPrice} onChange={(unitPrice) => setItem(it.id, { unitPrice })} />
              </label>
              {draft.vatEnabled && (
                <label>
                  <span>VAT</span>
                  <select value={it.vatRate} onChange={(e) => setItem(it.id, { vatRate: Number(e.target.value) })}>
                    {[...new Set([...VAT_RATES, it.vatRate])].map((r) => (
                      <option key={r} value={r}>
                        {r} %
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="item-total">
                <span>Total</span>
                <strong>{formatMoney(lineTotal(it), draft.currency)}</strong>
              </div>
              <div className="item-actions">
                <button className="icon" title="Move up" onClick={() => moveItem(idx, -1)} disabled={idx === 0}>↑</button>
                <button className="icon" title="Move down" onClick={() => moveItem(idx, 1)} disabled={idx === draft.items.length - 1}>↓</button>
                <button className="icon danger" title="Remove" onClick={() => removeItem(it.id)}>✕</button>
              </div>
            </div>
          ))}
          <div className="items-footer">
            <button onClick={addItem}>+ Add item</button>
            <div className="totals">
              {draft.vatEnabled && (
                <>
                  <span>Excl. VAT</span>
                  <span>{formatMoney(totals.base, draft.currency)}</span>
                  <span>VAT</span>
                  <span>{formatMoney(totals.vat, draft.currency)}</span>
                </>
              )}
              <strong>Total</strong>
              <strong>{formatMoney(totals.total, draft.currency)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h3>Customer (Odběratel)</h3>
        <div className="grid">
          <Field label="Name" value={c.name} onChange={(name) => setCustomer({ name })} wide />
          <Field label="Street" value={c.street} onChange={(street) => setCustomer({ street })} wide />
          <Field label="ZIP & city" value={c.city} onChange={(city) => setCustomer({ city })} wide />
          <Field label="IČO" value={c.ico} onChange={(ico) => setCustomer({ ico })} />
          <Field label="DIČ" value={c.dic} onChange={(dic) => setCustomer({ dic })} />
        </div>
      </section>

      <details>
        <summary>Supplier (Dodavatel)</summary>
        <div className="grid">
          <Field label="Name" value={s.name} onChange={(name) => setSupplier({ name })} wide />
          <Field label="Street" value={s.street} onChange={(street) => setSupplier({ street })} wide />
          <Field label="ZIP & city" value={s.city} onChange={(city) => setSupplier({ city })} wide />
          <Field label="IČO" value={s.ico} onChange={(ico) => setSupplier({ ico })} />
          <Field label="DIČ" value={s.dic} onChange={(dic) => setSupplier({ dic })} placeholder={draft.vatEnabled ? 'Required for VAT invoices' : ''} />
          <Field
            label="Non-VAT note (shown when VAT is off)"
            value={s.vatNote}
            onChange={(vatNote) => setSupplier({ vatNote })}
            placeholder="Neplátce DPH"
          />
          <Field label="Payment method" value={s.paymentMethod} onChange={(paymentMethod) => setSupplier({ paymentMethod })} />
          <Field label="Bank account (or IBAN)" value={s.bankAccount} onChange={(bankAccount) => setSupplier({ bankAccount })} wide />
          <Field label="Footer note" value={s.registryNote} onChange={(registryNote) => setSupplier({ registryNote })} wide />
          <Field label="Email" value={s.email} onChange={(email) => setSupplier({ email })} />
          <Field label="Phone" value={s.phone} onChange={(phone) => setSupplier({ phone })} />
          <Field label="Web" value={s.web} onChange={(web) => setSupplier({ web })} />
        </div>
      </details>

      <details>
        <summary>Numbering & payment terms</summary>
        <div className="grid">
          <Field label="Currency" value={draft.currency} onChange={(currency) => onDraft({ ...draft, currency: currency.toUpperCase() })} />
          <label className="field">
            <span>Due in (days)</span>
            <NumberInput
              integer
              min={0}
              value={draft.dueDays}
              onChange={(dueDays) => {
                onDraft({ ...draft, dueDays })
                onMeta({ ...meta, dueDate: addDays(meta.issueDate, dueDays) })
              }}
            />
          </label>
          <Field label="Number pattern" value={draft.numberPattern} onChange={(numberPattern) => setPatterns({ numberPattern })} />
          <Field
            label="Variable symbol pattern"
            value={draft.variableSymbolPattern}
            onChange={(variableSymbolPattern) => setPatterns({ variableSymbolPattern })}
          />
        </div>
        <p className="hint">
          {'{YYYY}'}, {'{YY}'}, {'{MM}'}, {'{DD}'} come from the issue date. {'{N}'}, {'{NN}'}, {'{NNN}'} is the invoice
          sequence, padded with zeros. It continues from the highest issued invoice with the same pattern, so{' '}
          <code>ML{'{YYYY}'}-{'{NN}'}</code> restarts at 01 each year. Invoices from all templates that share a pattern use one series.
        </p>
        {!hasSequence(draft.numberPattern) && (
          <p className="hint warn">This number pattern has no {'{N}'} token, so numbers won’t auto-increment.</p>
        )}
      </details>
    </div>
  )
}
