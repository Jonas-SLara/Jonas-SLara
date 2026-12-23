import fastify from "fastify";
import database from "./plugins/database.js";
import healthCheckDbRoute from "./healthCheck.js";

export async function buildApp() {
    const app = fastify({
        logger: true
    })

    //Registro do Postgres
    app.register(database)

    //Registro de rotas
    app.register(healthCheckDbRoute, {
        prefix: '/api'
    })

    return app;
}