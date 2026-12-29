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
        metaToken: requireEnv('META_VERIFY_TOKEN')
    },
    database: {
        url: requireEnv('DATABASE_URL_APP')
    },
}