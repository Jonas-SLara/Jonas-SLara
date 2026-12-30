import { MigrationInterface, QueryRunner } from "typeorm";

export class V2_1798607134142 implements MigrationInterface {
    name = 'V2_1798607134142'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "FK_2e78142e449c5afe171888a904c"`);
        await queryRunner.query(`DROP INDEX "public"."idx_contact_id"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP CONSTRAINT "UQ_1e64bce96513700f083a27260a4"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "whatsapp_contact_id"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "phone"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "created_at"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "updated_at"`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "client_name" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "client_phone" character varying(18) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "client_email" character varying(30) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "client_cpf" character varying(11) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "whatsapp_contact_id" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "UQ_4e9999c7011866ec70674b8ae07" UNIQUE ("whatsapp_contact_id")`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "client_name" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "client_phone" character varying(30) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "last_customer_message_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "last_message_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "contact" DROP CONSTRAINT "PK_2cbbe00f59ab6b3bb5b8d19f989"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "id"`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "id" SERIAL NOT NULL`);
        await queryRunner.query(`ALTER TABLE "contact" ADD CONSTRAINT "PK_2cbbe00f59ab6b3bb5b8d19f989" PRIMARY KEY ("id")`);
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "uq_chat_phone_contact"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "contact_id"`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "contact_id" integer`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "uq_chat_phone_contact" UNIQUE ("phone_id", "whatsapp_contact_id")`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "FK_2e78142e449c5afe171888a904c" FOREIGN KEY ("contact_id") REFERENCES "contact"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "FK_2e78142e449c5afe171888a904c"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "uq_chat_phone_contact"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "contact_id"`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "contact_id" uuid NOT NULL`);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "uq_chat_phone_contact" UNIQUE ("phone_id", "contact_id")`);
        await queryRunner.query(`ALTER TABLE "contact" DROP CONSTRAINT "PK_2cbbe00f59ab6b3bb5b8d19f989"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "id"`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "id" uuid NOT NULL DEFAULT uuid_generate_v4()`);
        await queryRunner.query(`ALTER TABLE "contact" ADD CONSTRAINT "PK_2cbbe00f59ab6b3bb5b8d19f989" PRIMARY KEY ("id")`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "last_message_at"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "last_customer_message_at"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "client_phone"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "client_name"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP CONSTRAINT "UQ_4e9999c7011866ec70674b8ae07"`);
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "whatsapp_contact_id"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "client_cpf"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "client_email"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "client_phone"`);
        await queryRunner.query(`ALTER TABLE "contact" DROP COLUMN "client_name"`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "phone" character varying(30) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "name" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "contact" ADD "whatsapp_contact_id" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "contact" ADD CONSTRAINT "UQ_1e64bce96513700f083a27260a4" UNIQUE ("whatsapp_contact_id")`);
        await queryRunner.query(`CREATE INDEX "idx_contact_id" ON "chat" USING btree ("contact_id") `);
        await queryRunner.query(`ALTER TABLE "chat" ADD CONSTRAINT "FK_2e78142e449c5afe171888a904c" FOREIGN KEY ("contact_id") REFERENCES "contact"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

}
