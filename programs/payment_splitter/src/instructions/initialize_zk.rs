use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::{
    constants::{ZK_PAYMENT_SPLITTER_SEED, ESCROW_SEED, BASIS_POINTS_DIVISOR, MAX_RECEIVERS},
    errors::ErrorCode,
    state::{ZkPaymentSplitter, ZkReceiver, PrivacyMode, DecryptionMode},
    zk::{SimplifiedKeypair, encrypt_amount},
};

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct InitializeZkParams {
    pub receivers: Vec<ZkReceiverInput>,
    pub privacy_mode: PrivacyMode,
    pub decryption_mode: DecryptionMode,
    pub decryption_threshold: u8,
    pub decryption_authorities: Vec<Pubkey>,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct ZkReceiverInput {
    pub commitment: [u8; 32],
    pub share: u16,
}

#[derive(Accounts)]
#[instruction(params: InitializeZkParams)]
pub struct InitializeZk<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    
    #[account(
        init,
        payer = authority,
        space = 8 + ZkPaymentSplitter::INIT_SPACE,
        seeds = [ZK_PAYMENT_SPLITTER_SEED, authority.key().as_ref(), token_mint.key().as_ref()],
        bump
    )]
    pub zk_payment_splitter: Account<'info, ZkPaymentSplitter>,
    
    pub token_mint: Account<'info, Mint>,
    
    #[account(
        init,
        payer = authority,
        token::mint = token_mint,
        token::authority = zk_payment_splitter,
        seeds = [ESCROW_SEED, zk_payment_splitter.key().as_ref()],
        bump
    )]
    pub escrow_account: Account<'info, TokenAccount>,
    
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<InitializeZk>, params: InitializeZkParams) -> Result<()> {
    let zk_splitter = &mut ctx.accounts.zk_payment_splitter;
    
    // Validate receivers
    require!(!params.receivers.is_empty(), ErrorCode::NoReceivers);
    require!(
        params.receivers.len() <= MAX_RECEIVERS,
        ErrorCode::TooManyReceivers
    );
    
    // Validate shares sum to 100%
    let total_shares: u16 = params.receivers
        .iter()
        .map(|r| r.share)
        .sum();
    require!(
        total_shares == BASIS_POINTS_DIVISOR as u16,
        ErrorCode::InvalidShares
    );
    
    // Validate decryption authorities
    if params.decryption_mode == DecryptionMode::Threshold {
        require!(
            params.decryption_threshold > 0 && 
            params.decryption_threshold <= params.decryption_authorities.len() as u8,
            ErrorCode::InvalidDecryptionAuthority
        );
    }
    
    // Generate simplified keypair
    let keypair = SimplifiedKeypair::generate();
    
    // Initialize the ZK payment splitter
    zk_splitter.authority = ctx.accounts.authority.key();
    zk_splitter.token_mint = ctx.accounts.token_mint.key();
    zk_splitter.escrow_account = ctx.accounts.escrow_account.key();
    zk_splitter.elgamal_pubkey = keypair.public_key;
    
    // Initialize encrypted totals to zero
    let zero_ciphertext = encrypt_amount(0, &keypair.public_key)?.0;
    zk_splitter.total_received_encrypted = zero_ciphertext.clone();
    zk_splitter.total_distributed_encrypted = zero_ciphertext;
    
    zk_splitter.total_received = 0;
    zk_splitter.total_distributed = 0;
    
    // Set privacy and decryption modes
    zk_splitter.privacy_mode = params.privacy_mode;
    zk_splitter.decryption_mode = params.decryption_mode;
    zk_splitter.decryption_threshold = params.decryption_threshold;
    zk_splitter.decryption_authorities = params.decryption_authorities;
    
    // Convert receiver inputs to ZkReceivers
    zk_splitter.receivers = params.receivers
        .into_iter()
        .map(|input| {
            let encrypted_share = encrypt_amount(input.share as u64, &keypair.public_key)
                .map(|(ciphertext, _)| ciphertext)
                .unwrap();
            
            ZkReceiver {
                commitment: input.commitment,
                encrypted_share,
                stealth_address: None,
            }
        })
        .collect();
    
    zk_splitter.bump = ctx.bumps.zk_payment_splitter;
    zk_splitter.escrow_bump = ctx.bumps.escrow_account;
    
    msg!("ZK Payment Splitter initialized with {} receivers", zk_splitter.receivers.len());
    msg!("Privacy mode: {:?}", zk_splitter.privacy_mode);
    msg!("Decryption mode: {:?}", zk_splitter.decryption_mode);
    
    Ok(())
}