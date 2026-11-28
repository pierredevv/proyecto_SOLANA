use anchor_lang::prelude::*;

use crate::errors::PasanakuError;
use crate::events::GroupCancelled;
use crate::state::{Group, GroupStatus};

#[derive(Accounts)]
pub struct CancelGroup<'info> {
    pub creator: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, Group>,
}

/// Only allowed before `start_group`. Cancelling never moves funds: each pre-contributor
/// must call `refund_contribution` individually.
pub fn handler(ctx: Context<CancelGroup>) -> Result<()> {
    let group = &mut ctx.accounts.group;
    require!(group.creator == ctx.accounts.creator.key(), PasanakuError::UnauthorizedCreator);
    require!(
        matches!(
            group.status,
            GroupStatus::Created | GroupStatus::Filling | GroupStatus::Ready
        ),
        PasanakuError::CancellationNotAllowed
    );

    group.status = GroupStatus::Cancelled;
    emit!(GroupCancelled {
        group: group.key(),
        creator: group.creator,
        timestamp: Clock::get()?.unix_timestamp,
    });
    Ok(())
}
