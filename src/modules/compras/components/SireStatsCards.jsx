import { KpiSummary } from '../../../components/ui/KpiSummary.jsx'
import { formatMoney } from '../utils/sireHelpers.js'

export default function SireStatsCards({ kpis, periodoMMAAAA }) {
  const conteoItems = [
    {
      label: 'Total Comprobantes',
      value: kpis?.total ?? 0,
      subtitle: `Período ${periodoMMAAAA || '-'}`,
      tone: 'default',
    },
    {
      label: 'Conciliados',
      value: kpis?.conciliados ?? 0,
      subtitle: `${kpis?.porcentaje ?? 0}% de avance`,
      tone: 'teal',
    },
    {
      label: 'Pendientes',
      value: kpis?.pendientes ?? 0,
      subtitle: 'Por conciliar',
      tone: (kpis?.pendientes ?? 0) > 0 ? 'danger' : 'muted',
    },
  ]

  const montosItems = [
    {
      label: 'Monto Total Compra',
      value: formatMoney(kpis?.montoTotal?.PEN, 'PEN'),
      subtitle: `USD: ${formatMoney(kpis?.montoTotal?.USD, 'USD')}`,
      tone: 'teal',
    },
    {
      label: 'Monto Neto Total',
      value: formatMoney(kpis?.montoNeto?.PEN, 'PEN'),
      subtitle: `USD: ${formatMoney(kpis?.montoNeto?.USD, 'USD')}`,
      tone: 'default',
    },
    {
      label: 'Total IGV',
      value: formatMoney(kpis?.montoIgv?.PEN, 'PEN'),
      subtitle: `USD: ${formatMoney(kpis?.montoIgv?.USD, 'USD')}`,
      tone: 'muted',
    },
  ]

  return (
    <div className="space-y-4">
      <KpiSummary items={conteoItems} />
      <KpiSummary items={montosItems} />
    </div>
  )
}
