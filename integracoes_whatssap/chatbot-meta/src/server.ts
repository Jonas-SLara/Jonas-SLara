/**
 * @author
 * @apiNote Server.ts fica responsavel por apenas iniciar o servidor
 */

import { buildApp } from "./app"
import { env } from "./config/env";

const start = async () => {
    const app = await buildApp();

    try{
        await app.listen({
            port: env.app.port,
            host: '0.0.0.0'
        })
        app.log.info(`SERVER STARTED IN ${ env.app.port} IN HOST 0.0.0.0`)
    } catch(error) {
        app.log.error(error);
        process.exit(1);
    }
}

start();