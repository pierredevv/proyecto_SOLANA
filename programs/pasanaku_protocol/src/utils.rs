use anchor_lang::prelude::*;
use anchor_lang::solana_program::system_program::ID as SYSTEM_PROGRAM_ID;
use anchor_lang::AccountSerialize;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::constants::{ROUND_SEED, VAULT_AUTHORITY_SEED};
use crate::errors::PasanakuError;
use crate::state::{Group, Round};

/// Transfer exact raw token units from a member ATA into the group vault.
pub fn transfer_into_vault<'info>(
    amount: u64,
    decimals: u8,
    mint: &InterfaceAccount<'info, Mint>,
    from: &InterfaceAccount<'info, TokenAccount>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    authority: &AccountInfo<'info>,
    token_program: &Interface<'info, TokenInterface>,
) -> Result<()> {
    let cpi_accounts = TransferChecked {
        mint: mint.to_account_info(),
        from: from.to_account_info(),
        to: vault.to_account_info(),
        authority: authority.to_account_info(),
    };
    let cpi_context = CpiContext::new(token_program.to_account_info(), cpi_accounts);
    token_interface::transfer_checked(cpi_context, amount, decimals)
}

/// Create a Round PDA manually. Needed because rounds are created lazily, one per started round,
/// and Anchor cannot conditionally initialise an account from a runtime `round_number`.
pub fn create_round_account<'info>(
    group_key: Pubkey,
    round_number: u8,
    beneficiary: Pubkey,
    payer: &AccountInfo<'info>,
    round_account: &AccountInfo<'info>,
    system_program: &AccountInfo<'info>,
    program_id: &Pubkey,
) -> Result<u8> {
    let (expected, bump) = Pubkey::find_program_address(
        &[ROUND_SEED, group_key.as_ref(), &[round_number]],
        program_id,
    );
    require!(*round_account.key == expected, PasanakuError::InvalidAccount);
    require!(
        round_account.owner == &SYSTEM_PROGRAM_ID && round_account.try_borrow_data()?.is_empty(),
        PasanakuError::InvalidAccount
    );

    let lamports = Rent::get()?.minimum_balance(Round::space());
    let instruction = anchor_lang::solana_program::system_instruction::create_account(
        payer.key,
        round_account.key,
        lamports,
        Round::space() as u64,
        program_id,
    );
    let round_number_slice = [round_number];
    let bump_slice = [bump];
    let seeds: &[&[u8]] = &[ROUND_SEED, group_key.as_ref(), &round_number_slice, &bump_slice];
    let signer_seeds: &[&[&[u8]]] = &[seeds];
    anchor_lang::solana_program::program::invoke_signed(
        &instruction,
        &[
            payer.to_account_info(),
            round_account.to_account_info(),
            system_program.to_account_info(),
        ],
        signer_seeds,
    )?;

    let round = Round {
        group: group_key,
        round_number,
        beneficiary,
        contributions_count: 0,
        distributed: false,
        bump,
    };
    let mut data = round_account.try_borrow_mut_data()?;
    round.try_serialize(&mut &mut data[..])?;
    Ok(bump)
}

/// Transfer from the vault to a beneficiary. Only the vault-authority PDA can sign this CPI.
pub fn transfer_from_vault<'info>(
    amount: u64,
    decimals: u8,
    group: &Account<'info, Group>,
    mint: &InterfaceAccount<'info, Mint>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    destination: &InterfaceAccount<'info, TokenAccount>,
    vault_authority: &AccountInfo<'info>,
    token_program: &Interface<'info, TokenInterface>,
) -> Result<()> {
    let cpi_accounts = TransferChecked {
        mint: mint.to_account_info(),
        from: vault.to_account_info(),
        to: destination.to_account_info(),
        authority: vault_authority.to_account_info(),
    };
    let group_key = group.key();
    let bump = group.vault_bump;
    let bump_slice = [bump];
    let seeds: &[&[u8]] = &[VAULT_AUTHORITY_SEED, group_key.as_ref(), &bump_slice];
    let signer_seeds: &[&[&[u8]]] = &[seeds];
    let cpi_context = CpiContext::new_with_signer(token_program.to_account_info(), cpi_accounts, signer_seeds);
    token_interface::transfer_checked(cpi_context, amount, decimals)
}
