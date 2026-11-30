// StaffClientes.jsx
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import staffApi from '../../api/staffAxios'
import LayoutDepartamento from '../../components/staff/LayoutDepartamento'
import './StaffClientes.css'
import './StaffClientesLista.css'
import StaffEstado from '../../components/staff/StaffEstado'
import { formatearUSD } from '../../utils/formato'

function StaffClientes({ departamento = 'comercial', activo = 'clientes', titulo = 'Clientes' }) {
  const navigate = useNavigate()
  const [clientes, setClientes] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const [cargando, setCargando] = useState(true)

  const [buscar, setBuscar] = useState('')
  const [tipo, setTipo] = useState('')
  const [etiqueta_registro, setEtiquetaRegistro] = useState('')
  const [etiqueta_pago, setEtiquetaPago] = useState('')
  const [etiqueta_comportamiento, setEtiquetaComportamiento] = useState('')
  const [etiquetas, setEtiquetas] = useState([])
  const debounceRef = useRef(null)
  const peticion = useRef(0)
  const [error, setError] = useState('')

  const cargar = useCallback(async (pag) => {
    // Solo cuenta la última petición: una búsqueda lenta no debe pisar a otra más reciente.
    const id = ++peticion.current
    setCargando(true)
    try {
      const params = { pagina: pag, por_pagina: 20 }
      if (buscar.trim().length >= 2) params.buscar = buscar.trim()
      if (tipo) params.tipo = tipo
      if (etiqueta_registro) params.etiqueta_registro = etiqueta_registro
      if (etiqueta_pago) params.etiqueta_pago = etiqueta_pago
      if (etiqueta_comportamiento) params.etiqueta_comportamiento = etiqueta_comportamiento

      const { data } = await staffApi.get('/staff/clientes', { params })
      if (id !== peticion.current) return
      setError('')
      setClientes(data?.clientes || [])
      setTotal(data?.total || 0)
      setPagina(data?.pagina || 1)
      setTotalPaginas(data?.total_paginas || 1)
      setEtiquetas(data?.etiquetas || [])
    } catch (err) {
      if (id !== peticion.current) return
      setClientes([])
      setError(err.response?.data?.error || 'No se pudieron cargar los clientes')
    } finally {
      if (id === peticion.current) setCargando(false)
    }
  }, [buscar, tipo, etiqueta_registro, etiqueta_pago, etiqueta_comportamiento])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      cargar(1)
    }, 350)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [buscar, tipo, etiqueta_registro, etiqueta_pago, etiqueta_comportamiento, cargar])

  function pctEtiqueta(etiqueta) {
    const t = etiquetas.find((e) => e.etiqueta === etiqueta)
    if (!t) return ''
    const n = Number(t.porcentaje)
    return n > 0 ? ` · −${n}%` : ` · +${-n}%`
  }

  function totalPct(c) {
    const total = (
      (c.etiqueta_registro ? Number(etiquetas.find((t) => t.etiqueta === c.etiqueta_registro)?.porcentaje || 0) : 0) +
      (c.etiqueta_pago ? Number(etiquetas.find((t) => t.etiqueta === c.etiqueta_pago)?.porcentaje || 0) : 0) +
      (c.etiqueta_comportamiento ? Number(etiquetas.find((t) => t.etiqueta === c.etiqueta_comportamiento)?.porcentaje || 0) : 0)
    )
    return total === 0 ? '0%' : (total > 0 ? `−${total}%` : `+${-total}%`)
  }

  return (
    <LayoutDepartamento departamento={departamento} activo={activo} titulo={titulo}>
      <div className="scl-page">
        <div className="scl-toolbar">
          <input
            className="scl-input"
            type="text"
            placeholder="Buscar por nombre, email, RIF o teléfono..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
          <select className="scl-select" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos los tipos</option>
            <option value="institucional">Institucional</option>
            <option value="profesional">Profesional</option>
            <option value="honorifico">Honorífico</option>
          </select>
          <select
            className="scl-select"
            value={etiqueta_registro}
            onChange={(e) => setEtiquetaRegistro(e.target.value)}
          >
            <option value="">Todos los registros</option>
            {etiquetas.filter((t) => t.categoria === 'registro').map((e) => (
              <option key={e.etiqueta} value={e.etiqueta}>{e.nombre_visible}{pctEtiqueta(e.etiqueta)}</option>
            ))}
          </select>
          <select
            className="scl-select"
            value={etiqueta_pago}
            onChange={(e) => setEtiquetaPago(e.target.value)}
          >
            <option value="">Todos los pagos</option>
            {etiquetas.filter((t) => t.categoria === 'pago').map((e) => (
              <option key={e.etiqueta} value={e.etiqueta}>{e.nombre_visible}{pctEtiqueta(e.etiqueta)}</option>
            ))}
          </select>
          <select
            className="scl-select"
            value={etiqueta_comportamiento}
            onChange={(e) => setEtiquetaComportamiento(e.target.value)}
          >
            <option value="">Todos los comportamientos</option>
            {etiquetas.filter((t) => t.categoria === 'comportamiento').map((e) => (
              <option key={e.etiqueta} value={e.etiqueta}>{e.nombre_visible}{pctEtiqueta(e.etiqueta)}</option>
            ))}
          </select>
        </div>

        {cargando ? (
          <StaffEstado tipo="cargando" filas={5} />
        ) : error ? (
          <StaffEstado tipo="error" mensaje={error} onReintentar={() => cargar(1)} />
        ) : clientes.length === 0 ? (
          <StaffEstado tipo="vacio" titulo="No se encontraron clientes." />
        ) : (
          <>
            <div className="scl-lista">
              {clientes.map((c) => (
                <div key={c.id} className="scl-card" onClick={() => navigate(`/staff/clientes/${c.id}`)}>
                  <div className="scl-card-cabecera">
                    <div className="scl-card-info">
                      <span className="scl-nombre">{c.nombre || 'Sin nombre'}</span>
                      <span className="scl-email">{c.email}</span>
                    </div>
                    <span className="sc-badge sc-badge--tipo">{c.tipo_usuario || '—'}</span>
                  </div>

                  <div className="scl-card-meta">
                    <span>{c.rif_cedula || 'Sin RIF/Cédula'}</span>
                    <span>{c.telefono || 'Sin teléfono'}</span>
                  </div>

                  {(c.etiqueta_registro || c.etiqueta_pago || c.etiqueta_comportamiento) && (
                    <div className="sc-tags-container scl-card-tags">
                      {c.etiqueta_registro && (
                        <span className="sc-tag-badge tag-registro">{c.etiqueta_registro}{pctEtiqueta(c.etiqueta_registro)}</span>
                      )}
                      {c.etiqueta_pago && (
                        <span className="sc-tag-badge tag-pago">{c.etiqueta_pago}{pctEtiqueta(c.etiqueta_pago)}</span>
                      )}
                      {c.etiqueta_comportamiento && (
                        <span className="sc-tag-badge tag-comportamiento">{c.etiqueta_comportamiento}{pctEtiqueta(c.etiqueta_comportamiento)}</span>
                      )}
                      <span className="sc-total-pct scl-total-pct">Total: {totalPct(c)}</span>
                    </div>
                  )}

                  <div className="scl-card-stats">
                    <span>Línea <strong>{c.linea_credito > 0 ? formatearUSD(c.linea_credito) : '—'}</strong></span>
                    <span>Deuda <strong className={c.deuda_actual > 0 ? 'scl-texto-negativo' : ''}>{formatearUSD(c.deuda_actual || 0)}</strong></span>
                    {c.credito_bloqueado ? (
                      <span className="sc-badge sc-badge--bloqueado">Bloqueado</span>
                    ) : (
                      <span className="sc-badge sc-badge--activo">Activo</span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="scl-btn-ficha"
                    onClick={(e) => { e.stopPropagation(); navigate(`/staff/clientes/${c.id}`) }}
                  >
                    Ver ficha <ChevronRight size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="scl-paginacion">
              <button disabled={pagina <= 1} onClick={() => cargar(pagina - 1)}>Anterior</button>
              <span>Página {pagina} de {totalPaginas} ({total} clientes)</span>
              <button disabled={pagina >= totalPaginas} onClick={() => cargar(pagina + 1)}>Siguiente</button>
            </div>
          </>
        )}
      </div>
    </LayoutDepartamento>
  )
}

export default StaffClientes