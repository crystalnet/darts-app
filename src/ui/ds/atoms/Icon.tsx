import arrow_back from '@material-symbols/svg-400/rounded/arrow_back.svg?raw'
import bar_chart from '@material-symbols/svg-400/rounded/bar_chart.svg?raw'
import close from '@material-symbols/svg-400/rounded/close.svg?raw'
import edit from '@material-symbols/svg-400/rounded/edit.svg?raw'
import history from '@material-symbols/svg-400/rounded/history.svg?raw'
import info from '@material-symbols/svg-400/rounded/info.svg?raw'
import play_arrow from '@material-symbols/svg-400/rounded/play_arrow.svg?raw'
import search from '@material-symbols/svg-400/rounded/search.svg?raw'
import sports_score from '@material-symbols/svg-400/rounded/sports_score.svg?raw'
import sync from '@material-symbols/svg-400/rounded/sync.svg?raw'
import undo from '@material-symbols/svg-400/rounded/undo.svg?raw'
import visibility from '@material-symbols/svg-400/rounded/visibility.svg?raw'
import visibility_off from '@material-symbols/svg-400/rounded/visibility_off.svg?raw'

// Add an import + entry here when a screen needs another icon.
const ICONS = {
  arrow_back,
  bar_chart,
  close,
  edit,
  history,
  info,
  play_arrow,
  search,
  sports_score,
  sync,
  undo,
  visibility,
  visibility_off,
}

export type IconName = keyof typeof ICONS

// Each raw file is `<svg ... viewBox="0 -960 960 960"><path .../></svg>`; keep the inner markup, drop the fixed size.
const parse = (raw: string) => ({
  viewBox: /viewBox="([^"]+)"/.exec(raw)?.[1] ?? '0 -960 960 960',
  inner: /<svg[^>]*>([\s\S]*)<\/svg>/.exec(raw)?.[1] ?? '',
})

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const { viewBox, inner } = parse(ICONS[name])
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={viewBox}
      fill="currentColor"
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  )
}
