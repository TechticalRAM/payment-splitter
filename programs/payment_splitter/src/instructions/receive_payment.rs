use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{
    constants::PAYMENT_SPLITTER_SEED,
    errors::ErrorCode,
    events::PaymentReceived,
    state::PaymentSplitter,
};

#[derive(Accounts)]
pub struct ReceivePayment<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    
    #[account(
        mut,
        constraint = payer_token_account.owner == payer.key() @ ErrorCode::InvalidPayerAccount,
        constraint = payer_token_account.mint == payment_splitter.token_mint @ ErrorCode::InvalidTokenMint,
    )]
    pub payer_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        seeds = [PAYMENT_SPLITTER_SEED, payment_splitter.authority.as_ref(), payment_splitter.token_mint.as_ref()],
        bump = payment_splitter.bump
    )]
    pub payment_splitter: Account<'info, PaymentSplitter>,
    
    #[account(
        mut,
        constraint = escrow_account.key() == payment_splitter.escrow_account @ ErrorCode::InvalidEscrowAccount,
    )]
    pub escrow_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<ReceivePayment>, amount: u64) -> Result<()> {
    require!(amount > 0, ErrorCode::InvalidAmount);

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.payer_token_account.to_account_info(),
                to: ctx.accounts.escrow_account.to_account_info(),
                authority: ctx.accounts.payer.to_account_info(),
            },
        ),
        amount,
    )?;

    let payment_splitter = &mut ctx.accounts.payment_splitter;
    payment_splitter.total_received = payment_splitter
        .total_received
        .checked_add(amount)
        .ok_or(ErrorCode::Overflow)?;

    msg!("Received payment of {} tokens", amount);
    emit!(PaymentReceived {
        amount,
        from: ctx.accounts.payer.key(),
        total_received: payment_splitter.total_received,
    });

    Ok(())
}