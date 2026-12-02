import { useEffect, useState } from 'react'

interface Props {
  value: number
  onChange: (v: number) => void
  integer?: boolean
  min?: number
}

/** Parses "1 234,5" / "1234.5"; empty means 0; returns null for anything that isn't a number. */
function parse(text: string, integer?: boolean): number | null {
  const t = text.replace(/\s/g, '').replace(',', '.')
  if (t === '' || t === '-' || t === '.') return 0
  if (!/^-?\d*\.?\d*$/.test(t)) return null
  const n = Number(t)
  if (!Number.isFinite(n)) return null
  return integer ? Math.round(n) : n
}

/**
 * Text-based number field. It keeps exactly what you type (so you can clear it, or type
 * "2," on the way to "2,5") and only reports valid numbers upward. A `type="number"` input
 * bound straight to a number snaps back to 0 the moment it's emptied.
 */
export function NumberInput({ value, onChange, integer, min }: Props) {
  const [text, setText] = useState(String(value))

  // Pick up changes made from outside (template switch, reorder…) without fighting the user's typing.
  useEffect(() => {
    if (parse(text, integer) !== value) setText(String(value))
  }, [value])

  return (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const n = parse(e.target.value, integer)
        if (n !== null) onChange(min !== undefined ? Math.max(min, n) : n)
      }}
      onBlur={() => setText(String(value))}
    />
  )
}
