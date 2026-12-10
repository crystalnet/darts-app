import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import './data.css'

// Register only what the two chart kinds need.
ChartJS.register(BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip)

/**
 * Chart.js draws on canvas, so read the token values from the CSS variables at runtime.
 * In jsdom the variables are undefined and this returns '': expected in tests.
 * Read once per render; re-reading on theme change is out of scope (dark only).
 */
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

interface Props {
  kind: 'line' | 'bar'
  labels: string[]
  data: number[]
  /** Token name(s), e.g. '--bust': one for a line, one per bar for a bar chart. Default '--primary'. */
  color?: string | string[]
  label: string
}

export function Chart({ kind, labels, data, color, label }: Props) {
  const MUTED = token('--on-var')
  const GRID = token('--outline-var')
  const series = Array.isArray(color) ? color.map(token) : token(color ?? '--primary')
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: MUTED }, grid: { display: false } },
      y: { ticks: { color: MUTED }, grid: { color: GRID }, beginAtZero: kind === 'bar' },
    },
  }
  return (
    <div className="chart" role="img" aria-label={label}>
      {kind === 'line' ? (
        <Line
          options={options}
          data={{
            labels,
            datasets: [{ label, data, borderColor: series as string, backgroundColor: series as string, tension: 0.25, pointRadius: 3 }],
          }}
        />
      ) : (
        <Bar options={options} data={{ labels, datasets: [{ label, data, backgroundColor: series }] }} />
      )}
    </div>
  )
}
