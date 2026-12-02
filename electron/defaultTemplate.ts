import type { Template } from './types.js'

/**
 * Seeded on first launch when there's no local seed (see README). Made-up example data only:
 * real supplier and customer details belong in local/templates.json, which git ignores.
 */
export function defaultTemplate(): Template {
  return {
    id: 'example',
    name: 'Example client',
    supplier: {
      name: 'Jan Novák',
      street: 'Ukázková 123/4',
      city: '110 00 Praha 1',
      ico: '12345678',
      dic: '',
      vatNote: 'Neplátce DPH',
      bankAccount: '123456789/0100',
      paymentMethod: 'Převodem',
      registryNote: 'Fyzická osoba zapsaná v živnostenském rejstříku.',
      email: 'jan.novak@example.com',
      phone: '+420 123 456 789',
      web: 'www.example.com',
    },
    customer: {
      name: 'Example s.r.o.',
      street: 'Testovací 1',
      city: '120 00 Praha 2',
      ico: '87654321',
      dic: 'CZ87654321',
    },
    items: [
      { id: 'i1', quantity: 20, unit: 'MD', description: 'Software development services', unitPrice: 1000, vatRate: 21 },
    ],
    currency: 'CZK',
    vatEnabled: false,
    dueDays: 14,
    numberPattern: 'INV{YYYY}-{NN}',
    variableSymbolPattern: '{YYYY}{NN}',
    updatedAt: new Date().toISOString(),
  }
}
