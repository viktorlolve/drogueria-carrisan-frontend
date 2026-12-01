import { Copy, DollarSign } from 'lucide-react'
import { useState } from 'react'
import { useTasaBcv } from '../../hooks/useTasaBcv'
import { formatearTasa } from '../../utils/formato'
import './CalculadoraTasa.css'

// Calculadora simple de tasa BCV: convierte un monto USD a Bs usando la tasa
// oficial. Trae botones rápidos de múltiplos de 5 $ y un botón para copiar
// el resultado en Bs al portapapeles.
const MONTOS_RAPIDOS = [5, 10, 20, 50, 100, 200, 500]

export default function CalculadoraTasa() {
  const { tasa, estado } = useTasaBcv()
  const [montoUsd, setMontoUsd] = useState('')
  const [copiado, setCopiado] = useState(false)

  const tasaValor = tasa?.usd_a_ves ?? null

  // `montoBsv` se deriva durante el render (no en un efecto): depende solo de
  // `montoUsd` y `tasaValor`, que ya son estado. Así no hay setState dentro
  // de useEffect.
  let montoBsv = ''
  if (montoUsd !== '' && tasaValor !== null) {
    const usd = Number(montoUsd)
    if (Number.isFinite(usd) && usd >= 0) {
      montoBsv = (usd * tasaValor).toLocaleString('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    }
  }

  // Solo permite dígitos y un único punto decimal (para Bs/USD con centavos).
  function filtrarMonto(valor) {
    let limpio = valor.replace(/[^0-9.]/g, '')
    // Si hay más de un punto, mantener solo el primero.
    const partes = limpio.split('.')
    if (partes.length > 2) {
      limpio = partes[0] + '.' + partes.slice(1).join('')
    }
    return limpio
  }

  function usarMonto(valor) {
    setMontoUsd(String(valor))
  }

  function copiar() {
    if (!montoBsv) return
    navigator.clipboard.writeText(montoBsv)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1500)
  }

  return (
    <section className="sd-seccion sd-calculadora" aria-labelledby="sd-t-calculadora">
      <h2 id="sd-t-calculadora" className="sd-seccion__titulo">
        <DollarSign size={14} /> Calculadora BCV
      </h2>
      <div className="sd-calc__tarjeta">
        <div className="sd-calc__fila">
          <label className="sd-calc__label">Monto (USD)</label>
          <input
            className="sd-calc__input"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={montoUsd}
            onChange={(e) => setMontoUsd(filtrarMonto(e.target.value))}
          />
        </div>

        <div className="sd-calc__rapidos">
          <span className="sd-calc__label">Rápido:</span>
          {MONTOS_RAPIDOS.map((m) => (
            <button
              key={m}
              type="button"
              className="sd-calc__btn-rapido"
              onClick={() => usarMonto(m)}
            >
              ${m}
            </button>
          ))}
        </div>

        <div className="sd-calc__resultado">
          <span className="sd-calc__resultado__label">Equivale a</span>
          <span className="sd-calc__resultado__valor">
            {estado === 'lista' && tasaValor !== null && montoBsv !== ''
              ? `${formatearTasa(tasaValor)} Bs × ${montoUsd || '0'} = ${montoBsv} Bs`
              : '—'}
          </span>
          <button
            type="button"
            className="sd-calc__btn-copiar"
            disabled={!montoBsv}
            onClick={copiar}
            title="Copiar monto en Bs"
          >
            <Copy size={14} />
            {copiado ? '¡Copiado!' : 'Copiar'}
          </button>
        </div>

        {estado === 'error' && (
          <p className="sd-calc__aviso">No se pudo cargar la tasa BCV ahora.</p>
        )}
        {estado === 'cargando' && !tasaValor && (
          <p className="sd-calc__aviso">Cargando tasa…</p>
        )}
      </div>
    </section>
  )
}
