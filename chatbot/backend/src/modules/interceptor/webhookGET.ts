import { Transform } from "node:stream";
import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { AppMeta } from "../../database/models/appMeta.entity";
import { metaWebhookPayloadSchema, webhookParamsSchema, webhookVerificationQuerySchema, } from "./webhook.schema";
import { MetaWebhookService } from "./webhook.service";

declare module "fastify" {
    interface FastifyRequest {
        rawBody?: Buffer;
    }
}

/**
 * @author Jonas 
 * Webhook de verificação 
 * @param fastify 
 */
const webhookGetRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
    const routes = fastify.withTypeProvider<ZodTypeProvider>();
    const webhookService = new MetaWebhookService(fastify.orm.getRepository(AppMeta));
    routes.get(
        "/webhooks/meta/:appUUID",
        {
            schema: {
                params: webhookParamsSchema,
                querystring: webhookVerificationQuerySchema,
            },
        },
        async (request, reply) => {
            const app = await webhookService.findActiveAppByUuid(request.params.appUUID);
            if (!app) {
                return reply.code(404).send({ error: "Meta app not found" });
            }
            const mode = request.query["hub.mode"];
            const verifyToken = request.query["hub.verify_token"];
            const challenge = request.query["hub.challenge"];
            if (!webhookService.isValidVerificationRequest(mode, verifyToken, challenge, app.metaVerifyToken)) {
                request.log.warn({ appUUID: app.uuid }, "Rejected Meta webhook verification request");
                return reply.code(403).send({ error: "Webhook verification failed" });
            }
            return reply.code(200).type("text/plain").send(challenge);
        },
    );
}

export default webhookGetRoutes;