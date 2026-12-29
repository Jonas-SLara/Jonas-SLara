import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Chat } from "./chat.entity";

/**
 * @author Jonas
 * Um contato representa o cliente no sistema. A conversa liga esse cliente a um número comercial.
 */
@Entity("contact")
export class Contact {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  //identificador do contato informado pela Meta, como o wa_id quando presente
  @Column({ name: "whatsapp_contact_id", type: "varchar", length: 100, unique: true })
  whatsappContactId!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  name!: string | null;

  @Column({ type: "varchar", length: 30 })
  phone!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @OneToMany(() => Chat, (chat) => chat.contact, {
    eager: false
  })
  chats!: Chat[];

}
