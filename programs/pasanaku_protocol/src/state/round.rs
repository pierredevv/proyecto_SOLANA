use anchor_lang::prelude::*;

use crate::constants::ROUND_ACCOUNT_SIZE;

/// One PDA per (group, round_number). `round_number` is 1-indexed.
#[account]
#[derive(Debug)]
pub struct Round {
    pub group: Pubkey,
    pub round_number: u8,
    pub beneficiary: Pubkey,
    pub contributions_count: u8,
    pub distributed: bool,
    pub bump: u8,
}

impl Round {
    pub fn space() -> usize {
        ROUND_ACCOUNT_SIZE
    }
}
