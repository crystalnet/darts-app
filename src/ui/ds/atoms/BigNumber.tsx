export function BigNumber({ value, size = 'display' }: { value: number | string; size?: 'display' | 'huge' }) {
  return <span className={`big-number big-number--${size}`}>{value}</span>
}
