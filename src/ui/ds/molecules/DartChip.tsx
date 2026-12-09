import { dartLabel } from '../../../domain/darts'
import type { Dart } from '../../../domain/types'

export function DartChip({ dart }: { dart: Dart }) {
  return <span className="dart-chip">{dartLabel(dart)}</span>
}
