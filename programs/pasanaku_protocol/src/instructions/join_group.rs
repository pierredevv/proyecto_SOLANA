use anchor_lang::prelude::*;

use crate::constants::MEMBER_SEED;
use crate::errors::PasanakuError;
use crate::events::MemberJoined;
use crate::state::{Group, GroupStatus, Member};

#[derive(Accounts)]
pub struct JoinGroup<'info> {
    #[account(mut)]
    pub group: Account<'info, Group>,

    #[account(mut)]
    pub participant: Signer<'info>,

    #[account(
        init,
        payer = participant,
        space = Member::space(),
        seeds = [MEMBER_SEED, group.key().as_ref(), participant.key().as_ref()],
        bump
    )]
    pub member: Account<'info, Member>,

    pub system_program: Program<'info, System>,
}

/// `accepted_conditions` exists so the wallet explicitly acknowledges the rules on-chain.
pub fn handler(ctx: Context<JoinGroup>, accepted_conditions: bool) -> Result<()> {
    require!(accepted_conditions, PasanakuError::MissingAcceptance);

    let group = &mut ctx.accounts.group;
    require!(
        matches!(group.status, GroupStatus::Created | GroupStatus::Filling),
        PasanakuError::InvalidGroupState
    );
    require!(group.member_count < group.max_members, PasanakuError::GroupFull);
    require!(group.is_join_order(), PasanakuError::InvalidPayoutOrder);

    let position = group
        .member_count
        .checked_add(1)
        .ok_or(PasanakuError::ArithmeticOverflow)?;
    let index = group.member_count as usize;
    require!(index < group.payout_order.len(), PasanakuError::InvalidPayoutOrder);
    require!(
        group.payout_order[index] == Pubkey::default(),
        PasanakuError::InvalidPayoutOrder
    );

    let member = &mut ctx.accounts.member;
    member.group = group.key();
    member.wallet = ctx.accounts.participant.key();
    member.position = position;
    member.total_contributed = 0;
    member.total_received = 0;
    member.last_contributed_round = 0;
    member.bump = ctx.bumps.member;

    group.payout_order[index] = member.wallet;
    group.member_count = position;
    group.status = if group.member_count == group.max_members {
        GroupStatus::Ready
    } else {
        GroupStatus::Filling
    };

    emit!(MemberJoined {
        group: group.key(),
        member: member.wallet,
        position: member.position,
        member_count: group.member_count,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
