use anchor_lang::prelude::*;

use crate::constants::MEMBER_ACCOUNT_SIZE;

/// One PDA per (group, wallet). `position` is 1-indexed and equals the payout turn.
#[account]
#[derive(Debug)]
pub struct Member {
    pub group: Pubkey,
    pub wallet: Pubkey,
    pub position: u8,
    pub total_contributed: u64,
    pub total_received: u64,
    /// Last round in which this member deposited. 0 means no deposit yet.
    pub last_contributed_round: u8,
    pub bump: u8,
}

impl Member {
    pub fn space() -> usize {
        MEMBER_ACCOUNT_SIZE
    }

    pub fn has_contributed_in(&self, round_number: u8) -> bool {
        self.last_contributed_round >= round_number
    }
}
