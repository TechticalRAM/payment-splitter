use anchor_lang::prelude::*;

declare_id!("Bf2K2Cr36LWLJiaGBBwXhDk16ay1GvaX9QvJLakz42sZ");

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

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
}