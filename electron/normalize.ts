import type { IssuedInvoice, InvoiceMeta, Template } from './types.js'

/** Fills in fields added in later versions so older JSON files keep working. */
export function normalizeTemplate(t: Template): Template {
  return {
    ...t,
    vatEnabled: t.vatEnabled ?? false,
    items: (t.items ?? []).map((i) => ({ ...i, vatRate: i.vatRate ?? 21 })),
  }
}

function normalizeMeta(m: InvoiceMeta): InvoiceMeta {
  return { ...m, taxableDate: m.taxableDate ?? m.issueDate }
}

export function normalizeInvoice(inv: IssuedInvoice): IssuedInvoice {
  return {
    ...inv,
    paid: inv.paid ?? false,
    pdfPath: inv.pdfPath ?? null,
    template: normalizeTemplate(inv.template),
    meta: normalizeMeta(inv.meta),
  }
}
