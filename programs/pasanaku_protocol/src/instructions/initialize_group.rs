use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{
    FREQUENCY_BIWEEKLY, FREQUENCY_MONTHLY, FREQUENCY_WEEKLY, GROUP_SEED, MAX_DESCRIPTION_LEN,
    MAX_MEMBERS, MAX_NAME_LEN, MIN_MEMBERS, ORDER_MODE_JOIN_ORDER, VAULT_AUTHORITY_SEED,
};
use crate::errors::PasanakuError;
use crate::events::GroupCreated;
use crate::state::Group;

#[derive(Accounts)]
#[instruction(group_id: u64)]
pub struct InitializeGroup<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = creator,
        space = Group::space(),
        seeds = [GROUP_SEED, group_id.to_le_bytes().as_ref()],
        bump
    )]
    pub group: Account<'info, Group>,

    /// CHECK: PDA derived from canonical seeds; only used as ATA authority.
    #[account(seeds = [VAULT_AUTHORITY_SEED, group.key().as_ref()], bump)]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        init,
        payer = creator,
        associated_token::mint = mint,
        associated_token::authority = vault_authority,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    pub associated_token_program: Program<'info, AssociatedToken>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<InitializeGroup>,
    group_id: u64,
    name: String,
    description: String,
    max_members: u8,
    contribution_amount: u64,
    frequency: u8,
) -> Result<()> {
    require!(group_id > 0, PasanakuError::InvalidGroupId);
    require!(
        max_members >= MIN_MEMBERS && max_members <= MAX_MEMBERS,
        PasanakuError::InvalidCapacity
    );
    require!(contribution_amount > 0, PasanakuError::InvalidContributionAmount);
    require!(
        !name.is_empty() && name.len() <= MAX_NAME_LEN && description.len() <= MAX_DESCRIPTION_LEN,
        PasanakuError::InvalidMetadataLength
    );
    require!(
        matches!(frequency, FREQUENCY_MONTHLY | FREQUENCY_WEEKLY | FREQUENCY_BIWEEKLY),
        PasanakuError::InvalidFrequency
    );

    let group = &mut ctx.accounts.group;
    group.id = group_id;
    group.creator = ctx.accounts.creator.key();
    group.mint = ctx.accounts.mint.key();
    group.decimals = ctx.accounts.mint.decimals;
    group.name = name;
    group.description = description;
    group.contribution_amount = contribution_amount;
    group.max_members = max_members;
    group.member_count = 0;
    group.current_round = 0;
    group.status = crate::state::GroupStatus::Created;
    group.frequency = frequency;
    group.created_at = Clock::get()?.unix_timestamp;
    group.group_bump = ctx.bumps.group;
    group.vault_bump = ctx.bumps.vault_authority;
    group.order_mode = ORDER_MODE_JOIN_ORDER;
    group.payout_order = [Pubkey::default(); MAX_MEMBERS as usize];
    group.total_prefunded = 0;

    emit!(GroupCreated {
        group: group.key(),
        group_id: group.id,
        creator: group.creator,
        mint: group.mint,
        contribution_amount: group.contribution_amount,
        max_members: group.max_members,
        timestamp: group.created_at,
    });

    Ok(())
}
