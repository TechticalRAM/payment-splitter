use anchor_lang::prelude::*;

declare_id!("Bf2K2Cr36LWLJiaGBBwXhDk16ay1GvaX9QvJLakz42sZ");

#[program]
pub mod payment_splitter {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
