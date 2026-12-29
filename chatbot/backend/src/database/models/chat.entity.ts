import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { Message } from "./message.entity";
import { Contact } from "./contact.entity";
import { SupportSession } from "./supportSession.entity";
import { WhatsAppPhone } from "./whatsappPhone.entity";

@Entity("chat")
@Unique("uq_chat_phone_contact", ["phone", "contact"])
export class Chat {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => WhatsAppPhone, { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "phone_id" })
  phone!: WhatsAppPhone;

  @ManyToOne(() => Contact, (contact) => contact.chats, { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "contact_id" })
  contact!: Contact;

  @Column({ type: "varchar", length: 30, default: "aberta" })
  status!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  criadaEm!: Date;

  @UpdateDateColumn({ name: "update_at", type: "timestamptz" })
  atualizadaEm!: Date;

  @OneToMany(() => Message, (message) => message.chat)
  messages!: Message[];

  @OneToMany(() => SupportSession, (session) => session.chat)
  supportSessions!: SupportSession[];
}
