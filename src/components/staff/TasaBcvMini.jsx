import { ArrowDownRight, ArrowUpRight, DollarSign } from 'lucide-react'
import { useTasaBcv } from '../../hooks/useTasaBcv'
import { formatearTasa } from '../../utils/formato'
import './TasaBcvMini.css'

// Widget compacto de tasa BCV para la barra superior del staff.
// Muestra solo el valor y una flecha simple con el % de variación (sube /
// baja). Sin fecha ni avisos: el navbar es una barra de 60px.
export default function TasaBcvMini() {
  const { tasa, variacion, estado, vieja } = useTasaBcv()

  const sube = variacion?.abs > 0
  const IconoVar = sube ? ArrowUpRight : variacion?.abs < 0 ? ArrowDownRight : null

  return (
    <div className={`snb-tasa${vieja ? ' snb-tasa--vieja' : ''}`}>
      <span className="snb-tasa__label">
        <DollarSign size={11} /> Tasa BCV
      </span>
      {variacion && IconoVar && (
        <span className={`snb-tasa__var ${sube ? 'snb-tasa__var--sube' : 'snb-tasa__var--baja'}`}>
          <IconoVar size={10} />
          {formatearTasa(variacion.pct)}%
        </span>
      )}
      <p className="snb-tasa__valor">
        {estado === 'lista' ? formatearTasa(tasa?.usd_a_ves) : '—'}
        <span className="snb-tasa__unidad"> Bs/USD</span>
      </p>
    </div>
  )
}
