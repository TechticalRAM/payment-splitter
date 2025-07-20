use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{
    constants::{ZK_PAYMENT_SPLITTER_SEED, BASIS_POINTS_DIVISOR},
    errors::ErrorCode,
    events::PaymentDistributed,
    state::{ZkPaymentSplitter, DecryptionMode},
};

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct DistributePrivateParams {
    pub decryption_key: Option<[u8; 32]>, // For authority mode
    pub decryption_shares: Vec<[u8; 32]>, // For threshold mode
    pub use_stealth_addresses: bool,
}

#[derive(Accounts)]
#[instruction(params: DistributePrivateParams)]
pub struct DistributePrivate<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    
    #[account(
        mut,
        seeds = [ZK_PAYMENT_SPLITTER_SEED, zk_payment_splitter.authority.as_ref(), zk_payment_splitter.token_mint.as_ref()],
        bump = zk_payment_splitter.bump,
        constraint = match zk_payment_splitter.decryption_mode {
            DecryptionMode::Authority => authority.key() == zk_payment_splitter.authority,
            DecryptionMode::Threshold => zk_payment_splitter.decryption_authorities.contains(&authority.key()),
            DecryptionMode::Timelock => true,
        } @ ErrorCode::InvalidDecryptionAuthority
    )]
    pub zk_payment_splitter: Account<'info, ZkPaymentSplitter>,
    
    #[account(
        mut,
        constraint = escrow_account.key() == zk_payment_splitter.escrow_account @ ErrorCode::InvalidEscrowAccount,
    )]
    pub escrow_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler<'info>(
    ctx: Context<'_, '_, 'info, 'info, DistributePrivate<'info>>,
    params: DistributePrivateParams,
) -> Result<()> {
    let clock = Clock::get()?;
    
    // Check if distribution is allowed based on decryption mode
    match ctx.accounts.zk_payment_splitter.decryption_mode {
        DecryptionMode::Authority => {
            require!(
                ctx.accounts.authority.key() == ctx.accounts.zk_payment_splitter.authority,
                ErrorCode::InvalidDecryptionAuthority
            );
            require!(
                params.decryption_key.is_some(),
                ErrorCode::InvalidDecryptionAuthority
            );
        }
        DecryptionMode::Threshold => {
            require!(
                params.decryption_shares.len() >= ctx.accounts.zk_payment_splitter.decryption_threshold as usize,
                ErrorCode::InsufficientDecryptionShares
            );
        }
        DecryptionMode::Timelock => {
            let timelock_expired = clock.unix_timestamp >= 
                ctx.accounts.zk_payment_splitter.total_received.try_into().unwrap_or(i64::MAX)
                    .saturating_add(crate::constants::TIMELOCK_DURATION);
            require!(
                timelock_expired,
                ErrorCode::TimelockNotExpired
            );
        }
    }
    
    // Get escrow balance
    let escrow_balance = ctx.accounts.escrow_account.amount;
    require!(escrow_balance > 0, ErrorCode::NoFundsToDistribute);
    
    // Process remaining accounts as receiver token accounts
    let receiver_accounts = &ctx.remaining_accounts;
    require!(
        receiver_accounts.len() == ctx.accounts.zk_payment_splitter.receivers.len(),
        ErrorCode::IncorrectReceiverAccounts
    );
    
    // Calculate and distribute payments
    let mut total_distributed = 0u64;
    
    // Store values we need from zk_splitter before the loop
    let authority = ctx.accounts.zk_payment_splitter.authority;
    let token_mint = ctx.accounts.zk_payment_splitter.token_mint;
    let bump = ctx.accounts.zk_payment_splitter.bump;
    let receivers_count = ctx.accounts.zk_payment_splitter.receivers.len();
    
    for (i, receiver) in ctx.accounts.zk_payment_splitter.receivers.iter().enumerate() {
        let receiver_account = &receiver_accounts[i];
        
        // Verify receiver account
        let receiver_token_account = Account::<TokenAccount>::try_from(receiver_account)?;
        require!(
            receiver_token_account.mint == token_mint,
            ErrorCode::InvalidTokenMint
        );
        
        // Calculate share amount
        let share_amount = (escrow_balance as u128)
            .checked_mul(receiver.encrypted_share.c1[0] as u128) // Simplified: use first byte as share
            .ok_or(ErrorCode::Overflow)?
            .checked_div(BASIS_POINTS_DIVISOR)
            .ok_or(ErrorCode::Overflow)? as u64;
        
        // Transfer to receiver (stealth addresses simplified for now)
        let _transfer_destination = receiver_token_account.owner;
        
        // Create transfer instruction with PDA signer
        let splitter_seeds = &[
            ZK_PAYMENT_SPLITTER_SEED,
            authority.as_ref(),
            token_mint.as_ref(),
            &[bump],
        ];
        
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.escrow_account.to_account_info(),
                    to: receiver_account.to_account_info(),
                    authority: ctx.accounts.zk_payment_splitter.to_account_info(),
                },
                &[splitter_seeds],
            ),
            share_amount,
        )?;
        
        total_distributed = total_distributed
            .checked_add(share_amount)
            .ok_or(ErrorCode::Overflow)?;
    }
    
    // Update state
    let zk_splitter = &mut ctx.accounts.zk_payment_splitter;
    zk_splitter.total_distributed = zk_splitter
        .total_distributed
        .checked_add(total_distributed)
        .ok_or(ErrorCode::Overflow)?;
    
    // Update encrypted total (simplified - in production would use proper decryption)
    // For now, we'll update the plaintext total
    
    msg!("Distributed {} tokens to {} receivers", total_distributed, receivers_count);
    emit!(PaymentDistributed {
        amount: total_distributed,
        receivers_count: receivers_count as u8,
        total_distributed: zk_splitter.total_distributed,
    });
    
    Ok(())
}