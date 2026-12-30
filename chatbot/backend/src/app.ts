import fastify from "fastify";
import database from "./plugins/database.js";
import healthCheckDbRoute from "./healthCheck.js";
import { ZodTypeProvider, serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import messageRoutes from "./modules/chat/messages.routes.js";
import webhookGetRoutes from "./modules/interceptor/webhookGET.js";
import webhookPostRoutes from "./modules/interceptor/webhookPOST.js";

const options = {
    logger: true
}

/**
 * @author Jonas
 * @returns instance of fastify for server
 */
export async function buildApp() {

    //type provider
    const app = fastify({...options})
        .withTypeProvider<ZodTypeProvider>()

    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)

    //Registro do Postgres
    app.register(database)

    //Registro de rotas
    app.register(healthCheckDbRoute, {
        prefix: '/api'
    })

    await app.register(webhookGetRoutes, {
        prefix: "/api",
    })

    await app.register(webhookPostRoutes, {
        prefix: "/api",
    })

    await app.register(messageRoutes, {
        prefix: "/api",
    })


    return app;
}
