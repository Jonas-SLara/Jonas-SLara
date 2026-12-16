import type { Document, WithId } from "mongodb"

import { getDatabase } from "../database/connection.js"

export async function listarPedidosEmEntrega(): Promise<WithId<Document>[]> {
  const database = await getDatabase()

  return database.collection("pedidos").find(
    { status: "EM_ENTREGA" },
    {
      projection: {
        codigo: 1,
        status: 1,
        "endereco_entrega.cidade": 1,
        "valores.total": 1
      }
    }
  ).toArray()
}
