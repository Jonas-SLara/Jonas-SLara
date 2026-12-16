import "dotenv/config"
import { Db, MongoClient } from "mongodb"

const uri = process.env.MONGODB_URI

let client: MongoClient | undefined
let database: Db | undefined

export async function getDatabase(): Promise<Db> {

  if (!uri) {
    throw new Error("Defina MONGODB_URI no arquivo .env.")
  }

  if (!database) {
    client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000
    })
    await client.connect()
    database = client.db()
    console.log("MongoDB conectado com sucesso.")
  }

  return database
}

export async function closeConnection(): Promise<void> {
  await client?.close()
  client = undefined
  database = undefined
}
