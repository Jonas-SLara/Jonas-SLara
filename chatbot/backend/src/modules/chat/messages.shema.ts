import z from "zod";

export const sendMessageSchema = z.object({
  number: z.string()
    .regex(
      /^\d{10,15}$/,
      "Informe o número com DDI e DDD, somente dígitos.",
    ),

  text: z.string()
    .trim()
    .min(1, "A mensagem não pode estar vazia.")
    .max(4000, "A mensagem deve ter no máximo 4000 caracteres."),
})

export interface SendTextInput {
  number: string
  text: string
}