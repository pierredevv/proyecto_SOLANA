use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{MEMBER_SEED, ROUND_SEED, VAULT_AUTHORITY_SEED};
use crate::errors::PasanakuError;
use crate::events::ContributionDeposited;
use crate::state::{Group, GroupStatus, Member, Round};
use crate::utils::transfer_into_vault;

#[derive(Accounts)]
#[instruction(round_number: u8)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub participant: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, Group>,

    #[account(
        mut,
        seeds = [MEMBER_SEED, group.key().as_ref(), participant.key().as_ref()],
        bump = member.bump,
        constraint = member.group == group.key() @ PasanakuError::InvalidAccount
    )]
    pub member: Account<'info, Member>,

    #[account(
        mut,
        seeds = [ROUND_SEED, group.key().as_ref(), &[round_number]],
        bump = round.bump,
        constraint = round.group == group.key() @ PasanakuError::InvalidAccount
    )]
    pub round: Account<'info, Round>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = participant,
        associated_token::token_program = token_program
    )]
    pub participant_token_account: InterfaceAccount<'info, TokenAccount>,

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
}

pub fn handler(ctx: Context<Deposit>, round_number: u8) -> Result<()> {
    {
        let group = &ctx.accounts.group;
        require!(group.status == GroupStatus::Active, PasanakuError::InvalidGroupState);
        require!(round_number == group.current_round, PasanakuError::InvalidRound);
    }
    require!(
        ctx.accounts.round.round_number == round_number,
        PasanakuError::InvalidRound
    );
    require!(!ctx.accounts.round.distributed, PasanakuError::AlreadyDistributed);
    require!(
        !ctx.accounts.member.has_contributed_in(round_number),
        PasanakuError::DuplicateContribution
    );
    require!(
        ctx.accounts.member.position <= ctx.accounts.group.max_members,
        PasanakuError::InvalidAccount
    );

    let amount = ctx.accounts.group.contribution_amount;
    let decimals = ctx.accounts.group.decimals;

    transfer_into_vault(
        amount,
        decimals,
        &ctx.accounts.mint,
        &ctx.accounts.participant_token_account,
        &ctx.accounts.vault,
        &ctx.accounts.participant.to_account_info(),
        &ctx.accounts.token_program,
    )?;

    let member = &mut ctx.accounts.member;
    member.last_contributed_round = round_number;
    member.total_contributed = member
        .total_contributed
        .checked_add(amount)
        .ok_or(PasanakuError::ArithmeticOverflow)?;

    let round = &mut ctx.accounts.round;
    round.contributions_count = round
        .contributions_count
        .checked_add(1)
        .ok_or(PasanakuError::ArithmeticOverflow)?;
    let contributions_count = round.contributions_count;

    let group = &mut ctx.accounts.group;
    require!(
        contributions_count <= group.member_count,
        PasanakuError::InvalidAccount
    );
    if contributions_count == group.member_count {
        group.status = GroupStatus::PayoutReady;
    }

    emit!(ContributionDeposited {
        group: group.key(),
        member: ctx.accounts.participant.key(),
        round: round_number,
        amount,
        contributions_count,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
