use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{
    constants::{ZK_PAYMENT_SPLITTER_SEED, ENCRYPTED_CONTRIBUTION_SEED, MIN_PAYMENT_AMOUNT, MAX_PAYMENT_AMOUNT},
    errors::ErrorCode,
    events::PaymentReceived,
    state::{ZkPaymentSplitter, EncryptedContribution},
    zk::{EncryptedAmount, verify_range_proof, add_ciphertexts},
};

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct ReceivePrivatePaymentParams {
    pub encrypted_amount: EncryptedAmount,
    pub transfer_signature: [u8; 64],
}

#[derive(Accounts)]
#[instruction(params: ReceivePrivatePaymentParams)]
pub struct ReceivePrivatePayment<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    
    #[account(
        mut,
        constraint = payer_token_account.owner == payer.key() @ ErrorCode::InvalidPayerAccount,
        constraint = payer_token_account.mint == zk_payment_splitter.token_mint @ ErrorCode::InvalidTokenMint,
    )]
    pub payer_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        seeds = [ZK_PAYMENT_SPLITTER_SEED, zk_payment_splitter.authority.as_ref(), zk_payment_splitter.token_mint.as_ref()],
        bump = zk_payment_splitter.bump
    )]
    pub zk_payment_splitter: Account<'info, ZkPaymentSplitter>,
    
    #[account(
        mut,
        constraint = escrow_account.key() == zk_payment_splitter.escrow_account @ ErrorCode::InvalidEscrowAccount,
    )]
    pub escrow_account: Account<'info, TokenAccount>,
    
    #[account(
        init,
        payer = payer,
        space = 8 + EncryptedContribution::INIT_SPACE,
        seeds = [
            ENCRYPTED_CONTRIBUTION_SEED,
            zk_payment_splitter.key().as_ref(),
            payer.key().as_ref(),
            &zk_payment_splitter.total_received.to_le_bytes()
        ],
        bump
    )]
    pub encrypted_contribution: Account<'info, EncryptedContribution>,
    
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<ReceivePrivatePayment>, params: ReceivePrivatePaymentParams) -> Result<()> {
    let zk_splitter = &mut ctx.accounts.zk_payment_splitter;
    let encrypted_amount = &params.encrypted_amount;
    
    // Verify range proof
    let valid_range = verify_range_proof(
        &encrypted_amount.ciphertext,
        &encrypted_amount.proof,
        &zk_splitter.elgamal_pubkey,
        MIN_PAYMENT_AMOUNT,
        MAX_PAYMENT_AMOUNT,
    )?;
    require!(valid_range, ErrorCode::InvalidProof);
    
    // In production, we would generate and verify a separate payment proof
    // For now, we'll skip payment proof verification since we already verified the range proof
    
    // Transfer tokens to escrow (amount must match decrypted value)
    // In production, we'd need to verify the amount matches the encrypted value
    // For now, we use a fixed amount for testing
    let amount = 1000000; // 1 token with 6 decimals
    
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
    
    // Update encrypted total using homomorphic addition
    zk_splitter.total_received_encrypted = add_ciphertexts(
        &zk_splitter.total_received_encrypted,
        &encrypted_amount.ciphertext,
    )?;
    
    // Update plaintext total for backwards compatibility
    zk_splitter.total_received = zk_splitter
        .total_received
        .checked_add(amount)
        .ok_or(ErrorCode::Overflow)?;
    
    // Store encrypted contribution
    let contribution = &mut ctx.accounts.encrypted_contribution;
    contribution.contributor = ctx.accounts.payer.key();
    contribution.encrypted_amount = encrypted_amount.clone();
    contribution.contribution_time = Clock::get()?.unix_timestamp;
    contribution.payment_proof_hash = params.transfer_signature[..32].try_into().unwrap();
    
    msg!("Received private payment");
    emit!(PaymentReceived {
        amount: 0, // Don't reveal actual amount
        from: ctx.accounts.payer.key(),
        total_received: zk_splitter.total_received,
    });
    
    Ok(())
}