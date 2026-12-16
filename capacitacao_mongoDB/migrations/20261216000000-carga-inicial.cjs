const { readFileSync } = require("node:fs")
const { resolve } = require("node:path")
const { EJSON } = require("bson")

function lerDocumento(nomeArquivo) {
  const caminho = resolve(__dirname, "..", "docs", nomeArquivo)
  return EJSON.parse(readFileSync(caminho, "utf-8"), { relaxed: false })
}

module.exports = {
  async up(db) {
    await db.createCollection("clientes")
    await db.createCollection("pedidos")

    await db.collection("clientes").createIndex({ nome: 1 })
    await db.collection("clientes").createIndex({ "enderecos.cidade": 1 })
    await db.collection("pedidos").createIndex({ codigo: 1 }, { unique: true })
    await db.collection("pedidos").createIndex({ status: 1 })
    await db.collection("pedidos").createIndex({ cliente_id: 1 })

    await db.collection("produtos").insertOne(lerDocumento("produtos.json"))
    await db.collection("entregadores").insertOne(lerDocumento("entregadores.json"))
    await db.collection("promocoes").insertOne(lerDocumento("promocoes.json"))
    await db.collection("clientes").insertOne(lerDocumento("clientes.json"))
    await db.collection("pedidos").insertOne(lerDocumento("pedidos.json"))
  },

  async down(db) {
    await db.collection("pedidos").drop()
    await db.collection("clientes").drop()
  }
}
