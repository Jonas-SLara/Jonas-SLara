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
import { SupportSession } from "./supportSession.entity";
import { WhatsAppPhone } from "./whatsappPhone.entity";
import { Contact } from "./contact.entity";

/**
 * @author Jonas
 * 
 * @description Representa o historico persistente de conversa entre um cliente do WhatsApp identificado pelo wa_id 
 * informado pela Meta, com nome e telefone disponíveis para exibição e busca. o chat é criado automaticamente quando
 * uma conversa é iniciada pelo bot com um numero, e pode ser editavel mas não pode ser deletada, novas mensagens
 * que chegam procuram se o chat existe na conta para adicionar as mensagens mais recentes
 * 
 * @apiNote Chat não representa a janela de atendimento de 24 horas da Meta. Essa janela começa ou é renovada
 * quando chega uma mensagem do cliente e deve ser calculada a partir do horário da última mensagem recebida.
 */
@Entity("chat")
@Unique("uq_chat_phone_contact", ["phone", "whatsappContactId"])
export class Chat {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => WhatsAppPhone, { nullable: false, onDelete: "RESTRICT", eager: false })
  @JoinColumn({ name: "phone_id" })
  phone!: WhatsAppPhone;

  //identificador do contato informado pela Meta, como o wa_id quando presente
  @Column({ name: "whatsapp_contact_id", type: "varchar", length: 100, unique: true })
  whatsappContactId!: string;

  @Column({ type: "varchar", length: 255, name: "client_name", nullable: true })
  clientName!: string | null;

  @Column({ type: "varchar", length: 30, name: "client_phone" })
  clientPhone!: string;

  @Column({ type: "varchar", length: 30, default: "aberta" })
  status!: string;

  //ajuda a calcular a janela de atendimento a partir da última mensagem recebida do cliente.
  @Column({name: "last_customer_message_at", type: "timestamptz", nullable: true,})
  lastCustomerMessageAt!: Date | null

  //permite ordenar a lista de chats pela atividade mais recente.
  @Column({name: "last_message_at", type: "timestamptz", nullable: true,})
  lastMessageAt!: Date | null

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  criadaEm!: Date;

  @UpdateDateColumn({ name: "update_at", type: "timestamptz" })
  atualizadaEm!: Date;

  @OneToMany(() => Message, (message) => message.chat)
  messages!: Message[];

  @OneToMany(() => SupportSession, (session) => session.chat)
  supportSessions!: SupportSession[];

  @ManyToOne(()=> Contact, {nullable: true, eager: false})
  @JoinColumn({name: "contact_id"})
  contact!: Contact
}
