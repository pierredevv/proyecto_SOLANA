use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{MEMBER_SEED, ROUND_SEED, VAULT_AUTHORITY_SEED};
use crate::errors::PasanakuError;
use crate::events::{GroupCompleted, PayoutReleased};
use crate::state::{Group, GroupStatus, Member, Round};
use crate::utils::{create_round_account, transfer_from_vault};

#[derive(Accounts)]
#[instruction(round_number: u8)]
pub struct ReleasePayout<'info> {
    /// Any wallet may invoke a valid payout. The caller only pays transaction/account fees.
    #[account(mut)]
    pub caller: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, Group>,

    /// CHECK: wallet address validated against the immutable payout order in the handler.
    pub beneficiary: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [MEMBER_SEED, group.key().as_ref(), beneficiary.key().as_ref()],
        bump = beneficiary_member.bump,
        constraint = beneficiary_member.group == group.key() @ PasanakuError::InvalidAccount
    )]
    pub beneficiary_member: Account<'info, Member>,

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
        associated_token::authority = beneficiary,
        associated_token::token_program = token_program
    )]
    pub beneficiary_token_account: InterfaceAccount<'info, TokenAccount>,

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

    /// CHECK: canonical vault authority PDA; signs the payout CPI.
    #[account(seeds = [VAULT_AUTHORITY_SEED, group.key().as_ref()], bump = group.vault_bump)]
    pub vault_authority: UncheckedAccount<'info>,

    /// CHECK: created on-chain only when another round remains.
    #[account(mut)]
    pub next_round: UncheckedAccount<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<ReleasePayout>, round_number: u8) -> Result<()> {
    let (group_key, current_round, member_count, amount, decimals, expected_beneficiary, is_final) = {
        let group = &ctx.accounts.group;
        require!(group.status == GroupStatus::PayoutReady, PasanakuError::InvalidGroupState);
        require!(round_number == group.current_round, PasanakuError::InvalidRound);
        require!(group.current_round > 0, PasanakuError::InvalidRound);
        let beneficiary = group
            .beneficiary_for_round(group.current_round)
            .ok_or(PasanakuError::InvalidBeneficiary)?;
        (
            group.key(),
            group.current_round,
            group.member_count,
            group.round_pool()?,
            group.decimals,
            beneficiary,
            group.current_round == group.max_members,
        )
    };

    require!(
        ctx.accounts.beneficiary.key() == expected_beneficiary,
        PasanakuError::InvalidBeneficiary
    );
    require!(
        ctx.accounts.round.round_number == current_round,
        PasanakuError::InvalidRound
    );
    require!(ctx.accounts.round.beneficiary == expected_beneficiary, PasanakuError::InvalidBeneficiary);
    require!(!ctx.accounts.round.distributed, PasanakuError::AlreadyDistributed);
    require!(
        ctx.accounts.round.contributions_count == member_count,
        PasanakuError::IncompleteRound
    );
    require!(
        ctx.accounts.vault.amount >= amount,
        PasanakuError::InsufficientVaultBalance
    );
    require!(
        ctx.accounts.beneficiary_member.wallet == expected_beneficiary,
        PasanakuError::InvalidBeneficiary
    );

    transfer_from_vault(
        amount,
        decimals,
        &ctx.accounts.group,
        &ctx.accounts.mint,
        &ctx.accounts.vault,
        &ctx.accounts.beneficiary_token_account,
        &ctx.accounts.vault_authority.to_account_info(),
        &ctx.accounts.token_program,
    )?;

    let round = &mut ctx.accounts.round;
    round.distributed = true;

    let beneficiary_member = &mut ctx.accounts.beneficiary_member;
    beneficiary_member.total_received = beneficiary_member
        .total_received
        .checked_add(amount)
        .ok_or(PasanakuError::ArithmeticOverflow)?;

    let timestamp = Clock::get()?.unix_timestamp;
    emit!(PayoutReleased {
        group: group_key,
        round: current_round,
        beneficiary: expected_beneficiary,
        amount,
        timestamp,
    });

    let group = &mut ctx.accounts.group;
    if is_final {
        group.status = GroupStatus::Completed;
        let total_distributed = amount
            .checked_mul(member_count as u64)
            .ok_or(PasanakuError::ArithmeticOverflow)?;
        emit!(GroupCompleted {
            group: group_key,
            member_count,
            total_distributed,
            timestamp,
        });
    } else {
        let next_round_number = current_round
            .checked_add(1)
            .ok_or(PasanakuError::ArithmeticOverflow)?;
        let next_beneficiary = group
            .beneficiary_for_round(next_round_number)
            .ok_or(PasanakuError::InvalidPayoutOrder)?;
        create_round_account(
            group_key,
            next_round_number,
            next_beneficiary,
            &ctx.accounts.caller.to_account_info(),
            &ctx.accounts.next_round.to_account_info(),
            &ctx.accounts.system_program.to_account_info(),
            ctx.program_id,
        )?;
        group.current_round = next_round_number;
        group.status = GroupStatus::Active;
    }

    Ok(())
}
