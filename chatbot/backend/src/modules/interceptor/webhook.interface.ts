import type { MetaWebhookPayload } from "./webhook.schema";

export interface MetaWebhookAppSecrets {
  uuid: string;
  appSecret: string;
  metaVerifyToken: string;
}

// contrato entre os services que validam os webhooks, oque eles devem fazer
export interface WebhookInstance<TRepository> {
  readonly repository: TRepository;

  findActiveAppByUuid(appUUID: string): Promise<MetaWebhookAppSecrets | null>;

  isValidVerificationRequest(
    mode: string | undefined,
    receivedToken: string | undefined,
    challenge: string | undefined,
    expectedToken: string,
  ): boolean;

  isValidMetaSignature(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined,
    appSecret: string,
  ): boolean;
}
