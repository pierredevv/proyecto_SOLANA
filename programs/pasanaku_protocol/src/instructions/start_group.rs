use anchor_lang::prelude::*;
use anchor_lang::solana_program::system_program::ID as SYSTEM_PROGRAM_ID;
use anchor_lang::{AccountDeserialize, AccountSerialize};

use crate::constants::{MEMBER_SEED, PRE_CONTRIBUTION_SEED};
use crate::errors::PasanakuError;
use crate::events::GroupStarted;
use crate::state::{Group, GroupStatus, Member, PreContribution, Round};
use crate::utils::create_round_account;

#[derive(Accounts)]
pub struct StartGroup<'info> {
    /// Pays for the round PDA created by this instruction.
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(mut)]
    pub group: Account<'info, Group>,

    /// CHECK: created on-chain by this instruction from canonical PDA seeds.
    #[account(mut)]
    pub round: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

fn read_account<T: AccountDeserialize>(info: &AccountInfo, program_id: &Pubkey) -> Result<T> {
    require!(*info.owner == *program_id, PasanakuError::InvalidAccount);
    let data = info.try_borrow_data()?;
    T::try_deserialize(&mut &data[..])
}

fn write_account<T: AccountSerialize>(
    info: &AccountInfo,
    program_id: &Pubkey,
    value: &T,
) -> Result<()> {
    require!(*info.owner == *program_id, PasanakuError::InvalidAccount);
    let mut data = info.try_borrow_mut_data()?;
    value.try_serialize(&mut &mut data[..])
}

/// Starts a full group. Remaining accounts must contain, in payout order, exactly
/// `member_count` pairs of (Member PDA, PreContribution PDA). A pre-contribution account that
/// was never created is represented by a system-owned empty account and is skipped.
pub fn handler(ctx: Context<StartGroup>) -> Result<()> {
    let creator_key = ctx.accounts.creator.key();
    {
        let group = &ctx.accounts.group;
        require!(group.creator == creator_key, PasanakuError::UnauthorizedCreator);
        require!(group.status == GroupStatus::Ready, PasanakuError::InvalidGroupState);
        require!(group.member_count == group.max_members, PasanakuError::GroupFull);
        require!(group.current_round == 0, PasanakuError::InvalidRound);
    }

    let (group_key, member_count, contribution_amount, max_members, beneficiary) = {
        let group = &ctx.accounts.group;
        (
            group.key(),
            group.member_count,
            group.contribution_amount,
            group.max_members,
            group.beneficiary_for_round(1).ok_or(PasanakuError::InvalidPayoutOrder)?,
        )
    };

    create_round_account(
        group_key,
        1,
        beneficiary,
        &ctx.accounts.creator.to_account_info(),
        &ctx.accounts.round.to_account_info(),
        &ctx.accounts.system_program.to_account_info(),
        ctx.program_id,
    )?;

    let expected_accounts = member_count as usize * 2;
    require!(
        ctx.remaining_accounts.len() == expected_accounts,
        PasanakuError::InvalidAccount
    );

    let mut round_state = read_account::<Round>(&ctx.accounts.round, ctx.program_id)?;

    for (index, pair) in ctx.remaining_accounts.chunks_exact(2).enumerate() {
        let member_info = &pair[0];
        let prefund_info = &pair[1];
        require!(member_info.is_writable, PasanakuError::InvalidAccount);

        let mut member = read_account::<Member>(member_info, ctx.program_id)?;
        require!(member.group == group_key, PasanakuError::InvalidAccount);
        require!(member.position == index as u8 + 1, PasanakuError::InvalidPayoutOrder);
        require!(
            member.wallet == ctx.accounts.group.payout_order[index],
            PasanakuError::InvalidPayoutOrder
        );
        let expected_member = Pubkey::find_program_address(
            &[MEMBER_SEED, group_key.as_ref(), member.wallet.as_ref()],
            ctx.program_id,
        )
        .0;
        require!(*member_info.key == expected_member, PasanakuError::InvalidAccount);

        let expected_prefund = Pubkey::find_program_address(
            &[PRE_CONTRIBUTION_SEED, group_key.as_ref(), member.wallet.as_ref()],
            ctx.program_id,
        )
        .0;
        require!(*prefund_info.key == expected_prefund, PasanakuError::InvalidAccount);

        // A missing pre-contribution is represented by an unfunded system-owned account.
        let is_prefund_account_initialized = prefund_info.owner != &SYSTEM_PROGRAM_ID
            || !prefund_info.try_borrow_data()?.is_empty();
        if !is_prefund_account_initialized {
            continue;
        }
        require!(prefund_info.is_writable, PasanakuError::InvalidAccount);

        let mut prefund = read_account::<PreContribution>(prefund_info, ctx.program_id)?;
        require!(prefund.group == group_key, PasanakuError::InvalidAccount);
        require!(prefund.member == member.wallet, PasanakuError::InvalidAccount);
        require!(prefund.amount == contribution_amount, PasanakuError::InvalidAmount);
        require!(!prefund.consumed && !prefund.refunded, PasanakuError::NothingToRefund);
        require!(member.last_contributed_round == 0, PasanakuError::DuplicateContribution);

        prefund.consumed = true;
        write_account(prefund_info, ctx.program_id, &prefund)?;

        member.last_contributed_round = 1;
        member.total_contributed = member
            .total_contributed
            .checked_add(prefund.amount)
            .ok_or(PasanakuError::ArithmeticOverflow)?;
        write_account(member_info, ctx.program_id, &member)?;

        round_state.contributions_count = round_state
            .contributions_count
            .checked_add(1)
            .ok_or(PasanakuError::ArithmeticOverflow)?;
    }

    require!(
        round_state.contributions_count <= member_count,
        PasanakuError::InvalidAccount
    );
    require!(
        beneficiary == ctx.accounts.group.payout_order[0],
        PasanakuError::InvalidBeneficiary
    );
    require!(
        ctx.accounts.group.payout_order[max_members as usize - 1] != Pubkey::default(),
        PasanakuError::InvalidPayoutOrder
    );

    write_account(&ctx.accounts.round, ctx.program_id, &round_state)?;

    let group = &mut ctx.accounts.group;
    group.current_round = 1;
    group.status = if round_state.contributions_count == group.member_count {
        GroupStatus::PayoutReady
    } else {
        GroupStatus::Active
    };

    emit!(GroupStarted {
        group: group_key,
        round: 1,
        beneficiary,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
