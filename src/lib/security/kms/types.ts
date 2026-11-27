// ============================================================
// STAYHUB KMS SECURITY CONTRACT (Phase 2A - R42-16)
// ============================================================

export interface DataKeyGenerationResult {
  plaintextDek: Buffer;
  encryptedDek: Buffer;
  kmsKeyId: string;
}

export interface KmsProviderContract {
  /**
   * Generates a 256-bit AES Data Encryption Key (DEK) wrapped by Cloud KMS
   */
  generateDataKey(propertyId: string): Promise<DataKeyGenerationResult>;

  /**
   * Decrypts an encrypted DEK using the specified KMS Key ID
   */
  decryptDataKey(encryptedDek: Buffer, kmsKeyId: string): Promise<Buffer>;
}

export interface EncryptedPayloadEnvelope {
  ciphertext: Buffer;
  nonce: Buffer;
  tag: Buffer;
  kmsKeyId: string;
  encryptedDek: Buffer;
  aad: string;
}
