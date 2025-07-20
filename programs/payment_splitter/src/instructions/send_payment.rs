use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{
    constants::{PAYMENT_SPLITTER_SEED, BASIS_POINTS_DIVISOR},
    errors::ErrorCode,
    events::PaymentDistributed,
    state::PaymentSplitter,
};

#[derive(Accounts)]
pub struct SendPayment<'info> {
    #[account(
        constraint = authority.key() == payment_splitter.authority @ ErrorCode::Unauthorized
    )]
    pub authority: Signer<'info>,
    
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

pub fn handler<'info>(ctx: Context<'_, '_, 'info, 'info, SendPayment<'info>>) -> Result<()> {
    let escrow_balance = ctx.accounts.escrow_account.amount;
    
    require!(escrow_balance > 0, ErrorCode::NoFundsToDistribute);

    let payment_splitter = &ctx.accounts.payment_splitter;
    require!(
        ctx.remaining_accounts.len() == payment_splitter.receivers.len(),
        ErrorCode::IncorrectReceiverAccounts
    );

    let seeds = &[
        PAYMENT_SPLITTER_SEED,
        payment_splitter.authority.as_ref(),
        payment_splitter.token_mint.as_ref(),
        &[payment_splitter.bump],
    ];
    let signer_seeds = &[&seeds[..]];

    let mut total_sent = 0u64;

    for (i, receiver) in payment_splitter.receivers.iter().enumerate() {
        let receiver_account = &ctx.remaining_accounts[i];
        
        let receiver_token_account = Account::<TokenAccount>::try_from(receiver_account)?;
        require!(
            receiver_token_account.owner == receiver.address,
            ErrorCode::InvalidReceiverAccount
        );

        let share_amount = (escrow_balance as u128)
            .checked_mul(receiver.share as u128)
            .ok_or(ErrorCode::Overflow)?
            .checked_div(BASIS_POINTS_DIVISOR)
            .ok_or(ErrorCode::Overflow)? as u64;

        if share_amount > 0 {
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.escrow_account.to_account_info(),
                        to: receiver_account.to_account_info(),
                        authority: payment_splitter.to_account_info(),
                    },
                    signer_seeds,
                ),
                share_amount,
            )?;

            total_sent = total_sent.checked_add(share_amount).ok_or(ErrorCode::Overflow)?;
        }
    }

    let payment_splitter = &mut ctx.accounts.payment_splitter;
    payment_splitter.total_distributed = payment_splitter
        .total_distributed
        .checked_add(total_sent)
        .ok_or(ErrorCode::Overflow)?;

    msg!("Distributed {} tokens to {} receivers", total_sent, payment_splitter.receivers.len());
    emit!(PaymentDistributed {
        amount: total_sent,
        receivers_count: payment_splitter.receivers.len() as u8,
        total_distributed: payment_splitter.total_distributed,
    });

    Ok(())
}