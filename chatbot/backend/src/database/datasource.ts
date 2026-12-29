import { DataSource } from "typeorm";
import { env } from "../config/env";
import { join } from "node:path";
import "reflect-metadata";

export const AppDataSource = new DataSource({
    type: 'postgres',
    url: env.database.url,
    logging: true,
    entities: [join(__dirname, './models/**/*.entity.{ts,js}')],
    migrations: [join(__dirname, './migrations/**/*.{ts,js}')],
    synchronize: false, // o schema muda somente por migrations
    
})