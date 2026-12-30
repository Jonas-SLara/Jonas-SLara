import z from "zod";

export const webhookParamsSchema = z.object({
  appUUID: z.uuid(),
});

//https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages

export const webhookVerificationQuerySchema = z.object({
  "hub.mode": z.string().optional(),
  "hub.verify_token": z.string().optional(),
  "hub.challenge": z.string().optional(),
});

/**
 * Mantém propriedades novas da Meta sem rejeitar eventos que tragam outros campos.
 * O endpoint só precisa da estrutura externa para registrar um resumo nesta etapa.
 */
export const metaWebhookPayloadSchema = z.looseObject({
  object: z.string(),
  entry: z.array(
    z.looseObject({
      id: z.string().optional(),
      changes: z.array(z.unknown()).optional(),
    }),
  ),
});

export type WebhookParams = z.infer<typeof webhookParamsSchema>;
export type WebhookVerificationQuery = z.infer<typeof webhookVerificationQuerySchema>;
export type MetaWebhookPayload = z.infer<typeof metaWebhookPayloadSchema>;
