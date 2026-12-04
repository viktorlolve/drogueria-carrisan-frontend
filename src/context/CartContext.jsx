import { createContext, useContext, useState, useEffect } from 'react'
import { safeGetItem, safeSetItem } from '../utils/safeStorage'

const CartContext = createContext()

const getCartKey = (producto) => {
  if (!producto) return null
  if (producto.presupuesto_item_id) return `manual:${producto.presupuesto_item_id}`
  return producto.id
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    const guardado = safeGetItem('carrito')
    return guardado ? JSON.parse(guardado) : []
  })

  useEffect(() => {
    safeSetItem('carrito', JSON.stringify(items))
  }, [items])

  function addItem(producto, cantidad = 1) {
    // Productos sin precio ("consultar precio") no entran al carrito:
    // se piden por requerimiento hasta que el due├▒o fije precio.
    if (producto.precio_usd == null || Number(producto.precio_usd) <= 0) {
      return
    }
    setItems((prev) => {
      const key = getCartKey(producto)
      const existente = prev.find((item) => getCartKey(item.producto) === key)
      if (existente) {
        return prev.map((item) =>
          getCartKey(item.producto) === key
            ? { ...item, cantidad: item.cantidad + cantidad, producto: { ...item.producto, ...producto } }
            : item
        )
      }
      return [...prev, { producto, cantidad }]
    })
  }

  // ­ƒåò Agrega un producto cotizado: guarda un snapshot del precio y la
  // vigencia en el momento de agregarlo, independiente de la tabla
  // cotizaciones. Cantidad fija en 1 porque estos productos no manejan cantidad.
  function addItemCotizado(producto, cotizacion) {
    setItems((prev) => {
      const key = getCartKey(producto)
      const existente = prev.find((item) => getCartKey(item.producto) === key)
      const snapshot = {
        cotizacion_id: cotizacion.id,
        precio_unitario: cotizacion.precio_unitario,
        fecha_expiracion: cotizacion.fecha_expiracion,
      }
      if (existente) {
        // Ya estaba (ej. cotizaci├│n renovada) -> refrescamos el snapshot
        return prev.map((item) =>
          getCartKey(item.producto) === key
            ? { ...item, cotizacion: snapshot }
            : item
        )
      }
      return [...prev, { producto, cantidad: 1, cotizacion: snapshot }]
    })
  }

  function removeItem(productoId) {
    setItems((prev) => prev.filter((item) => getCartKey(item.producto) !== productoId))
  }

  function updateCantidad(productoId, cantidad) {
    if (cantidad <= 0) {
      removeItem(productoId)
      return
    }
    setItems((prev) =>
      prev.map((item) =>
        getCartKey(item.producto) === productoId ? { ...item, cantidad } : item
      )
    )
  }

  function clearCart() {
    setItems([])
  }

  // ­ƒåò Precio efectivo de una l├¡nea: el de la cotizaci├│n si es un ├¡tem
  // cotizado, o el precio normal del producto en caso contrario.
  function precioEfectivo(item) {
    return item.cotizacion ? item.cotizacion.precio_unitario : item.producto.precio_usd
  }

  // ­ƒåò True si el ├¡tem viene de una cotizaci├│n y ya pas├│ su fecha de expiraci├│n.
  function esCotizacionVencida(item) {
    if (!item.cotizacion) return false
    return new Date(item.cotizacion.fecha_expiracion) < new Date()
  }

  const total = items.reduce(
    (acc, item) => acc + precioEfectivo(item) * item.cantidad,
    0
  )

  const value = {
    items,
    addItem,
    addItemCotizado,
    removeItem,
    updateCantidad,
    clearCart,
    total,
    precioEfectivo,
    esCotizacionVencida,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  return useContext(CartContext)
}
