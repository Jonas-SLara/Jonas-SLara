import { FastifyInstance } from "fastify"
import { z } from "zod"
import { sendMessageSchema } from "./messages.shema"
import { sendTextMessage } from "./messages.service"
import { EvolutionApiError } from "../../types/errors"


export default async function messageRoutes(app: FastifyInstance) {
  app.post("/messages", async (request, reply) => {

    const parsedBody = sendMessageSchema.safeParse(request.body)

    if (!parsedBody.success) {
      return reply.code(400).send({
        message: "Dados inválidos."
      })
    }

    try {
      const result = await sendTextMessage(parsedBody.data)

      return reply.code(200).send({
        message: "Solicitação de envio aceita pela Evolution.",
        data: result,
      })
    } catch (error) {
      request.log.error(
        {
          err: error,
          evolutionStatus:
            error instanceof EvolutionApiError
              ? error.status
              : undefined,
        },
        "Erro ao enviar mensagem pela Evolution",
      )

      return reply.code(502).send({
        message: "Não foi possível enviar a mensagem pela Evolution.",
      })
    }
  })
}