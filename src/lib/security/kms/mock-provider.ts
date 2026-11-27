// ============================================================
// STAYHUB LOCAL MOCK KMS PROVIDER (Phase 2A - R46-14, R46-15)
// Hermetic, zero-cloud KMS envelope encryption for test & dev
// ============================================================

import crypto from "crypto";
import type { KmsProviderContract, DataKeyGenerationResult } from "./types";

export const LOCAL_MOCK_KMS_KEY_ID = "local-mock-kms-v1";

export class LocalMockKmsProvider implements KmsProviderContract {
  private masterKey: Buffer;

  constructor(customSecret?: string) {
    // Fail-closed guard: Disallow mock provider in production
    if (process.env.NODE_ENV === "production") {
      throw new Error("SECURITY_ERROR: LocalMockKmsProvider is strictly forbidden in production environments.");
    }
    const rawSecret = customSecret || process.env.LOCAL_MOCK_KMS_SECRET || "stayhub-pms-mock-kms-master-key-32b!";
    this.masterKey = crypto.createHash("sha256").update(rawSecret).digest();
  }

  async generateDataKey(propertyId: string): Promise<DataKeyGenerationResult> {
    if (!propertyId) {
      throw new Error("INVALID_PROPERTY_ID: Property ID required for KMS key context");
    }

    const plaintextDek = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv("aes-256-gcm", this.masterKey, iv);
    // R46-14: Symmetric AAD context for DEK wrapping
    const dekAad = Buffer.from(`kms:dek:${LOCAL_MOCK_KMS_KEY_ID}`, "utf8");
    cipher.setAAD(dekAad);

    const encryptedBody = Buffer.concat([cipher.update(plaintextDek), cipher.final()]);
    const tag = cipher.getAuthTag();

    // Pack: IV (12 bytes) + Tag (16 bytes) + Ciphertext (32 bytes) = 60 bytes
    const encryptedDek = Buffer.concat([iv, tag, encryptedBody]);

    return {
      plaintextDek,
      encryptedDek,
      kmsKeyId: LOCAL_MOCK_KMS_KEY_ID,
    };
  }

  async decryptDataKey(encryptedDek: Buffer, kmsKeyId: string): Promise<Buffer> {
    // R46-15: Validate KMS key ID
    if (kmsKeyId !== LOCAL_MOCK_KMS_KEY_ID) {
      throw new Error(`INVALID_KMS_KEY_ID: Expected ${LOCAL_MOCK_KMS_KEY_ID}, received ${kmsKeyId}`);
    }

    if (!encryptedDek || encryptedDek.length < 28) {
      throw new Error("INVALID_ENCRYPTED_DEK: Buffer too short or missing");
    }

    const iv = encryptedDek.subarray(0, 12);
    const tag = encryptedDek.subarray(12, 28);
    const ciphertext = encryptedDek.subarray(28);

    const decipher = crypto.createDecipheriv("aes-256-gcm", this.masterKey, iv);
    // R46-14: Identical symmetric AAD context for DEK unwrapping
    const dekAad = Buffer.from(`kms:dek:${LOCAL_MOCK_KMS_KEY_ID}`, "utf8");
    decipher.setAAD(dekAad);
    decipher.setAuthTag(tag);

    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
}
