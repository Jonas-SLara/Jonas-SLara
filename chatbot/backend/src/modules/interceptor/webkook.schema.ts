import z from "zod";

/**
 * Por padrão, o z.object() remove propriedades que não foram declaradas no esquema durante o .parse(). 
 * Com o z.looseObject(), os campos extras passam intactos
 */

export const webhookSchema = z.object({
  event: z.string(),
  instance: z.string().optional(),
  data: z.unknown().optional(),
}).loose()


export const messageDataSchema = z.object({
  key: z.object({
    id: z.string().optional(),
    remoteJid: z.string().optional(),
    fromMe: z.boolean().optional(),
  }).loose(),

  pushName: z.string().optional(),

  message: z.object({
    conversation: z.string().optional(),

    extendedTextMessage: z.object({
      text: z.string().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose()

