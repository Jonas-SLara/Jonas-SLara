import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Attendant } from "./attendant.entity";
import { Account } from "./account.entity";
import { Chat } from "./chat.entity";

export enum SupportSessionStatus {
  QUEUED = "queued",
  ACTIVE = "active",
  COMPLETED = "completed",
}

/**
 * @author Jonas
 * @description Essa tabela registra cada atendimento humano. Uma conversa pode ter vários atendimentos ao longo do tempo:
 * @apiNote Os campos de horário têm funções diferentes:
  - solicitado_em: quando foi solicitado atendimento humano.
  - iniciado_em: quando alguém assumiu.
  - finalizado_em: quando o atendimento foi encerrado.
  - atendente_id: pode ficar vazio enquanto a solicitação aguarda alguém.
  Para transferências entre atendentes, uma alternativa simples é finalizar o atendimento atual e criar outro. colocando a observação
 */
@Entity("support_session")
export class SupportSession {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Chat, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "chat_id" })
  chat!: Chat;

  @ManyToOne(() => Account, (account) => account.supportSessions, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "account_id" })
  account!: Account;

  @ManyToOne(() => Attendant, (attendant) => attendant.supportSessions, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "attendant_id" })
  attendant!: Attendant | null;

  @Column({ type: "enum", enum: SupportSessionStatus, default: SupportSessionStatus.QUEUED })
  status!: SupportSessionStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
