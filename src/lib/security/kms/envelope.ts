// ============================================================
// STAYHUB ENVELOPE ENCRYPTION ENGINE (Phase 2A - R42-07, R42-16)
// AES-256-GCM with Authenticated Additional Data (AAD) & Key Memwipe
// ============================================================

import crypto from "crypto";
import type { KmsProviderContract, EncryptedPayloadEnvelope } from "./types";

export function formatWebhookAAD(propertyId: string, gateway: string, gatewayEventId: string): string {
  return `${propertyId}:${gateway}:${gatewayEventId}`;
}

/**
 * Encrypts raw webhook body using envelope encryption:
 * 1. Generates ephemeral DEK via KMS
 * 2. Encrypts plaintext with AES-256-GCM + 96-bit nonce
 * 3. Binds AAD (propertyId:gateway:gatewayEventId)
 * 4. Securely wipes plaintext DEK from memory buffer
 */
export async function encryptWebhookPayload(
  payloadString: string,
  propertyId: string,
  gateway: string,
  gatewayEventId: string,
  kmsProvider: KmsProviderContract
): Promise<EncryptedPayloadEnvelope> {
  const aad = formatWebhookAAD(propertyId, gateway, gatewayEventId);
  const { plaintextDek, encryptedDek, kmsKeyId } = await kmsProvider.generateDataKey(propertyId);

  try {
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", plaintextDek, nonce);
    cipher.setAAD(Buffer.from(aad, "utf8"));

    const ciphertext = Buffer.concat([
      cipher.update(Buffer.from(payloadString, "utf8")),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return {
      ciphertext,
      nonce,
      tag,
      kmsKeyId,
      encryptedDek,
      aad,
    };
  } finally {
    // Memwipe plaintext DEK
    plaintextDek.fill(0);
  }
}

/**
 * Decrypts envelope encrypted payload:
 * 1. Decrypts DEK using KMS
 * 2. Verifies AAD and Auth Tag with AES-256-GCM
 * 3. Securely wipes plaintext DEK from memory buffer
 */
export async function decryptWebhookPayload(
  envelope: {
    ciphertext: Buffer;
    nonce: Buffer;
    tag: Buffer;
    kmsKeyId: string;
    encryptedDek: Buffer;
  },
  propertyId: string,
  gateway: string,
  gatewayEventId: string,
  kmsProvider: KmsProviderContract
): Promise<string> {
  const aad = formatWebhookAAD(propertyId, gateway, gatewayEventId);
  const plaintextDek = await kmsProvider.decryptDataKey(envelope.encryptedDek, envelope.kmsKeyId);

  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", plaintextDek, envelope.nonce);
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(envelope.tag);

    const decrypted = Buffer.concat([
      decipher.update(envelope.ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } finally {
    plaintextDek.fill(0);
  }
}
