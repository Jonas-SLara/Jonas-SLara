import { FastifyInstance } from "fastify"

export default async function messageRoutes(app: FastifyInstance) {
  app.post("/messages/text", async (request, reply) => {
    //TODO envio de mensagem de texto por um atendente
  })
}