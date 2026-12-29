import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { Message } from "./message.entity";

@Entity("chat")
@Unique("uq_conversa_numero_contato", ["phoneNumberId", "contatoId"])
export class Chat {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // Identificador do número da empresa na Meta.
  @Column({ name: "phone_number_id", type: "varchar", length: 100 })
  phoneNumberId!: string;

  // Identificador do contato no WhatsApp.
  @Column({ name: "contato_id", type: "varchar", length: 100 })
  contatoId!: string;

  @Column({ name: "nome_contato", type: "varchar", length: 255, nullable: true })
  nomeContato!: string | null;

  @Column({ type: "varchar", length: 30, default: "aberta" })
  status!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  criadaEm!: Date;

  @UpdateDateColumn({ name: "update_at", type: "timestamptz" })
  atualizadaEm!: Date;

  @OneToMany(() => Message, (message) => message.chat)
  messages!: Message[];
}