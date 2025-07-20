use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, InitSpace)]
pub struct ElGamalPubkey {
    pub point: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct ElGamalCiphertext {
    pub c1: [u8; 32],
    pub c2: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct EncryptedAmount {
    pub ciphertext: ElGamalCiphertext,
    pub proof: RangeProof,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct RangeProof {
    pub commitment_a: [u8; 32],
    pub commitment_b: [u8; 32],
    pub challenge: [u8; 32],
    pub response_r: [u8; 32],
    pub response_v: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct PaymentProof {
    pub commitment: [u8; 32],
    pub challenge: [u8; 32],
    pub response: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct AggregationProof {
    pub sum_commitment: [u8; 32],
    #[max_len(MAX_ENCRYPTED_PAYMENTS)]
    pub individual_proofs: Vec<[u8; 32]>,
    pub challenge: [u8; 32],
    pub response: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, InitSpace)]
pub struct StealthAddress {
    pub pubkey: Pubkey,
    pub view_tag: [u8; 8],
    pub encrypted_amount: ElGamalCiphertext,
}

pub const MAX_ENCRYPTED_PAYMENTS: usize = 100;
pub const MAX_PROOF_SIZE: usize = 256;