use anchor_lang::prelude::*;

#[event]
pub struct PaymentReceived {
    pub amount: u64,
    pub from: Pubkey,
    pub total_received: u64,
}

#[event]
pub struct PaymentDistributed {
    pub amount: u64,
    pub receivers_count: u8,
    pub total_distributed: u64,
}