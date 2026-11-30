// Lógica compartida para leer la tasa BCV (USD → Bs).
// Se usa tanto en la tarjeta del hero del dashboard como en el mini-widget
// del StaffNavbar y en la calculadora de tasa. La fuente es GET /prices
// (actualizada solo por el dueño desde /admin); el staff solo la lee.
import { useEffect, useState } from 'react'
import staffApi from '../api/staffAxios'
import {
  esTasaVieja,
  guardarUltimaTasaLocal,
  leerUltimaTasaLocal,
  variacionTasa,
} from '../utils/tasaCambio'

export function useTasaBcv() {
  const [tasa, setTasa] = useState(null)
  const [variacion, setVariacion] = useState(null)
  const [estado, setEstado] = useState('cargando') // cargando | lista | error

  useEffect(() => {
    let activo = true
    staffApi
      .get('/prices')
      .then(({ data }) => {
        if (!activo) return
        const anterior =
          data?.anterior_usd_a_ves ?? leerUltimaTasaLocal()?.usd_a_ves ?? null
        setTasa(data)
        setVariacion(variacionTasa(data?.usd_a_ves, anterior))
        setEstado('lista')
        guardarUltimaTasaLocal(data)
      })
      .catch(() => {
        if (activo) setEstado('error')
      })
    return () => {
      activo = false
    }
  }, [])

  const vieja = estado === 'lista' && esTasaVieja(tasa?.updated_at)

  return { tasa, variacion, estado, vieja }
}
