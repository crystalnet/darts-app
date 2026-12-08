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

// Register only what the two chart kinds need.
ChartJS.register(BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip)

const MUTED = '#9aa0a6'
const GRID = '#252932'

interface Props {
  kind: 'line' | 'bar'
  labels: string[]
  data: number[]
  /** Series colour (line) or per-bar colours (bar). */
  color?: string | string[]
  label: string
}

export default function TrendChart({ kind, labels, data, color = '#1fa35c', label }: Props) {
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
            datasets: [{ label, data, borderColor: color as string, backgroundColor: color as string, tension: 0.25, pointRadius: 3 }],
          }}
        />
      ) : (
        <Bar options={options} data={{ labels, datasets: [{ label, data, backgroundColor: color }] }} />
      )}
    </div>
  )
}
