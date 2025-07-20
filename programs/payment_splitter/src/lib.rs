use anchor_lang::prelude::*;

declare_id!("Bf2K2Cr36LWLJiaGBBwXhDk16ay1GvaX9QvJLakz42sZ");

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;
pub mod zk;

use instructions::*;
use state::Receiver;

#[program]
pub mod payment_splitter {
    use super::*;

    pub fn initialize(
        ctx: Context<Initialize>,
        receivers: Vec<Receiver>,
    ) -> Result<()> {
        instructions::initialize::handler(ctx, receivers)
    }

    pub fn receive_payment(
        ctx: Context<ReceivePayment>, 
        amount: u64
    ) -> Result<()> {
        instructions::receive_payment::handler(ctx, amount)
    }

    pub fn send_payment<'info>(
        ctx: Context<'_, '_, 'info, 'info, SendPayment<'info>>
    ) -> Result<()> {
        instructions::send_payment::handler(ctx)
    }
    
    pub fn initialize_zk(
        ctx: Context<InitializeZk>,
        params: InitializeZkParams,
    ) -> Result<()> {
        instructions::initialize_zk::handler(ctx, params)
    }
    
    pub fn receive_private_payment(
        ctx: Context<ReceivePrivatePayment>,
        params: ReceivePrivatePaymentParams,
    ) -> Result<()> {
        instructions::receive_private_payment::handler(ctx, params)
    }
    
    pub fn distribute_private<'info>(
        ctx: Context<'_, '_, 'info, 'info, DistributePrivate<'info>>,
        params: DistributePrivateParams,
    ) -> Result<()> {
        instructions::distribute_private::handler(ctx, params)
    }
}