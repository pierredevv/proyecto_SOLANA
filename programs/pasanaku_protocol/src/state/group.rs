use anchor_lang::prelude::*;

use crate::constants::{GROUP_ACCOUNT_SIZE, MAX_MEMBERS, ORDER_MODE_JOIN_ORDER};

/// Compact on-chain representation of the business state machine.
///
/// CREATED     -> no members yet
/// FILLING     -> members joining, optional pre-contributions accepted
/// READY       -> capacity reached, configuration frozen
/// ACTIVE      -> cycle started, collecting current round
/// PAYOUT_READY-> every member contributed in the current round
/// COMPLETED   -> every member received their turn
/// CANCELLED   -> cancelled before start; only individual refunds are possible
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum GroupStatus {
    Created,
    Filling,
    Ready,
    Active,
    PayoutReady,
    Completed,
    Cancelled,
}

impl GroupStatus {
    pub fn as_u8(self) -> u8 {
        match self {
            GroupStatus::Created => 0,
            GroupStatus::Filling => 1,
            GroupStatus::Ready => 2,
            GroupStatus::Active => 3,
            GroupStatus::PayoutReady => 4,
            GroupStatus::Completed => 5,
            GroupStatus::Cancelled => 6,
        }
    }
}

/// Authoritative group configuration and progress. Never mirrored as a financial source of truth
/// in the backend.
#[account]
#[derive(Debug)]
pub struct Group {
    pub id: u64,
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub decimals: u8,
    pub name: String,
    pub description: String,
    pub contribution_amount: u64,
    pub max_members: u8,
    pub member_count: u8,
    pub current_round: u8,
    pub status: GroupStatus,
    pub frequency: u8,
    pub created_at: i64,
    pub group_bump: u8,
    pub vault_bump: u8,
    pub order_mode: u8,
    /// Wallet assigned to each 1-indexed position. Frozen at `start_group`.
    pub payout_order: [Pubkey; MAX_MEMBERS as usize],
    /// Sum of pre-start contributions still held for refund or round-1 crediting.
    pub total_prefunded: u64,
}

impl Group {
    pub fn space() -> usize {
        GROUP_ACCOUNT_SIZE
    }

    pub fn beneficiary_for_round(&self, round_number: u8) -> Option<Pubkey> {
        if round_number == 0 || round_number > self.max_members {
            return None;
        }
        let key = self.payout_order[round_number as usize - 1];
        (key != Pubkey::default()).then_some(key)
    }

    pub fn next_round_number(&self) -> Option<u8> {
        if self.current_round < self.max_members {
            Some(self.current_round + 1)
        } else {
            None
        }
    }

    pub fn round_pool(&self) -> Result<u64> {
        self.contribution_amount
            .checked_mul(self.max_members as u64)
            .ok_or_else(|| crate::errors::PasanakuError::ArithmeticOverflow.into())
    }

    /// 0 = JOIN_ORDER, which is the only mode supported in the MVP.
    pub fn is_join_order(&self) -> bool {
        self.order_mode == ORDER_MODE_JOIN_ORDER
    }
}
