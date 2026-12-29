import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";

/**
 * @author Jonas
 * @param fastify 
 * @example /api/webhooks/meta/:appUUID   o :appUUID é um parametro na rota para buscar a chave do app no banco e validar
 */

type WebhookParams = {
    appKey: string
}

type VerifyQuery = {
    "hub.mode"?: string
    "hub.verify_token"?: string
    "hub.challenge"?: string
}

/**
 * Estas funções representam serviços que você ainda precisa
 * implementar no seu projeto.
 */
declare function buscarAppPorWebhookKey(appKey: string,): Promise<{ id: number; appSecret: string } | null>

declare function buscarVerifyToken(appSecret: string,): Promise<string>

const webhookRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
    fastify.post("/hook/:appUUID", async (request: FastifyRequest, reply: FastifyReply) => {
        request.log.info({ payload: request.body }, "Webhook recebido da Evolution",)
        return reply.code(200).send({ received: true, payload: request.body })
    })

    fastify.get<{
        Params: WebhookParams
        Querystring: VerifyQuery
    }>("/webhooks/meta/:appKey", async (request, reply) => {
        const { appKey } = request.params

        const mode = request.query["hub.mode"]
        const tokenRecebido = request.query["hub.verify_token"]
        const challenge = request.query["hub.challenge"]

        const app = await buscarAppPorWebhookKey(appKey)

        if (!app) {
            return reply.code(404).send()
        }

        const tokenEsperado = await buscarVerifyToken(app.appSecret)

        if (
            mode !== "subscribe" ||
            !tokenRecebido ||
            tokenRecebido !== tokenEsperado ||
            !challenge
        ) {
            return reply.code(403).send()
        }

        return reply
            .code(200)
            .type("text/plain")
            .send(challenge)
    })
}

export default webhookRoutes;