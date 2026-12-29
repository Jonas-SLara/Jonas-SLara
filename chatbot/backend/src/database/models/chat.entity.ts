import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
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

/**
 * @author Jonas
 * @description Representa o histórico persistente de conversa entre um contato e um número comercial do WhatsApp.
 * Uma linha identifica o par contato/número; as mensagens e os atendimentos ficam associados a esse histórico.
 * @apiNote Chat não representa a janela de atendimento de 24 horas da Meta. Essa janela começa ou é renovada
 * quando chega uma mensagem do cliente e deve ser calculada a partir do horário da última mensagem recebida.
 */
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
  @Index("idx_contact_id")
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
