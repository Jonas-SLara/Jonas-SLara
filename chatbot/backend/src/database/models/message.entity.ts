import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Chat } from "./chat.entity";
import { Attendant } from "./attendant.entity";

export enum StatusMessage {
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed'
}

export enum Direction {
  CLIENT = 'client',
  SERVER = 'server'
}

@Entity("mensagens")
export class Message {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({
    name: "meta_message_id", 
    type: "varchar", 
    length: 255, 
    unique: true, 
    nullable: true
  })
  metaMessageId!: string | null;

  @Index()
  @Column({ 
    name: "chat_id", 
    type: "uuid" 
  })
  chatId!: string;

  @ManyToOne(
    () => Chat, 
    (chat) => chat.messages, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "chat_id" })
  chat!: Chat;

  // Null for messages sent by the customer or by the automatic assistant.
  @ManyToOne(() => Attendant, (attendant) => attendant.sentMessages, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "sender_attendant_id" })
  senderAttendant!: Attendant | null;

  @Column({ 
    type: "enum", 
    enum: Direction,
  })
  direcao!: string;

  @Column({ 
    type: "varchar", 
    length: 30 
  })
  tipo!: string;
 
  @Column({ 
    type: "text", 
    nullable: true 
  })
  text!: string;

  @Column({ 
    type: "enum", 
    enum: StatusMessage,
    default: StatusMessage.SENT
  })
  status!: StatusMessage;

  // Data informada pela Meta para a mensagem, quando disponível.
  @Column({ 
    name: "sent", 
    type: "timestamptz", 
    nullable: true 
  })
  sent!: Date;

  @CreateDateColumn({ 
    name: "created_at", 
    type: "timestamptz" 
  })
  created_at!: Date;
}
