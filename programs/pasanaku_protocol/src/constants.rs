//! Protocol-wide constants. Kept in one place so the program, IDL docs and clients agree.

pub const MIN_MEMBERS: u8 = 2;
pub const MAX_MEMBERS: u8 = 10;
pub const MAX_NAME_LEN: usize = 64;
pub const MAX_DESCRIPTION_LEN: usize = 160;

/// PDA seeds. Group ids and round numbers are encoded as little-endian u64/u8.
pub const GROUP_SEED: &[u8] = b"group";
pub const MEMBER_SEED: &[u8] = b"member";
pub const VAULT_AUTHORITY_SEED: &[u8] = b"vault_authority";
pub const ROUND_SEED: &[u8] = b"round";
pub const PRE_CONTRIBUTION_SEED: &[u8] = b"pre_contribution";

/// Fixed account sizes. Extra padding avoids reallocations while keeping PDAs deterministic.
pub const GROUP_ACCOUNT_SIZE: usize = 768;
pub const MEMBER_ACCOUNT_SIZE: usize = 128;
pub const ROUND_ACCOUNT_SIZE: usize = 128;
pub const PRE_CONTRIBUTION_ACCOUNT_SIZE: usize = 128;

/// Payout order is assigned by join order. Value is stored on-chain so it is immutable after start.
pub const ORDER_MODE_JOIN_ORDER: u8 = 0;

/// Contribution frequency codes used by the UI. The protocol does not schedule transactions.
pub const FREQUENCY_MONTHLY: u8 = 0;
pub const FREQUENCY_WEEKLY: u8 = 1;
pub const FREQUENCY_BIWEEKLY: u8 = 2;
