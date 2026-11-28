use anchor_lang::prelude::*;

#[event]
pub struct GroupCreated {
    pub group: Pubkey,
    pub group_id: u64,
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub contribution_amount: u64,
    pub max_members: u8,
    pub timestamp: i64,
}

#[event]
pub struct MemberJoined {
    pub group: Pubkey,
    pub member: Pubkey,
    pub position: u8,
    pub member_count: u8,
    pub timestamp: i64,
}

#[event]
pub struct GroupStarted {
    pub group: Pubkey,
    pub round: u8,
    pub beneficiary: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct ContributionDeposited {
    pub group: Pubkey,
    pub member: Pubkey,
    pub round: u8,
    pub amount: u64,
    pub contributions_count: u8,
    pub timestamp: i64,
}

#[event]
pub struct PreContributionDeposited {
    pub group: Pubkey,
    pub member: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct PayoutReleased {
    pub group: Pubkey,
    pub round: u8,
    pub beneficiary: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct GroupCompleted {
    pub group: Pubkey,
    pub member_count: u8,
    pub total_distributed: u64,
    pub timestamp: i64,
}

#[event]
pub struct GroupCancelled {
    pub group: Pubkey,
    pub creator: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct ContributionRefunded {
    pub group: Pubkey,
    pub member: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}
