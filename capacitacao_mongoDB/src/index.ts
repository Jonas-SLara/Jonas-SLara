import { closeConnection } from "./database/connection.js"
import { listarPedidosEmEntrega } from "./services/pedidos.service.js"

try {
  const pedidos = await listarPedidosEmEntrega()
  console.log("Pedidos em entrega:")
  console.dir(pedidos, { depth: null })
} catch (error) {
  console.error("Não foi possível consultar os pedidos:", error)
  process.exitCode = 1
} finally {
  await closeConnection()
}
