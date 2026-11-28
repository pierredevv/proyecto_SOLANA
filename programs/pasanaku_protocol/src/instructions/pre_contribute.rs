use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{MEMBER_SEED, PRE_CONTRIBUTION_SEED, VAULT_AUTHORITY_SEED};

use crate::errors::PasanakuError;
use crate::events::PreContributionDeposited;
use crate::state::{Group, GroupStatus, Member, PreContribution};
use crate::utils::transfer_into_vault;

#[derive(Accounts)]
pub struct PreContribute<'info> {
    #[account(mut)]
    pub group: Account<'info, Group>,

    #[account(mut)]
    pub contributor: Signer<'info>,

    #[account(
        seeds = [MEMBER_SEED, group.key().as_ref(), contributor.key().as_ref()],
        bump = member.bump,
        constraint = member.group == group.key() @ PasanakuError::InvalidAccount
    )]
    pub member: Account<'info, Member>,

    #[account(
        init,
        payer = contributor,
        space = PreContribution::space(),
        seeds = [PRE_CONTRIBUTION_SEED, group.key().as_ref(), contributor.key().as_ref()],
        bump
    )]
    pub pre_contribution: Account<'info, PreContribution>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = contributor,
        associated_token::token_program = token_program
    )]
    pub contributor_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    #[account(
        address = group.mint @ PasanakuError::InvalidMint,
        constraint = mint.decimals == group.decimals @ PasanakuError::InvalidMint
    )]
    pub mint: InterfaceAccount<'info, Mint>,

    /// CHECK: canonical vault authority PDA.
    #[account(seeds = [VAULT_AUTHORITY_SEED, group.key().as_ref()], bump = group.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

/// Voluntary pre-start contribution. It is credited to round 1 by `start_group` or refunded
/// individually after cancellation. It never becomes a payout before the cycle starts.
pub fn handler(ctx: Context<PreContribute>) -> Result<()> {
    let group = &mut ctx.accounts.group;
    require!(
        matches!(group.status, GroupStatus::Filling | GroupStatus::Ready),
        PasanakuError::InvalidGroupState
    );

    let amount = group.contribution_amount;
    let decimals = group.decimals;

    transfer_into_vault(
        amount,
        decimals,
        &ctx.accounts.mint,
        &ctx.accounts.contributor_token_account,
        &ctx.accounts.vault,
        &ctx.accounts.contributor.to_account_info(),
        &ctx.accounts.token_program,
    )?;

    let pre = &mut ctx.accounts.pre_contribution;
    pre.group = group.key();
    pre.member = ctx.accounts.contributor.key();
    pre.amount = amount;
    pre.consumed = false;
    pre.refunded = false;
    pre.bump = ctx.bumps.pre_contribution;

    group.total_prefunded = group
        .total_prefunded
        .checked_add(amount)
        .ok_or(PasanakuError::ArithmeticOverflow)?;

    emit!(PreContributionDeposited {
        group: group.key(),
        member: pre.member,
        amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
