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
 * @description Registra um ciclo de atendimento humano associado a um chat e a uma conta. Um chat pode ter vários
 * ciclos ao longo do tempo; cada ciclo guarda o status, as observações e os horários de abertura, início e conclusão.
 * @apiNote O atendente fica vazio enquanto o atendimento aguarda atribuição. Para transferir um caso, pode-se concluir
 * o ciclo atual e criar outro para o próximo atendente, mantendo o histórico da troca.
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
