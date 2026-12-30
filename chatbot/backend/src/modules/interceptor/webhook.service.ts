import { createHmac, timingSafeEqual } from "node:crypto";
import { Repository } from "typeorm";
import { AppMeta } from "../../database/models/appMeta.entity";
import {MetaWebhookAppSecrets, WebhookInstance,} from "./webhook.interface";
import { MetaWebhookPayload } from "./webhook.schema";

/** Meta webhook implementação com TypeORM AppMeta repository. */
export class MetaWebhookService implements WebhookInstance<Repository<AppMeta>> {
  constructor(readonly repository: Repository<AppMeta>) {}

  async findActiveAppByUuid(appUUID: string): Promise<MetaWebhookAppSecrets | null> {
    return this.repository.findOne({
      where: { uuid: appUUID, isActive: true },
      select: {
        uuid: true,
        appSecret: true,
        metaVerifyToken: true,
      },
    });
  }

  isValidVerificationRequest(
    mode: string | undefined, 
    receivedToken: string | undefined, 
    challenge: string | undefined, 
    expectedToken: string
  ): boolean {
    if (mode !== "subscribe" || !challenge || !receivedToken) {
      return false;
    }

    const receivedBuffer = Buffer.from(receivedToken);
    const expectedBuffer = Buffer.from(expectedToken);

    return receivedBuffer.length === expectedBuffer.length 
      && timingSafeEqual(receivedBuffer, expectedBuffer);
  }

  isValidMetaSignature(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined, 
    appSecret: string
  ): boolean {

    if (!rawBody || !signatureHeader || !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader)) {
      return false;
    }

    const receivedSignature = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
    const expectedSignature = createHmac("sha256", appSecret).update(rawBody).digest();

    return receivedSignature.length === expectedSignature.length 
      && timingSafeEqual(receivedSignature, expectedSignature);
  }
}
