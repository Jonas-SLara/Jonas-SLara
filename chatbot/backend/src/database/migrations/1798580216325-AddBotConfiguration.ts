import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBotConfiguration1798580216325 implements MigrationInterface {
    name = 'AddBotConfiguration1798580216325'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."support_session_status_enum" AS ENUM('queued', 'active', 'completed')`);
        await queryRunner.query(`CREATE TABLE "support_session" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status" "public"."support_session_status_enum" NOT NULL DEFAULT 'queued', "notes" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "started_at" TIMESTAMP WITH TIME ZONE, "completed_at" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "chat_id" uuid NOT NULL, "account_id" integer NOT NULL, "attendant_id" uuid, CONSTRAINT "PK_b7ce66434e7eef5da0554e2e25d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('ATTENDANT', 'ADMIN')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "email" character varying(255) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" "public"."users_role_enum" NOT NULL DEFAULT 'ATTENDANT', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "account_id" integer NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "attendant" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, CONSTRAINT "REL_82c68c279c4adb6e3d2ec4a43c" UNIQUE ("user_id"), CONSTRAINT "PK_0f816ac9013a3351bfb034bdc2a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."mensagens_direcao_enum" AS ENUM('client', 'server')`);
        await queryRunner.query(`CREATE TYPE "public"."mensagens_status_enum" AS ENUM('sent', 'delivered', 'read', 'failed')`);
        await queryRunner.query(`CREATE TABLE "mensagens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "meta_message_id" character varying(255), "chat_id" uuid NOT NULL, "direcao" "public"."mensagens_direcao_enum" NOT NULL, "tipo" character varying(30) NOT NULL, "text" text, "status" "public"."mensagens_status_enum" NOT NULL DEFAULT 'sent', "sent" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "sender_attendant_id" uuid, CONSTRAINT "UQ_06330a3a7fc71de8f0a6f234f86" UNIQUE ("meta_message_id"), CONSTRAINT "PK_c2ba5218f1bff3363548479d2f3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_03412d2421e231bc41b19115a0" ON "mensagens"  ("chat_id") `);
        await queryRunner.query(`CREATE TABLE "contact" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "whatsapp_contact_id" character varying(100) NOT NULL, "name" character varying(255), "phone" character varying(30) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_1e64bce96513700f083a27260a4" UNIQUE ("whatsapp_contact_id"), CONSTRAINT "PK_2cbbe00f59ab6b3bb5b8d19f989" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "chat" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status" character varying(30) NOT NULL DEFAULT 'aberta', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "update_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "phone_id" uuid NOT NULL, "contact_id" uuid NOT NULL, CONSTRAINT "uq_chat_phone_contact" UNIQUE ("phone_id", "contact_id"), CONSTRAINT "PK_9d0b2ba74336710fd31154738a5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_contact_id" ON "chat"  ("contact_id") `);
        await queryRunner.query(`CREATE TABLE "whatsapp_phone" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone_number_id" character varying(100) NOT NULL, "display_phone_number" character varying(30) NOT NULL, "verified_name" character varying(200), "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "whatsapp_business_account_id" integer NOT NULL, CONSTRAINT "UQ_e0a6a7d751c6aa8a333ec8c97c0" UNIQUE ("phone_number_id"), CONSTRAINT "PK_852664ccbf2eafb2b0b22af0f41" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "whatsapp_business_account" ("id" SERIAL NOT NULL, "waba_id" character varying(100) NOT NULL, "name" character varying(200) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "app_meta_id" uuid NOT NULL, CONSTRAINT "UQ_6b74ae9f85651f164ac72bf9b33" UNIQUE ("waba_id"), CONSTRAINT "PK_b609887501ad45a9f7e2872cfb0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "app_meta" ("uuid" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(200) NOT NULL, "meta_app_id" character varying(255) NOT NULL, "is_dev" boolean NOT NULL, "is_active" boolean NOT NULL, "app_secret" character varying(255) NOT NULL, "meta_access_token" character varying(255) NOT NULL, "meta_verify_token" character varying(255) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "account_id" integer NOT NULL, CONSTRAINT "uq_meta_app_id" UNIQUE ("meta_app_id"), CONSTRAINT "PK_b1546effd0c2d2c7e14cc3eeb60" PRIMARY KEY ("uuid"))`);
        await queryRunner.query(`CREATE TABLE "account" ("id" SERIAL NOT NULL, "account_name" character varying(100) NOT NULL, "company_name" character varying(100) NOT NULL, "cnpj" character varying(18) NOT NULL, "business_portfolio_id" character varying(100) NOT NULL, "verified" boolean NOT NULL DEFAULT false, "date_verified" date, "email_contact" character varying(255), "phone_contact" character varying(18), "site_contact" character varying(255), "cep" character varying(14), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "update_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_171329422d0497d9cd080b2b696" UNIQUE ("business_portfolio_id"), CONSTRAINT "PK_54115ee388cdb6d86bb4bf5b2ea" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."bot_configuration_outside_business_hours_behavior_enum" AS ENUM('auto_reply', 'queue_for_human', 'no_reply')`);
        await queryRunner.query(`CREATE TABLE "bot_configuration" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "is_enabled" boolean NOT NULL DEFAULT true, "timezone" character varying(64) NOT NULL DEFAULT 'America/Sao_Paulo', "business_hours" jsonb NOT NULL, "outside_business_hours_behavior" "public"."bot_configuration_outside_business_hours_behavior_enum" NOT NULL DEFAULT 'auto_reply', "outside_business_hours_message" text, "agent_settings" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "account_id" integer NOT NULL, CONSTRAINT "REL_c093f1ea32536cb8ea164266e4" UNIQUE ("account_id"), CONSTRAINT "PK_ae8709a473d3aea360f7aab179a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "support_session" ADD CONSTRAINT "FK_88e7b8df5a04853c2c51f552909" FOREIGN KEY ("chat_id") REFERENCES "chat"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "support_session" ADD CONSTRAINT "FK_532876ed417464000472d0f0646" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "support_session" ADD CONSTRAINT "FK_f2702edad62edf142441e499d31" FOREIGN KEY ("attendant_id") REFERENCES "attendant"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "FK_17a709b8b6146c491e6615c29d7" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attendant" ADD CONSTRAINT "FK_82c68c279c4adb6e3d2ec4a43cf" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mensagens" ADD CONSTRAINT "FK_03412d2421e231bc41b19115a02" FOREIGN KEY ("chat_id") REFERENCES "chat"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "mensagens" ADD CONSTRAINT "FK_a2ca7e2d3ac46052f213b55a5fa" FOREIGN KEY ("sender_attendant_id") REFERENCES "attendant"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "FK_da582f3e751e6f261dda0ac47d8" FOREIGN KEY ("phone_id") REFERENCES "whatsapp_phone"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "FK_2e78142e449c5afe171888a904c" FOREIGN KEY ("contact_id") REFERENCES "contact"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "whatsapp_phone" ADD CONSTRAINT "FK_cd673ab1e46faf3a1c48df81f10" FOREIGN KEY ("whatsapp_business_account_id") REFERENCES "whatsapp_business_account"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "whatsapp_business_account" ADD CONSTRAINT "FK_52ec25186aa5919f4972d548fa0" FOREIGN KEY ("app_meta_id") REFERENCES "app_meta"("uuid") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "app_meta" ADD CONSTRAINT "FK_a36290f2c8dff33bc7607d7b339" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bot_configuration" ADD CONSTRAINT "FK_c093f1ea32536cb8ea164266e42" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "bot_configuration" DROP CONSTRAINT "FK_c093f1ea32536cb8ea164266e42"`);
        await queryRunner.query(`ALTER TABLE "app_meta" DROP CONSTRAINT "FK_a36290f2c8dff33bc7607d7b339"`);
        await queryRunner.query(`ALTER TABLE "whatsapp_business_account" DROP CONSTRAINT "FK_52ec25186aa5919f4972d548fa0"`);
        await queryRunner.query(`ALTER TABLE "whatsapp_phone" DROP CONSTRAINT "FK_cd673ab1e46faf3a1c48df81f10"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "FK_2e78142e449c5afe171888a904c"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "FK_da582f3e751e6f261dda0ac47d8"`);
        await queryRunner.query(`ALTER TABLE "mensagens" DROP CONSTRAINT "FK_a2ca7e2d3ac46052f213b55a5fa"`);
        await queryRunner.query(`ALTER TABLE "mensagens" DROP CONSTRAINT "FK_03412d2421e231bc41b19115a02"`);
        await queryRunner.query(`ALTER TABLE "attendant" DROP CONSTRAINT "FK_82c68c279c4adb6e3d2ec4a43cf"`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_17a709b8b6146c491e6615c29d7"`);
        await queryRunner.query(`ALTER TABLE "support_session" DROP CONSTRAINT "FK_f2702edad62edf142441e499d31"`);
        await queryRunner.query(`ALTER TABLE "support_session" DROP CONSTRAINT "FK_532876ed417464000472d0f0646"`);
        await queryRunner.query(`ALTER TABLE "support_session" DROP CONSTRAINT "FK_88e7b8df5a04853c2c51f552909"`);
        await queryRunner.query(`DROP TABLE "bot_configuration"`);
        await queryRunner.query(`DROP TYPE "public"."bot_configuration_outside_business_hours_behavior_enum"`);
        await queryRunner.query(`DROP TABLE "account"`);
        await queryRunner.query(`DROP TABLE "app_meta"`);
        await queryRunner.query(`DROP TABLE "whatsapp_business_account"`);
        await queryRunner.query(`DROP TABLE "whatsapp_phone"`);
        await queryRunner.query(`DROP INDEX "public"."idx_contact_id"`);
        await queryRunner.query(`DROP TABLE "chat"`);
        await queryRunner.query(`DROP TABLE "contact"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_03412d2421e231bc41b19115a0"`);
        await queryRunner.query(`DROP TABLE "mensagens"`);
        await queryRunner.query(`DROP TYPE "public"."mensagens_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."mensagens_direcao_enum"`);
        await queryRunner.query(`DROP TABLE "attendant"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
        await queryRunner.query(`DROP TABLE "support_session"`);
        await queryRunner.query(`DROP TYPE "public"."support_session_status_enum"`);
    }

}
