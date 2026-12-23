import fastify, { FastifyInstance, FastifyPluginAsync } from "fastify";
import fastifyPostgres from "@fastify/postgres";
import { env } from "../config/env";
import fastifyPlugin from "fastify-plugin";
import { AppDataSource } from "../infra/database/datasource";
import { DataSource } from "typeorm";

// Estende a tipagem do fastify para reconhecer fastify.orm no Typescript. pattern Decorator
declare module 'fastify' {
    interface FastifyInstance {
        orm: DataSource;
    }
}

export default fastifyPlugin(async (fastify: FastifyInstance) => {
    try {
        //inicia a conexão com o banco
        await AppDataSource.initialize();
        fastify.log.info('Conexão com o banco estabelecida');

        //disponibiliza o Datasource globalmente no objeto de instancia do fastify
        fastify.decorate('orm', AppDataSource);

        fastify.addHook('onClose', async (instance) => {
            if(instance.orm.isInitialized){
                await instance.orm.destroy();
            }
        });
    } catch (error) {
        fastify.log.error(error, "Erro ao conectar no banco de dados");
        throw error;
    }
});