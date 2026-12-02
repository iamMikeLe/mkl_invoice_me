// Shared between main, preload and renderer.

export interface Party {
  name: string
  street: string
  city: string // e.g. "141 00 Praha - Záběhlice"
  ico: string
  dic: string
}

export interface Supplier extends Party {
  vatNote: string // shown when VAT is off, e.g. "Neplátce DPH"
  bankAccount: string // "123456789/0100" or an IBAN
  paymentMethod: string // e.g. "Převodem"
  registryNote: string // e.g. "Fyzická osoba zapsaná v živnostenském rejstříku."
  email: string
  phone: string
  web: string
}

export interface LineItem {
  id: string
  quantity: number
  unit: string
  description: string
  unitPrice: number // without VAT
  vatRate: number // percent, used only when the template has VAT enabled
}

/** A saved, reusable invoice setup (one per client, typically). */
export interface Template {
  id: string
  name: string
  supplier: Supplier
  customer: Party
  items: LineItem[]
  currency: string // ISO code, e.g. CZK
  vatEnabled: boolean // supplier is a VAT payer (plátce DPH)
  dueDays: number
  /**
   * Tokens: {YYYY} {MM} {DD} from the issue date, and {N} / {NN} / {NNN}… for the
   * sequence number (zero-padded to the number of N's). The sequence continues from
   * the highest issued invoice with the same pattern.
   */
  numberPattern: string // e.g. "ML{YYYY}-{NN}"
  variableSymbolPattern: string // e.g. "{YYYY}{NN}"
  updatedAt: string
}

/** Per-invoice values that are not part of the template. */
export interface InvoiceMeta {
  number: string
  variableSymbol: string
  issueDate: string // YYYY-MM-DD
  dueDate: string // YYYY-MM-DD
  taxableDate: string // DUZP, YYYY-MM-DD (shown only with VAT)
}

/** An exported invoice, kept in history with a full snapshot of its data. */
export interface IssuedInvoice {
  id: string
  number: string
  templateId: string
  templateName: string
  customerName: string
  issueDate: string
  dueDate: string
  total: number
  currency: string
  paid: boolean
  pdfPath: string | null
  template: Template
  meta: InvoiceMeta
  createdAt: string
  updatedAt: string
}

export interface ExportResult {
  ok: boolean
  path?: string
  error?: string
  history?: IssuedInvoice[]
}

export interface ConfirmOptions {
  message: string
  detail?: string
  okLabel?: string
  danger?: boolean
}

export interface ElectronAPI {
  templates: {
    list: () => Promise<Template[]>
    save: (t: Template) => Promise<Template[]>
    remove: (id: string) => Promise<Template[]>
  }
  history: {
    list: () => Promise<IssuedInvoice[]>
    setPaid: (id: string, paid: boolean) => Promise<IssuedInvoice[]>
    remove: (id: string) => Promise<IssuedInvoice[]>
    openPdf: (id: string) => Promise<{ ok: boolean; error?: string }>
    showPdf: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  /**
   * Native yes/no dialog. Use this instead of window.confirm(), which on Windows leaves the
   * window without keyboard focus afterwards (inputs stop accepting typing).
   */
  confirm: (opts: ConfirmOptions) => Promise<boolean>
  /** Saves the current preview as PDF and records `invoice` in history (upsert by number). */
  exportPdf: (invoice: IssuedInvoice) => Promise<ExportResult>
}
