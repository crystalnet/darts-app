export const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1))
export const int = (n: number | null | undefined) => (n == null ? '–' : String(n))
export const hitPct = (r: number | null) => (r == null ? '–' : `${Math.round(r * 100)}%`)
/** Chart label in the device's local date (UTC slicing shifts late games a day). */
export const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })
