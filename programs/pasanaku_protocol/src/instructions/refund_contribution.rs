use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{PRE_CONTRIBUTION_SEED, VAULT_AUTHORITY_SEED};
use crate::errors::PasanakuError;
use crate::events::ContributionRefunded;
use crate::state::{Group, GroupStatus, PreContribution};
use crate::utils::transfer_from_vault;

#[derive(Accounts)]
pub struct RefundContribution<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, Group>,

    #[account(
        mut,
        seeds = [PRE_CONTRIBUTION_SEED, group.key().as_ref(), contributor.key().as_ref()],
        bump = pre_contribution.bump,
        constraint = pre_contribution.group == group.key() @ PasanakuError::InvalidAccount,
        constraint = pre_contribution.member == contributor.key() @ PasanakuError::UnauthorizedRefund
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

    /// CHECK: canonical vault authority PDA; signs the refund CPI.
    #[account(seeds = [VAULT_AUTHORITY_SEED, group.key().as_ref()], bump = group.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    pub token_program: Interface<'info, TokenInterface>,
}

/// Permissionless for the original contributor only, and only after cancellation.
pub fn handler(ctx: Context<RefundContribution>) -> Result<()> {
    require!(ctx.accounts.group.status == GroupStatus::Cancelled, PasanakuError::InvalidGroupState);

    let pre = &ctx.accounts.pre_contribution;
    require!(!pre.consumed && !pre.refunded, PasanakuError::NothingToRefund);
    let amount = pre.amount;
    require!(amount > 0, PasanakuError::InvalidAmount);
    require!(ctx.accounts.vault.amount >= amount, PasanakuError::InsufficientVaultBalance);

    let group_key = ctx.accounts.group.key();
    let decimals = ctx.accounts.group.decimals;

    transfer_from_vault(
        amount,
        decimals,
        &ctx.accounts.group,
        &ctx.accounts.mint,
        &ctx.accounts.vault,
        &ctx.accounts.contributor_token_account,
        &ctx.accounts.vault_authority.to_account_info(),
        &ctx.accounts.token_program,
    )?;

    let pre = &mut ctx.accounts.pre_contribution;
    pre.refunded = true;

    let group = &mut ctx.accounts.group;
    group.total_prefunded = group
        .total_prefunded
        .checked_sub(amount)
        .ok_or(PasanakuError::ArithmeticOverflow)?;

    emit!(ContributionRefunded {
        group: group_key,
        member: ctx.accounts.contributor.key(),
        amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
