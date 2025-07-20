use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount};

use crate::{
    constants::{PAYMENT_SPLITTER_SEED, ESCROW_SEED, BASIS_POINTS_DIVISOR},
    errors::ErrorCode,
    state::{PaymentSplitter, Receiver},
};

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    
    #[account(
        init,
        payer = authority,
        space = 8 + PaymentSplitter::INIT_SPACE,
        seeds = [PAYMENT_SPLITTER_SEED, authority.key().as_ref(), token_mint.key().as_ref()],
        bump
    )]
    pub payment_splitter: Account<'info, PaymentSplitter>,
    
    pub token_mint: Account<'info, token::Mint>,
    
    #[account(
        init,
        payer = authority,
        token::mint = token_mint,
        token::authority = payment_splitter,
        seeds = [ESCROW_SEED, payment_splitter.key().as_ref()],
        bump
    )]
    pub escrow_account: Account<'info, TokenAccount>,
    
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn handler(
    ctx: Context<Initialize>,
    receivers: Vec<Receiver>,
) -> Result<()> {
    require!(!receivers.is_empty(), ErrorCode::NoReceivers);
    require!(receivers.len() <= crate::constants::MAX_RECEIVERS, ErrorCode::TooManyReceivers);
    
    let total_share: u16 = receivers.iter().map(|r| r.share).sum();
    require!(total_share == BASIS_POINTS_DIVISOR as u16, ErrorCode::InvalidShares);

    let payment_splitter = &mut ctx.accounts.payment_splitter;
    payment_splitter.authority = ctx.accounts.authority.key();
    payment_splitter.token_mint = ctx.accounts.token_mint.key();
    payment_splitter.escrow_account = ctx.accounts.escrow_account.key();
    payment_splitter.total_received = 0;
    payment_splitter.total_distributed = 0;
    payment_splitter.receivers = receivers;
    payment_splitter.bump = ctx.bumps.payment_splitter;
    payment_splitter.escrow_bump = ctx.bumps.escrow_account;

    msg!("Payment splitter initialized with {} receivers", payment_splitter.receivers.len());
    Ok(())
}