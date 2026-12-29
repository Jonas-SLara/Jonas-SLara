import fastify, { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";

const healthCheckDbRoute: FastifyPluginAsync = async (fastify: FastifyInstance) => {
    fastify.get("/check", async (request: FastifyRequest, reply: FastifyReply) => {
        
        /*const response = await fastify.pg.query(
            'SELECT NOW();'
        )*/

        return reply.status(200).send({
            timeNow: Date.now()
        })
    })
}

export default healthCheckDbRoute;