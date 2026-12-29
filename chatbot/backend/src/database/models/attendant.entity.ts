import { CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Account } from "./account.entity";
import { Message } from "./message.entity";
import { SupportSession } from "./supportSession.entity";
import { User } from "./user.entity";

@Entity("attendant")
export class Attendant {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @ManyToOne(() => Account, (account) => account.attendants, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "account_id" })
  account!: Account;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @OneToMany(() => SupportSession, (session) => session.attendant)
  supportSessions!: SupportSession[];

  @OneToMany(() => Message, (message) => message.senderAttendant, {
    eager: false
  })
  sentMessages!: Message[];
}
