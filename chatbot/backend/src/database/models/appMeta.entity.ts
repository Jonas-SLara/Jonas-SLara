import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Account } from "./account.entity";
import { WhatsAppBusinessAccount } from "./whatsappBusinessAccount.entity";

/**
 * @author Jonas
 * @description Registra o app usado para integrar o backend à Meta. Representa a aplicação e seus casos de uso na conta na Meta 
 * depois que for corretamente criado e configurado para o envio de mensagens com um número da conta,
 * @apiNote No sistema, cada conta de mensagens será gerenciada por apenas um app Meta
 */

@Entity("app_meta")
@Unique("uq_meta_app_id", ["metaAppId"])
export class AppMeta{
    @PrimaryGeneratedColumn("uuid")
    uuid!: string;

    @Column("varchar", { length: 200 })
    name!: string

    @Column("varchar", {name: "meta_app_id", length: 255})
    metaAppId!: string

    @Column("bool", {name: "is_dev"})
    isDev!: boolean

    @Column("bool", {name: "is_active"})
    isActive!: boolean

    @Column("varchar", {name: "app_secret", length: 255})
    appSecret!: string

    @Column("varchar", {name: "meta_access_token", length: 255})
    metaAccessToken!: string

    @CreateDateColumn({
        name: "created_at",
        type: "timestamptz",
    })
    createdAt!: Date

    @UpdateDateColumn({
        name: "updated_at",
        type: "timestamptz",
    })
    updatedAt!: Date

    @ManyToOne(()=> Account, (account)=> account.appMeta, {
        nullable: false,
        onDelete: "CASCADE",
        eager: false
    })
    @JoinColumn({name: "account_id"})
    account!: Account

    @OneToMany(
        () => WhatsAppBusinessAccount,
        (whatsappAccount) => whatsappAccount.appMeta,
    )
    whatsappAccounts!: WhatsAppBusinessAccount[]
}