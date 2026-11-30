import { useState, useEffect } from 'react'
import staffApi from '../../api/staffAxios'
import LayoutDepartamento from '../../components/staff/LayoutDepartamento'
import './StaffComercial.css'
import './StaffPreciosLista.css'
import { useStaffUI } from '../../hooks/useStaffUI'
import StaffEstado from '../../components/staff/StaffEstado'

const LINEAS = ['Linea Hospitalaria', 'Linea Farmacia', 'Material Medico']
const ITEMS_POR_PAGINA = 20

const formato = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function StaffPrecios() {
  const { avisar } = useStaffUI()
  const [productos, setProductos] = useState([])
  const [laboratorios, setLaboratorios] = useState([])
  const [formas, setFormas] = useState([])
  const [atcs, setAtcs] = useState([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroLinea, setFiltroLinea] = useState('')
  const [filtroForma, setFiltroForma] = useState('')
  const [filtroLaboratorio, setFiltroLaboratorio] = useState('')
  const [filtroAtc, setFiltroAtc] = useState('')
  const [filtroSinPrecio, setFiltroSinPrecio] = useState(false)
  const [paginaActual, setPaginaActual] = useState(1)
  const [sort, setSort] = useState('nombre_asc')
  const [precioEditando, setPrecioEditando] = useState({ id: null, valor: '' })
  const [seleccion, setSeleccion] = useState([])
  const [loteModo, setLoteModo] = useState('fijo') // fijo | sumar | restar | porciento
  const [loteValor, setLoteValor] = useState('')
  const [aplicando, setAplicando] = useState(false)
  const [recarga, setRecarga] = useState(0)

  // Opciones de filtros (laboratorios, formas, grupos ATC nivel 2)
  useEffect(() => {
    Promise.all([
      staffApi.get('/products/metadata'),
      staffApi.get('/moleculas/atc-clasificaciones', { params: { nivel: 2 } }),
    ])
      .then(([rMeta, rAtc]) => {
        setLaboratorios(rMeta.data.laboratorios || [])
        setFormas(rMeta.data.formas || [])
        setAtcs((rAtc.data || []).map((a) => ({ codigo: a.codigo, nombre: a.nombre })))
      })
      .catch((err) => console.error('Error al cargar filtros de precios:', err))
  }, [])

  // Listado server-side (el spinner inicial sale de `cargando: true`)
  useEffect(() => {
    let activo = true
    const params = new URLSearchParams()
    if (busqueda) params.set('search', busqueda)
    if (filtroLinea) params.set('linea', filtroLinea)
    if (filtroForma) params.set('forma', filtroForma)
    if (filtroLaboratorio) params.set('laboratorio', filtroLaboratorio)
    if (filtroAtc) params.set('atc', filtroAtc)
    if (filtroSinPrecio) params.set('sin_precio', 'true')
    params.set('sort', sort)
    params.set('page', String(paginaActual))
    params.set('limit', String(ITEMS_POR_PAGINA))

    staffApi.get(`/staff/precios?${params.toString()}`)
      .then((res) => {
        if (!activo) return
        setError('')
        setProductos(res.data.productos || res.data)
        setTotal(res.data.total != null ? res.data.total : (res.data.length || 0))
        setSeleccion((prev) => prev.filter((id) => (res.data.productos || res.data).some((p) => p.id === id)))
      })
      .catch((err) => {
        if (!activo) return
        setError('No se pudieron cargar los precios')
        console.error(err)
      })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [busqueda, filtroLinea, filtroForma, filtroLaboratorio, filtroAtc, filtroSinPrecio, sort, paginaActual, recarga])

  // Cambia un filtro y vuelve a la página 1 (se llama desde los onChange)
  function cambiarFiltro(setter, valor) {
    if (paginaActual !== 1) setPaginaActual(1)
    setter(valor)
  }

  function toggleSort(campo) {
    const asc = `${campo}_asc`
    const desc = `${campo}_desc`
    setSort((s) => (s === asc ? desc : s === desc ? asc : asc))
    if (paginaActual !== 1) setPaginaActual(1)
  }

  function toggleSeleccion(id) {
    setSeleccion((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function guardarPrecioInline(id) {
    const valor = precioEditando.valor
    setPrecioEditando({ id: null, valor: '' })
    const precio = Number(valor)
    if (!Number.isFinite(precio) || precio < 0) return
    try {
      await staffApi.patch(`/staff/precios/${id}`, { precio_usd: precio })
      setError('')
      setRecarga((r) => r + 1)
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar el precio')
      console.error(err)
    }
  }

  async function aplicarLote() {
    const ids = seleccion
    if (ids.length === 0) { setError('Selecciona al menos un producto'); return }

    const items = []
    let omitidos = 0

    for (const p of productos) {
      if (!ids.includes(p.id)) continue
      const base = p.precio_usd != null ? Number(p.precio_usd) : null
      let precio
      if (loteModo === 'fijo') {
        precio = Number(loteValor)
      } else if (base == null) {
        omitidos++
        continue // sumar/restar/porciento requieren precio base
      } else if (loteModo === 'porciento') {
        precio = base * (1 + (Number(loteValor) / 100))
      } else {
        const delta = Number(loteValor)
        precio = loteModo === 'sumar' ? base + delta : base - delta
      }

      if (!Number.isFinite(precio) || precio < 0) { omitidos++; continue }
      items.push({ id: p.id, precio_usd: Math.round(precio * 100) / 100 })
    }

    if (items.length === 0) { setError('No hay precios que aplicar en la selección'); return }

    setAplicando(true)
    setError('')
    try {
      const { data } = await staffApi.patch('/staff/precios/lote', { items })
      setSeleccion([])
      setLoteValor('')
      setRecarga((r) => r + 1)
      const nota = omitidos ? ` — ${omitidos} sin precio base omitidos` : ''
      avisar(`Precios aplicados: ${data.actualizados}${nota}`)
    } catch (err) {
      setError(err.response?.data?.error || 'Error al aplicar precios en lote')
      console.error(err)
    } finally {
      setAplicando(false)
    }
  }

  const totalPaginas = Math.max(1, Math.ceil(total / ITEMS_POR_PAGINA))

  return (
    <LayoutDepartamento departamento="comercial" activo="precios" titulo="Precios">
      <div className="sp-page">
        <div className="sp-toolbar">
          <input
            type="text"
            placeholder="Buscar producto..."
            value={busqueda}
            onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)}
            className="sp-input sp-input--buscar"
          />
          <select value={filtroLinea} onChange={(e) => cambiarFiltro(setFiltroLinea, e.target.value)} className="sp-select">
            <option value="">Todas las líneas</option>
            {LINEAS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={filtroForma} onChange={(e) => cambiarFiltro(setFiltroForma, e.target.value)} className="sp-select">
            <option value="">Todas las formas</option>
            {formas.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={filtroLaboratorio} onChange={(e) => cambiarFiltro(setFiltroLaboratorio, e.target.value)} className="sp-select">
            <option value="">Todos los laboratorios</option>
            {laboratorios.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={filtroAtc} onChange={(e) => cambiarFiltro(setFiltroAtc, e.target.value)} className="sp-select">
            <option value="">Todos los grupos ATC</option>
            {atcs.map((a) => <option key={a.codigo} value={a.codigo}>{a.codigo} — {a.nombre}</option>)}
          </select>
          <label className="sp-check">
            <input
              type="checkbox"
              checked={filtroSinPrecio}
              onChange={(e) => cambiarFiltro(setFiltroSinPrecio, e.target.checked)}
            />
            Solo sin precio
          </label>
        </div>

        <div className="sp-resumen">
          Mostrando {productos.length} de {total} productos
        </div>

        {error && <p className="sp-error" role="alert">{error}</p>}

        {cargando ? (
          <StaffEstado tipo="cargando" filas={5} />
        ) : (
          <>
            {/* Desktop/tablet (≥768px): tabla densa — es una herramienta de
                edición masiva (checkbox + precio en línea + aplicar en lote),
                y convertirla en tarjetas ahí perdería la eficiencia para la
                que está pensada. */}
            <div className="sp-table-wrap sp2-vista-tabla">
              <table className="sp-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={productos.length > 0 && seleccion.length === productos.length}
                        onChange={(e) => setSeleccion(e.target.checked ? productos.map((p) => p.id) : [])}
                      />
                    </th>
                    <th onClick={() => toggleSort('nombre')} className="sp-sortable">
                      Nombre {sort === 'nombre_asc' ? '↑' : sort === 'nombre_desc' ? '↓' : ''}
                    </th>
                    <th>Laboratorio</th>
                    <th>Línea / Forma</th>
                    <th onClick={() => toggleSort('precio')} className="sp-sortable">
                      Precio USD {sort === 'precio_asc' ? '↑' : sort === 'precio_desc' ? '↓' : ''}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {productos.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={seleccion.includes(p.id)}
                          onChange={() => toggleSeleccion(p.id)}
                        />
                      </td>
                      <td className="sp-nombre">
                        <div>{p.nombre_comercial}</div>
                        {p.molecula && <div className="sp-mol">{p.molecula}</div>}
                      </td>
                      <td>{p.laboratorio}</td>
                      <td>
                        <span className="spc-badge">{p.linea || '-'}</span>{' '}
                        <span className="spc-badge">{p.forma || '-'}</span>
                      </td>
                      <td className="sp-precio">
                        {precioEditando.id === p.id ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            autoFocus
                            className="sp-input-inline"
                            value={precioEditando.valor}
                            onChange={(e) => setPrecioEditando({ id: p.id, valor: e.target.value })}
                            onBlur={() => guardarPrecioInline(p.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') guardarPrecioInline(p.id)
                              if (e.key === 'Escape') setPrecioEditando({ id: null, valor: '' })
                            }}
                          />
                        ) : (
                          <button
                            className="sp-precio-btn"
                            onClick={() => setPrecioEditando({ id: p.id, valor: p.precio_usd != null ? String(p.precio_usd) : '' })}
                            title="Editar precio"
                          >
                            {p.precio_usd != null ? `$${formato(p.precio_usd)}` : 'Sin precio'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Móvil (<768px): mismas acciones (checkbox, precio editable al
                tocar, línea/forma) en tarjetas en vez de una tabla de 5
                columnas apretadas. */}
            <div className="sp2-vista-tarjetas">
              <div className="sp2-barra">
                <label className="sp2-check sp2-check--todos">
                  <input
                    type="checkbox"
                    checked={productos.length > 0 && seleccion.length === productos.length}
                    onChange={(e) => setSeleccion(e.target.checked ? productos.map((p) => p.id) : [])}
                  />
                  Seleccionar todos
                </label>
                <select
                  className="sp-select"
                  value={sort}
                  onChange={(e) => { setSort(e.target.value); if (paginaActual !== 1) setPaginaActual(1) }}
                >
                  <option value="nombre_asc">Nombre A-Z</option>
                  <option value="nombre_desc">Nombre Z-A</option>
                  <option value="precio_asc">Precio ↑</option>
                  <option value="precio_desc">Precio ↓</option>
                </select>
              </div>
              {productos.map((p) => (
                <div key={p.id} className={`sp2-card ${seleccion.includes(p.id) ? 'sp2-card--seleccionada' : ''}`}>
                  <label className="sp2-check">
                    <input
                      type="checkbox"
                      checked={seleccion.includes(p.id)}
                      onChange={() => toggleSeleccion(p.id)}
                    />
                  </label>
                  <div className="sp2-card-info">
                    <p className="sp2-nombre">{p.nombre_comercial}</p>
                    {p.molecula && <p className="sp2-mol">{p.molecula}</p>}
                    <p className="sp2-sub">{p.laboratorio}</p>
                    <div className="sp2-badges">
                      <span className="spc-badge">{p.linea || '-'}</span>
                      <span className="spc-badge">{p.forma || '-'}</span>
                    </div>
                  </div>
                  <div className="sp2-precio">
                    {precioEditando.id === p.id ? (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        autoFocus
                        className="sp-input-inline"
                        value={precioEditando.valor}
                        onChange={(e) => setPrecioEditando({ id: p.id, valor: e.target.value })}
                        onBlur={() => guardarPrecioInline(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') guardarPrecioInline(p.id)
                          if (e.key === 'Escape') setPrecioEditando({ id: null, valor: '' })
                        }}
                      />
                    ) : (
                      <button
                        className="sp-precio-btn"
                        onClick={() => setPrecioEditando({ id: p.id, valor: p.precio_usd != null ? String(p.precio_usd) : '' })}
                        title="Editar precio"
                      >
                        {p.precio_usd != null ? `$${formato(p.precio_usd)}` : 'Sin precio'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {totalPaginas > 1 && (
          <div className="sp-paginacion">
            <button disabled={paginaActual === 1} onClick={() => setPaginaActual(1)}>⏮️</button>
            <button disabled={paginaActual === 1} onClick={() => setPaginaActual((p) => p - 1)}>◀️</button>
            <span>Página {paginaActual} de {totalPaginas}</span>
            <button disabled={paginaActual === totalPaginas} onClick={() => setPaginaActual((p) => p + 1)}>▶️</button>
            <button disabled={paginaActual === totalPaginas} onClick={() => setPaginaActual(totalPaginas)}>⏭️</button>
          </div>
        )}

        {seleccion.length > 0 && (
          <div className="sp-lote">
            <strong>Aplicar a {seleccion.length} seleccionados:</strong>
            <select value={loteModo} onChange={(e) => setLoteModo(e.target.value)} className="sp-select sp-select--modo">
              <option value="fijo">Fijar precio</option>
              <option value="sumar">Sumar (+)</option>
              <option value="restar">Restar (−)</option>
              <option value="porciento">Porcentaje (%)</option>
            </select>
            <input
              type="number"
              step="0.01"
              placeholder={loteModo === 'porciento' ? '%' : 'Monto'}
              value={loteValor}
              onChange={(e) => setLoteValor(e.target.value)}
              className="sp-input sp-input--lote"
            />
            <button className="sp-btn-aplicar" onClick={aplicarLote} disabled={aplicando}>
              {aplicando ? 'Aplicando...' : 'Aplicar'}
            </button>
            {loteModo !== 'fijo' && (
              <span className="sp-hint">sumar/restar/% requieren precio base; los sin precio se omiten</span>
            )}
          </div>
        )}
      </div>
    </LayoutDepartamento>
  )
}

export default StaffPrecios