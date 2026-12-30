import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Chat } from "./chat.entity";

/**
 * @author Jonas
 * @description Contato criado por um atendente para ser buscavel e filtrar as os chats
 */

@Entity("contact")
export class Contact{
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255, name: "client_name", nullable: true })
    clientName!: string | null;
      
    @Column({ type: "varchar", length: 18, name: "client_phone" })
    clientPhone!: string;

    @Column({ type: "varchar", length: 30, name: "client_email" })
    clientEmail!: string;

    @Column({ type: "varchar", length: 11, name: "client_cpf" })
    clientCPF!: string;

    @OneToMany(()=>Chat, (chat) => chat.contact, {eager: false})
    chats!: Chat[]
}