import dotenv from "dotenv";

dotenv.config;

const requireEnv = (name: string)=>{
    const value = process.env[name]
    if(!value || value === undefined) throw new Error(`Variavel ${name} não configurada na aplicação`);
    return value;
}

export const env = {
    app: {
        port: Number(process.env.APP_PORT),
        verifyToken: process.env.VERIFY_TOKEN
    },

    database: {
        url: requireEnv('DATABASE_URL')
    }
}