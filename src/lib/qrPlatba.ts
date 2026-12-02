// Czech "QR Platba" (Short Payment Descriptor, SPD 1.0).
// Spec: https://qr-platba.cz/pro-vyvojare/specifikace-formatu/

/** Converts "prefix-number/bank" (Czech domestic) to an IBAN. Returns null if invalid. */
export function czAccountToIban(account: string): string | null {
  const m = account.replace(/\s/g, '').match(/^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/)
  if (!m) return null
  const [, prefix = '', number, bank] = m
  const bban = bank + prefix.padStart(6, '0') + number.padStart(10, '0')
  // Move "CZ00" to the end, letters -> numbers (C=12, Z=35), then mod 97.
  const check = 98 - mod97(bban + '123500')
  return `CZ${String(check).padStart(2, '0')}${bban}`
}

function mod97(digits: string): number {
  let rem = 0
  for (let i = 0; i < digits.length; i += 7) {
    rem = Number(String(rem) + digits.slice(i, i + 7)) % 97
  }
  return rem
}

/** Accepts either an IBAN or a Czech domestic account number. */
export function resolveIban(bankAccount: string): string | null {
  const compact = bankAccount.replace(/\s/g, '').toUpperCase()
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(compact)) return compact
  return czAccountToIban(compact)
}

const clean = (s: string) => s.replace(/\*/g, ' ').slice(0, 60)

export function buildSpd(opts: {
  bankAccount: string
  amount: number
  currency: string
  variableSymbol: string
  dueDate: string // YYYY-MM-DD
  message: string
}): string | null {
  const iban = resolveIban(opts.bankAccount)
  if (!iban || !(opts.amount > 0)) return null
  const parts = [
    'SPD*1.0',
    `ACC:${iban}`,
    `AM:${opts.amount.toFixed(2)}`,
    `CC:${opts.currency.toUpperCase()}`,
    `DT:${opts.dueDate.replaceAll('-', '')}`,
  ]
  const vs = opts.variableSymbol.replace(/\D/g, '').slice(0, 10)
  if (vs) parts.push(`X-VS:${vs}`)
  if (opts.message) parts.push(`MSG:${clean(opts.message)}`)
  return parts.join('*')
}
