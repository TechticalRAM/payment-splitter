use anchor_lang::prelude::*;
use crate::constants::MAX_RECEIVERS;
use crate::zk::types::{ElGamalPubkey, ElGamalCiphertext, EncryptedAmount, StealthAddress};

#[account]
#[derive(InitSpace)]
pub struct ZkPaymentSplitter {
    pub authority: Pubkey,
    pub token_mint: Pubkey,
    pub escrow_account: Pubkey,
    
    pub elgamal_pubkey: ElGamalPubkey,
    
    pub total_received_encrypted: ElGamalCiphertext,
    pub total_distributed_encrypted: ElGamalCiphertext,
    
    pub total_received: u64,
    pub total_distributed: u64,
    
    #[max_len(MAX_RECEIVERS)]
    pub receivers: Vec<ZkReceiver>,
    
    pub privacy_mode: PrivacyMode,
    pub decryption_mode: DecryptionMode,
    pub decryption_threshold: u8,
    
    #[max_len(MAX_RECEIVERS)]
    pub decryption_authorities: Vec<Pubkey>,
    
    pub bump: u8,
    pub escrow_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct ZkReceiver {
    pub commitment: [u8; 32],
    pub encrypted_share: ElGamalCiphertext,
    pub stealth_address: Option<StealthAddress>,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum PrivacyMode {
    AmountsOnly,
    AmountsAndReceivers,
    FullPrivacy,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum DecryptionMode {
    Authority,
    Threshold,
    Timelock,
}

#[account]
#[derive(InitSpace)]
pub struct EncryptedContribution {
    pub contributor: Pubkey,
    pub encrypted_amount: EncryptedAmount,
    pub contribution_time: i64,
    pub payment_proof_hash: [u8; 32],
}

#[account]
#[derive(InitSpace)]
pub struct DecryptionShare {
    pub authority: Pubkey,
    pub splitter: Pubkey,
    pub share_data: [u8; 32],
    pub timestamp: i64,
}

impl ZkPaymentSplitter {
    pub fn is_privacy_enabled(&self) -> bool {
        self.privacy_mode != PrivacyMode::AmountsOnly
    }
    
    pub fn can_decrypt(&self, current_time: i64, shares_count: u8) -> bool {
        match self.decryption_mode {
            DecryptionMode::Authority => true,
            DecryptionMode::Threshold => shares_count >= self.decryption_threshold,
            DecryptionMode::Timelock => {
                current_time >= (self.total_received as i64) + 86400
            }
        }
    }
}