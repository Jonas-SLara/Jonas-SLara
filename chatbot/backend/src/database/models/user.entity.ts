import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Account } from "./account.entity";

export enum UserRole {
  ATTENDANT = "ATTENDANT",
  ADMIN = "ADMIN",
}

/**
 * @author Jonas
 * @description Identidade de acesso ao sistema. Armazena nome, e-mail, hash da senha e papel de autorização,
 * além da conta à qual o usuário pertence. Um User pode ser administrador ou atendente; quando precisa participar
 * da fila e assumir conversas humanas, também possui um perfil Attendant.
 * @apiNote A senha é armazenada somente como hash e não é selecionada por padrão nas consultas.
 */
@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email!: string;

  @Column({ name: "password_hash", type: "varchar", length: 255, select: false })
  passwordHash!: string;

  @Column({ type: "enum", enum: UserRole, default: UserRole.ATTENDANT })
  role!: UserRole;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

    @ManyToOne(() => Account, (account) => account.users, {
      nullable: false,
      onDelete: "RESTRICT",
    })
    @JoinColumn({ name: "account_id" })
    account!: Account;
}
