import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, RotateCcw, Pencil, Copy, Trash2, MessageCircle, Search } from 'lucide-react'
import staffApi from '../../api/staffAxios'
import LayoutDepartamento from '../../components/staff/LayoutDepartamento'
import { ModalCrearPresupuesto } from '../../components/staff/StaffComercialModals'
import generarPresupuestoPDF from '../../utils/generarPresupuestoPDF'
import './StaffComercial.css'
import './StaffClientes.css'
import './StaffPresupuestos.css'
import { useStaffUI } from '../../hooks/useStaffUI'
import StaffModal from '../../components/staff/StaffModal'
import StaffEstado from '../../components/staff/StaffEstado'
import { formatearUSD } from '../../utils/formato'

function formatUSD(v) {
  return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function formatFecha(f) {
  if (!f) return '—'
  return new Date(f).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}
function telefonoWhatsApp(tel) {
  const digits = String(tel || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('58')) return digits
  if (digits.startsWith('0')) return '58' + digits.slice(1)
  if (digits.length === 10) return '58' + digits
  return digits
}

const ESTADOS_PRESUPUESTO = [
  { id: '', titulo: 'Todos' },
  { id: 'vigente', titulo: 'Vigentes' },
  { id: 'convertido', titulo: 'Convertidos' },
  { id: 'vencido', titulo: 'Vencidos' },
]

function ModalPresupuestoDetalle({ presupuesto, onClose, onRecotizar, onGenerarPedido, onEditar, onDuplicar, onEliminar, avisar }) {
  const [detalle, setDetalle] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [pdfCargando, setPdfCargando] = useState(false)

  const [prevPresupuestoId, setPrevPresupuestoId] = useState(presupuesto?.id)
  if (presupuesto?.id !== prevPresupuestoId) {
    setPrevPresupuestoId(presupuesto?.id)
    setDetalle(null)
    setCargando(true)
    setError('')
  }

  useEffect(() => {
    if (!presupuesto) return
    let vivo = true
    staffApi.get(`/staff/presupuestos/${presupuesto.id}`)
      .then(({ data }) => { if (vivo) setDetalle(data) })
      .catch((err) => { if (vivo) setError(err.response?.data?.error || 'Error al cargar detalle') })
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [presupuesto])

  if (!presupuesto) return null

  const p = detalle || presupuesto
  const items = (detalle && detalle.items) || []
  const disponibles = items.filter((i) => i.disponible)
  const sinPrecio = items.filter((i) => !i.disponible)
  const total = disponibles.reduce((s, it) => s + Number(it.subtotal || 0), 0)
  const vencido = p?.estado === 'vencido' || (p?.fecha_expiracion && new Date(p.fecha_expiracion) < new Date())
  const convertido = p?.estado === 'convertido' || !!p?.orden_generada_id
  const wa = telefonoWhatsApp(p?.usuario?.telefono)
  const mensajeWA = encodeURIComponent(`Hola ${p?.usuario?.nombre || ''}, te compartimos el presupuesto #${p?.numero || p?.id} por ${formatearUSD(p?.total_usd || total)}.`)

  async function handleGenerarPdf() {
    if (!detalle) return
    setPdfCargando(true)
    try {
      await generarPresupuestoPDF({ detalle })
      avisar('PDF del presupuesto generado correctamente.')
    } catch (err) {
      avisar(err?.response?.data?.error || 'No se pudo generar el PDF', 'error')
    } finally {
      setPdfCargando(false)
    }
  }

  return (
    <StaffModal titulo={`Presupuesto #${presupuesto.numero || presupuesto.id}`} ancho="lg" onCerrar={onClose}>
      {error && <p className="spd-error">{error}</p>}
      {cargando ? (
        <StaffEstado tipo="cargando" filas={3} />
      ) : (
        <>
          <div className="spd-cabecera">
            <div className="spd-numero">
              <span className="spd-numero-label">Presupuesto N.º</span>
              <span className="spd-numero-valor">{presupuesto.numero || presupuesto.id}</span>
            </div>
            <div className="spd-meta">
              <span className={`spd-badge ${p.estado === 'vigente' && !vencido ? 'spd-badge--vigente' : ''}`}>
                {vencido ? 'vencido' : p.estado}
              </span>
              <p><strong>Emitido:</strong> {formatFecha(p.fecha_creacion)}</p>
              {p.fecha_expiracion && <p><strong>Válido hasta:</strong> {formatFecha(p.fecha_expiracion)}</p>}
            </div>
          </div>
          {p.usuario && (
            <div className="spd-cliente">
              <span className="spd-cliente-avatar">{(p.usuario.nombre || '?').trim().charAt(0).toUpperCase()}</span>
              <span className="spd-cliente-info">
                <strong>{p.usuario.nombre}</strong>
                <span>{p.usuario.email}</span>
              </span>
            </div>
          )}
          <hr className="spd-divisor" />
          <div className="spd-tabla">
            <div className="spd-fila spd-fila--cabecera">
              <span>Producto</span>
              <span className="spd-col-cant">Cant.</span>
              <span className="spd-col-precio">P. unitario</span>
              <span className="spd-col-subtotal">Subtotal</span>
            </div>
            {disponibles.map((item, i) => {
              const nombre = item.nombre || item.nombre_comercial || item.nombre_manual || 'Ítem manual'
              const esManual = !!item.es_manual || item.producto_id == null
              return (
                <div key={item.id || i} className="spd-fila">
                  <span className="spd-fila-nombre" title={nombre}>
                    {nombre}
                    {esManual && <span className="spd-badge-manual">Manual</span>}
                    <span className="spd-fila-nombre-cant">× {item.cantidad}</span>
                  </span>
                  <span className="spd-col-cant spd-fila-dato">{item.cantidad}</span>
                  <span className="spd-col-precio spd-fila-dato">${formatUSD(item.precio_unitario)}</span>
                  <span className="spd-col-subtotal spd-fila-subtotal">${formatUSD(item.subtotal)}</span>
                </div>
              )
            })}
            {sinPrecio.map((item, i) => {
              const nombre = item.nombre || item.nombre_comercial || item.nombre_manual || 'Ítem manual'
              return (
                <div key={`sin-${item.id || i}`} className="spd-fila spd-fila--sinprecio">
                  <span className="spd-fila-nombre">{nombre}<span className="spd-fila-nombre-cant">× {item.cantidad}</span></span>
                  <span className="spd-col-cant spd-fila-dato">—</span>
                  <span className="spd-col-precio spd-fila-dato">Sin precio</span>
                  <span className="spd-col-subtotal spd-fila-dato">Fuera del total</span>
                </div>
              )
            })}
            {items.length === 0 && <div className="spd-vacio">Sin productos.</div>}
          </div>
          {sinPrecio.length > 0 && <p className="spd-nota">Los productos sin precio no se incluyen en el total.</p>}
          <div className="spd-total"><span>Total del presupuesto</span><span>{formatearUSD(total)}</span></div>
          <p className="spd-nota">Suma de {disponibles.length} línea{disponibles.length === 1 ? '' : 's'} con precio.</p>
        </>
      )}
      <div className="spd-acciones spd-acciones--wrap">
        <button type="button" className="spd-btn spd-btn--outline" onClick={() => { onClose(); onDuplicar(presupuesto) }} disabled={cargando}><Copy size={15} /> Duplicar</button>
        <button type="button" className="spd-btn spd-btn--outline" onClick={() => { onClose(); onEditar(presupuesto, { vencido, convertido }) }} disabled={cargando || convertido} title={convertido ? 'No se puede editar un presupuesto convertido' : (vencido ? 'Los vencidos se recotizan/duplican' : 'Editar líneas')}><Pencil size={15} /> Editar</button>
        {wa ? (
          <a className="spd-btn spd-btn--outline" href={`https://wa.me/${wa}?text=${mensajeWA}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
        ) : (
          <button type="button" className="spd-btn spd-btn--outline" disabled title="El cliente no tiene teléfono"><MessageCircle size={15} /> WhatsApp</button>
        )}
        <button type="button" className="spd-btn spd-btn--outline spd-btn--danger" onClick={() => { onClose(); onEliminar(presupuesto) }} disabled={cargando || convertido} title={convertido ? 'No se puede eliminar un presupuesto convertido' : 'Eliminar presupuesto'}><Trash2 size={15} /> Eliminar</button>
        <button type="button" className="spd-btn spd-btn--outline" onClick={() => { onClose(); onRecotizar(presupuesto.id) }}><RotateCcw size={15} /> Recotizar</button>
        <button type="button" className="spd-btn spd-btn--primary" onClick={() => { onClose(); onGenerarPedido(presupuesto.id) }} disabled={convertido}>Generar pedido</button>
        <button type="button" className="spd-btn spd-btn--pdf" onClick={handleGenerarPdf} disabled={!detalle || pdfCargando}><Download size={15} /> {pdfCargando ? 'Generando PDF…' : 'Generar PDF'}</button>
      </div>
    </StaffModal>
  )
}

function StaffPresupuestos({ departamento = 'comercial', activo = 'presupuestos', titulo = 'Presupuestos' }) {
  const { confirmar, avisar } = useStaffUI()
  const [estado, setEstado] = useState('')
  const [buscar, setBuscar] = useState('')
  const [buscarDebounced, setBuscarDebounced] = useState('')
  const [pagina, setPagina] = useState(1)
  const [resultado, setResultado] = useState(null)
  const [intento, setIntento] = useState(0)
  const [modal, setModal] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [crearModal, setCrearModal] = useState(() => searchParams.get('nuevo') === '1')
  const [editarPresupuesto, setEditarPresupuesto] = useState(null)

  useEffect(() => {
    const t = setTimeout(() => setBuscarDebounced(buscar.trim()), 300)
    return () => clearTimeout(t)
  }, [buscar])

  useEffect(() => {
    if (searchParams.get('nuevo') === '1') {
      setSearchParams((prev) => {
        const siguiente = new URLSearchParams(prev)
        siguiente.delete('nuevo')
        return siguiente
      }, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const claveActual = `${estado}|${pagina}|${buscarDebounced}`

  useEffect(() => {
    let vivo = true
    const clave = `${estado}|${pagina}|${buscarDebounced}`
    staffApi.get('/staff/presupuestos', {
      params: { estado: estado || undefined, pagina, buscar: buscarDebounced || undefined },
    })
      .then(({ data }) => { if (vivo) setResultado({ clave, presupuestos: data?.presupuestos || [], totalPaginas: data?.total_paginas || 1 }) })
      .catch((err) => {
        if (!vivo) return
        console.error('Error al listar presupuestos', err)
        setResultado({ clave, error: err.response?.data?.error || 'No se pudieron cargar los presupuestos' })
      })
    return () => { vivo = false }
  }, [estado, pagina, buscarDebounced, intento])

  const vigente = resultado && resultado.clave === claveActual ? resultado : null
  const presupuestos = vigente?.presupuestos || []
  const totalPaginas = vigente?.totalPaginas || 1
  const error = vigente?.error || ''
  const cargando = !vigente

  function recargar() { setIntento((n) => n + 1) }
  function reintentar() { setResultado(null); setIntento((n) => n + 1) }

  async function recotizar(id) {
    try {
      await staffApi.post(`/staff/presupuestos/${id}/recotizar`)
      avisar('Presupuesto recotizado.')
      recargar()
    } catch (err) { avisar(err.response?.data?.error || 'Error al recotizar', 'error') }
  }

  async function duplicar(p) {
    try {
      await staffApi.post(`/staff/presupuestos/${p.id}/duplicar`)
      avisar(`Presupuesto #${p.numero || p.id} duplicado.`)
      recargar()
    } catch (err) { avisar(err.response?.data?.error || 'Error al duplicar', 'error') }
  }

  async function eliminar(p) {
    if (!(await confirmar({ titulo: `¿Eliminar presupuesto #${p.numero || p.id}?`, texto: 'Esta acción no se puede deshacer.', textoConfirmar: 'Eliminar', variante: 'peligro' }))) return
    try {
      await staffApi.delete(`/staff/presupuestos/${p.id}`)
      avisar('Presupuesto eliminado.')
      recargar()
    } catch (err) { avisar(err.response?.data?.error || 'No se pudo eliminar el presupuesto', 'error') }
  }

  async function editar(p, meta = {}) {
    const vencido = meta.vencido ?? (p?.estado === 'vencido' || (p?.fecha_expiracion && new Date(p.fecha_expiracion) < new Date()))
    const convertido = meta.convertido ?? (p?.estado === 'convertido' || !!p?.orden_generada_id)
    if (convertido) { avisar('No se puede editar un presupuesto ya convertido en pedido.', 'error'); return }
    if (vencido) {
      const ok = await confirmar({ titulo: 'Presupuesto vencido', texto: 'Un presupuesto vencido no se puede editar en sitio. Puedes duplicarlo/recotizarlo para crear una versión nueva.', textoConfirmar: 'Duplicar ahora' })
      if (ok) await duplicar(p)
      return
    }
    setEditarPresupuesto(p)
  }

  async function generarPedido(id) {
    if (!(await confirmar({ titulo: '¿Generar pedido desde este presupuesto?', textoConfirmar: 'Generar pedido' }))) return
    try {
      await staffApi.post(`/staff/presupuestos/${id}/generar-pedido`)
      avisar(`Pedido generado desde el presupuesto #${id}.`)
      recargar()
    } catch (err) { avisar(err.response?.data?.error || 'Error al generar pedido', 'error') }
  }

  return (
    <LayoutDepartamento departamento={departamento} activo={activo} titulo={titulo}>
      <div className="spu-toolbar">
        <div className="spu-buscar">
          <Search size={15} />
          <input type="text" className="sp-input spu-buscar__input" placeholder="Buscar por cliente, teléfono o #presupuesto" value={buscar} onChange={(e) => { setBuscar(e.target.value); setPagina(1) }} />
        </div>
        <select className="sp-input" value={estado} onChange={(e) => { setEstado(e.target.value); setPagina(1) }}>
          {ESTADOS_PRESUPUESTO.map((e) => <option key={e.id} value={e.id}>{e.titulo}</option>)}
        </select>
        <button className="sc-btn sc-btn--primary" onClick={() => setCrearModal(true)}>Nuevo presupuesto</button>
      </div>

      <div className="sc-lista-solicitudes" style={{ marginTop: 12 }}>
        {cargando ? (
          <StaffEstado tipo="cargando" filas={4} />
        ) : error ? (
          <StaffEstado tipo="error" mensaje={error} onReintentar={reintentar} />
        ) : presupuestos.length === 0 ? (
          <StaffEstado tipo="vacio" titulo="Sin presupuestos." />
        ) : (
          presupuestos.map((p) => {
            const wa = telefonoWhatsApp(p.usuario?.telefono)
            const msg = encodeURIComponent(`Hola ${p.usuario?.nombre || ''}, te compartimos el presupuesto #${p.numero || p.id}.`)
            const vencido = p?.estado === 'vencido' || (p?.fecha_expiracion && new Date(p.fecha_expiracion) < new Date())
            const convertido = p?.estado === 'convertido' || !!p?.orden_generada_id
            return (
              <div key={p.id} className="sc-solicitud-card spu-card">
                <button type="button" className="spu-card__main" onClick={() => setModal(p)}>
                  <div className="sc-solicitud-info">
                    <span className="sc-solicitud-id">#{p.numero || p.id}</span>
                    <span className="sc-solicitud-meta" style={{ marginLeft: 8 }}>
                      {p.usuario?.nombre || `Cliente #${p.usuario_id}`} · {formatFecha(p.fecha_creacion)} · {formatearUSD(p.total_usd)}
                    </span>
                  </div>
                  <span className={`sc-badge ${p.estado === 'vigente' && !vencido ? 'sc-badge--activo' : 'sc-badge--tipo'}`}>{vencido ? 'vencido' : p.estado}</span>
                </button>
                <div className="spu-card__actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="spu-icon-btn" title="Editar" onClick={() => editar(p, { vencido, convertido })} disabled={convertido}><Pencil size={15} /></button>
                  <button type="button" className="spu-icon-btn" title="Duplicar" onClick={() => duplicar(p)}><Copy size={15} /></button>
                  {wa ? (
                    <a className="spu-icon-btn" title="WhatsApp" href={`https://wa.me/${wa}?text=${msg}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /></a>
                  ) : (
                    <button type="button" className="spu-icon-btn" title="Sin teléfono" disabled><MessageCircle size={15} /></button>
                  )}
                  <button type="button" className="spu-icon-btn spu-icon-btn--danger" title="Eliminar" onClick={() => eliminar(p)} disabled={convertido}><Trash2 size={15} /></button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {totalPaginas > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <button className="sc-btn sc-btn--outline" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Anterior</button>
          <span style={{ fontSize: '0.85rem' }}>Pág {pagina} de {totalPaginas}</span>
          <button className="sc-btn sc-btn--outline" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>Siguiente</button>
        </div>
      )}

      <ModalPresupuestoDetalle presupuesto={modal} onClose={() => setModal(null)} onRecotizar={recotizar} onGenerarPedido={generarPedido} onEditar={editar} onDuplicar={duplicar} onEliminar={eliminar} avisar={avisar} />
      {(crearModal || editarPresupuesto) && (
        <ModalCrearPresupuesto
          presupuesto={editarPresupuesto}
          cliente={editarPresupuesto?.usuario || null}
          onClose={() => { setCrearModal(false); setEditarPresupuesto(null) }}
          onCreado={() => { recargar(); setCrearModal(false); setEditarPresupuesto(null) }}
          onGuardado={() => { avisar('Presupuesto actualizado.'); recargar(); setCrearModal(false); setEditarPresupuesto(null) }}
        />
      )}
    </LayoutDepartamento>
  )
}

export default StaffPresupuestos
