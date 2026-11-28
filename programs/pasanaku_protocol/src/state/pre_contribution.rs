use anchor_lang::prelude::*;

use crate::constants::PRE_CONTRIBUTION_ACCOUNT_SIZE;

/// Voluntary contribution made before `start_group`.
/// It is either credited to round 1 when the cycle starts, or refunded to its owner after
/// cancellation. This is the explicit mechanism required by BR-042 / RN-045.
#[account]
#[derive(Debug)]
pub struct PreContribution {
    pub group: Pubkey,
    pub member: Pubkey,
    pub amount: u64,
    pub consumed: bool,
    pub refunded: bool,
    pub bump: u8,
}

impl PreContribution {
    pub fn space() -> usize {
        PRE_CONTRIBUTION_ACCOUNT_SIZE
    }
}
