import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Account } from "./account.entity";

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface BusinessHoursInterval {
  opensAt: string;
  closesAt: string;
}

export interface BusinessDaySchedule {
  isOpen: boolean;
  intervals: BusinessHoursInterval[];
}

export type BusinessHours = Record<Weekday, BusinessDaySchedule>;

export enum OutsideBusinessHoursBehavior {
  AUTO_REPLY = "auto_reply",
  QUEUE_FOR_HUMAN = "queue_for_human",
  NO_REPLY = "no_reply",
}

/**
 * @author Jonas
 * @description Guarda as configurações operacionais do bot para uma Account: ativação, fuso horário,
 * horários semanais de funcionamento, comportamento fora do expediente e parâmetros editáveis do agente.
 * O prompt/persona fica em uma entidade separada para poder ser gerenciado e versionado independentemente.
 * @apiNote Os horários usam o formato local HH:mm e são interpretados no timezone configurado nesta entidade.
 */
@Entity("bot_configuration")
export class BotConfiguration {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => Account, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "account_id" })
  account!: Account;

  @Column({ name: "is_enabled", type: "boolean", default: true })
  isEnabled!: boolean;

  @Column({ type: "varchar", length: 64, default: "America/Sao_Paulo" })
  timezone!: string;

  @Column({ name: "business_hours", type: "jsonb" })
  businessHours!: BusinessHours;

  @Column({
    name: "outside_business_hours_behavior",
    type: "enum",
    enum: OutsideBusinessHoursBehavior,
    default: OutsideBusinessHoursBehavior.AUTO_REPLY,
  })
  outsideBusinessHoursBehavior!: OutsideBusinessHoursBehavior;

  @Column({ name: "outside_business_hours_message", type: "text", nullable: true })
  outsideBusinessHoursMessage!: string | null;

  @Column({ name: "agent_settings", type: "jsonb", default: {} })
  agentSettings!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
