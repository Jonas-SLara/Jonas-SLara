import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";

/**
 * @author Jonas
 * @param fastify 
 * @example /api/webhooks/meta/:appUUID   o :appUUID é um parametro na rota para buscar a chave do app no banco e validar
 */

type VerifyQuery = {
  "hub.mode"?: string
  "hub.verify_token"?: string
  "hub.challenge"?: string
}

const webhookRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
    fastify.post("/hook/:appUUID", async (request: FastifyRequest, reply: FastifyReply) => {
        request.log.info({ payload: request.body }, "Webhook recebido da Evolution",)
        return reply.code(200).send({ received: true, payload: request.body })
    })

    fastify.get()
}

export default webhookRoutes;