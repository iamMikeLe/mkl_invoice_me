import type { InvoiceMeta, IssuedInvoice, LineItem, Template } from '../../electron/types'

export function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('cs-CZ', { style: 'currency', currency }).format(value)
  } catch {
    return `${value.toFixed(2)} ${currency}`
  }
}

export function formatQuantity(q: number): string {
  return new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 3 }).format(q)
}

/** "2026-11-09" -> "09. 11. 2026" */
export function formatDateCz(iso: string): string {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}. ${m}. ${y}`
}

export function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toIsoDate(new Date(y, m - 1, d + days))
}

export function newId(): string {
  return crypto.randomUUID()
}

// ---------- money ----------

const round2 = (n: number) => Math.round(n * 100) / 100

/** Line amount without VAT. */
export function lineTotal(item: LineItem): number {
  return round2(item.quantity * item.unitPrice)
}

export interface VatRow {
  rate: number
  base: number
  vat: number
  total: number
}

export interface Totals {
  base: number
  vat: number
  total: number
  byRate: VatRow[] // empty when VAT is off
}

/** VAT is calculated per rate from the summed bases (not per line), as is usual on Czech invoices. */
export function computeTotals(items: LineItem[], vatEnabled: boolean): Totals {
  const base = round2(items.reduce((s, i) => s + lineTotal(i), 0))
  if (!vatEnabled) return { base, vat: 0, total: base, byRate: [] }

  const bases = new Map<number, number>()
  for (const i of items) bases.set(i.vatRate, (bases.get(i.vatRate) ?? 0) + lineTotal(i))
  const byRate = [...bases.entries()]
    .sort(([a], [b]) => b - a)
    .map(([rate, b]) => {
      const rb = round2(b)
      const vat = round2((rb * rate) / 100)
      return { rate, base: rb, vat, total: round2(rb + vat) }
    })
  const vat = round2(byRate.reduce((s, r) => s + r.vat, 0))
  return { base, vat, total: round2(base + vat), byRate }
}

// ---------- numbering ----------

const SEQ_TOKEN = /\{(N+)\}/g
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function applyDates(pattern: string, iso: string): string {
  const [y, m, d] = iso.split('-')
  return pattern.replaceAll('{YYYY}', y).replaceAll('{YY}', y.slice(2)).replaceAll('{MM}', m).replaceAll('{DD}', d)
}

export const hasSequence = (pattern: string) => /\{N+\}/.test(pattern)

/** Resolves date tokens and the {N…} sequence token (zero-padded to the number of N's). */
export function applyPattern(pattern: string, iso: string, seq = 1): string {
  return applyDates(pattern, iso).replace(SEQ_TOKEN, (_, ns: string) => String(seq).padStart(ns.length, '0'))
}

/**
 * Extracts the sequence number from `value` if it was produced by `pattern` for the
 * same date tokens (so a pattern with {YYYY} restarts the sequence every year).
 */
export function sequenceOf(pattern: string, iso: string, value: string): number | null {
  if (!hasSequence(pattern)) return null
  const resolved = applyDates(pattern, iso)
  const parts = resolved.split(/\{N+\}/)
  const re = new RegExp('^' + parts.map(escapeRe).join('(\\d+)') + '$')
  const m = value.match(re)
  return m ? Number(m[1]) : null
}

/** Next free sequence number for this pattern, based on issued invoices. */
export function nextSequence(pattern: string, iso: string, history: IssuedInvoice[]): number {
  let max = 0
  for (const inv of history) {
    const n = sequenceOf(pattern, iso, inv.number)
    if (n !== null && n > max) max = n
  }
  return max + 1
}

/** Fresh per-invoice values for a template, dated today, with the next free number. */
export function metaFor(t: Template, history: IssuedInvoice[], issueDate = toIsoDate(new Date())): InvoiceMeta {
  const seq = nextSequence(t.numberPattern, issueDate, history)
  return {
    number: applyPattern(t.numberPattern, issueDate, seq),
    variableSymbol: applyPattern(t.variableSymbolPattern, issueDate, seq),
    issueDate,
    dueDate: addDays(issueDate, t.dueDays),
    taxableDate: issueDate,
  }
}
