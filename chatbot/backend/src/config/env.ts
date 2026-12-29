import dotenv from "dotenv";

dotenv.config();

/**
 * @param name 
 * @returns o valor da variavel de ambiente configurada
 */
const requireEnv = (name: string)=>{
    const value = process.env[name]
    if(!value || value === undefined) throw new Error(`Variavel ${name} não configurada na aplicação`);
    return value;
}

export const env = {
    app: {
        port: Number(requireEnv('APP_PORT')),
        webhookToken: requireEnv('WEBHOOK_TOKEN'),
        instanceName: requireEnv('INSTANCE_NAME'),
        evolutionApiUrl: requireEnv('EVOLUTION_API_URL'),
        evolutionApiKey: requireEnv('EVOLUTION_API_KEY'),
    },
    database: {
        url: requireEnv('DATABASE_URL_APP')
    },
}