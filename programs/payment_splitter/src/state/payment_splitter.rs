use anchor_lang::prelude::*;
use crate::constants::MAX_RECEIVERS;

#[account]
#[derive(InitSpace)]
pub struct PaymentSplitter {
    pub authority: Pubkey,
    pub token_mint: Pubkey,
    pub escrow_account: Pubkey,
    pub total_received: u64,
    pub total_distributed: u64,
    #[max_len(MAX_RECEIVERS)]
    pub receivers: Vec<Receiver>,
    pub bump: u8,
    pub escrow_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct Receiver {
    pub address: Pubkey,
    pub share: u16, // Basis points (10000 = 100%)
}