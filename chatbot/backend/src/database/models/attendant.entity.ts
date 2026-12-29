import { CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Account } from "./account.entity";
import { Message } from "./message.entity";
import { SupportSession } from "./supportSession.entity";
import { User } from "./user.entity";

/**
 * @author Jonas
 * @description Representa o perfil operacional de uma pessoa que pode assumir atendimentos humanos.
 * O perfil complementa User: User guarda identidade, credenciais e papel de acesso; Attendant é usado para
 * atribuir SupportSession e registrar quem enviou uma Message. Nem todo User precisa ser um Attendant.
 */
@Entity("attendant")
export class Attendant {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @OneToMany(() => SupportSession, (session) => session.attendant)
  supportSessions!: SupportSession[];

  @OneToMany(() => Message, (message) => message.senderAttendant, {
    eager: false
  })
  sentMessages!: Message[];
}
