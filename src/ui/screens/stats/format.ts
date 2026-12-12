import { average, percent } from '../../../domain/format'

export const fmt = average
export const hitPct = percent
export const int = (n: number | null | undefined) => (n == null ? '–' : String(n))
/** Chart label in the device's local date (UTC slicing shifts late games a day). */
export const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })
