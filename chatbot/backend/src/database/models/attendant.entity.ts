import { CreateDateColumn, Entity, JoinColumn, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { SupportSession } from "./supportSession.entity";
import { User } from "./user.entity";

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
}
