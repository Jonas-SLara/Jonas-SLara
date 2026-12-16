import { afterAll, describe, expect, it } from "vitest"

import { closeConnection, getDatabase } from "../src/database/connection.js"

describe("conexão com MongoDB", () => {
  afterAll(async () => {
    await closeConnection()
  })

  it("responde ao comando ping", async () => {
    const database = await getDatabase()
    const resultado = await database.command({ ping: 1 })

    expect(resultado.ok).toBe(1)
  })
})
