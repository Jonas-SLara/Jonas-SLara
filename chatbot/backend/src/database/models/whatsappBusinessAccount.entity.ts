import {Column,CreateDateColumn,Entity,JoinColumn,ManyToOne,OneToMany,PrimaryGeneratedColumn,UpdateDateColumn,} from "typeorm"
import { AppMeta } from "./appMeta.entity"
import { WhatsAppPhone } from "./whatsappPhone.entity"

/**
 * @author Jonas
 * @description Representa uma conta de mensagens do WhatsApp integrada ao sistema por um app Meta.
 * Neste modelo inicial, cada conta de mensagens pertence a apenas um app cadastrado no sistema.
 */

@Entity("whatsapp_business_account")
export class WhatsAppBusinessAccount {
  @PrimaryGeneratedColumn()
  id!: number

  @Column("varchar", {name: "waba_id", length: 100, unique: true,})
  wabaId!: string

  @Column("varchar", {name: "name", length: 200,})
  name!: string

  @Column("boolean", {name: "is_active", default: true,})
  isActive!: boolean

  @ManyToOne(() => AppMeta, (app) => app.whatsappAccounts, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "app_meta_id" })
  appMeta!: AppMeta

  @OneToMany(() => WhatsAppPhone, (phone) => phone.whatsappBusinessAccount)
  phones!: WhatsAppPhone[]

  @CreateDateColumn({name: "created_at", type: "timestamptz",})
  createdAt!: Date

  @UpdateDateColumn({name: "updated_at", type: "timestamptz",})
  updatedAt!: Date
}
