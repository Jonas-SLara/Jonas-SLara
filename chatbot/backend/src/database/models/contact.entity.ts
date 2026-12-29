import { Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("contact")
export class Contact{
    
  @PrimaryGeneratedColumn()
  id!: number;

}