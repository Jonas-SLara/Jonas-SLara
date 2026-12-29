import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  OneToMany,
} from "typeorm";
import { WhatsAppBusinessAccount } from "./whatsappBusinessAccount.entity";
import { Chat } from "./chat.entity";


/**
 * @author Jonas
 * O número exibido serve para pessoas reconhecerem o canal. O phone_number_id identifica o recurso usado na AP
 */
@Entity("whatsapp_phone")
export class WhatsAppPhone {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "phone_number_id", type: "varchar", length: 100, unique: true })
  phoneNumberId!: string;

  @Column({ name: "display_phone_number", type: "varchar", length: 30 })
  displayPhoneNumber!: string;

  @Column({ name: "verified_name", type: "varchar", length: 200, nullable: true })
  verifiedName!: string | null;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;

  @ManyToOne(() => WhatsAppBusinessAccount, (account) => account.phones, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "whatsapp_business_account_id" })
  whatsappBusinessAccount!: WhatsAppBusinessAccount;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @OneToMany(() => Chat, (chat) => chat.phone, {
    eager: false
  })
  chats!: Chat[];

}
