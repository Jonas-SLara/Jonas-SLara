import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration00011798059819022 implements MigrationInterface {
    name = 'Migration00011798059819022'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."mensagens_status_enum" AS ENUM('sent', 'delivered', 'read', 'failed')`);
        await queryRunner.query(`CREATE TABLE "mensagens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "meta_message_id" character varying(255), "conversa_id" uuid NOT NULL, "direcao" character varying(20) NOT NULL, "tipo" character varying(30) NOT NULL, "conteudo" text, "status" "public"."mensagens_status_enum" NOT NULL DEFAULT 'sent', "ocorrida_em" TIMESTAMP WITH TIME ZONE, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_06330a3a7fc71de8f0a6f234f86" UNIQUE ("meta_message_id"), CONSTRAINT "PK_c2ba5218f1bff3363548479d2f3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b05d09a9c8ced1ff697941b822" ON "mensagens"  ("conversa_id") `);
        await queryRunner.query(`CREATE TABLE "conversas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone_number_id" character varying(100) NOT NULL, "contato_id" character varying(100) NOT NULL, "nome_contato" character varying(255), "status" character varying(30) NOT NULL DEFAULT 'aberta', "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "atualizada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_conversa_numero_contato" UNIQUE ("phone_number_id", "contato_id"), CONSTRAINT "PK_437d17a2367997521e4f46cb5ab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('ATTENDANT', 'ADMIN')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "email" character varying(255) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" "public"."users_role_enum" NOT NULL DEFAULT 'ATTENDANT', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "mensagens" ADD CONSTRAINT "FK_b05d09a9c8ced1ff697941b8229" FOREIGN KEY ("conversa_id") REFERENCES "conversas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "mensagens" DROP CONSTRAINT "FK_b05d09a9c8ced1ff697941b8229"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
        await queryRunner.query(`DROP TABLE "conversas"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b05d09a9c8ced1ff697941b822"`);
        await queryRunner.query(`DROP TABLE "mensagens"`);
        await queryRunner.query(`DROP TYPE "public"."mensagens_status_enum"`);
    }

}
