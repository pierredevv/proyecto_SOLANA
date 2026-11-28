use anchor_lang::prelude::*;

#[error_code]
pub enum PasanakuError {
    #[msg("Group capacity must be between 2 and 10 members")]
    InvalidCapacity,
    #[msg("Contribution amount must be greater than zero")]
    InvalidContributionAmount,
    #[msg("Name or description exceeds the maximum allowed length")]
    InvalidMetadataLength,
    #[msg("Frequency code is not supported")]
    InvalidFrequency,
    #[msg("The group identifier is invalid")]
    InvalidGroupId,
    #[msg("The group is not in a state that allows this operation")]
    InvalidGroupState,
    #[msg("The group is already full")]
    GroupFull,
    #[msg("This wallet is already a member of the group")]
    DuplicateMember,
    #[msg("Wallet must sign and explicitly accept the group conditions")]
    MissingAcceptance,
    #[msg("The round number does not match the current round")]
    InvalidRound,
    #[msg("A contribution was already made in this round")]
    DuplicateContribution,
    #[msg("The token mint does not match the group configuration")]
    InvalidMint,
    #[msg("The token account is not associated with the expected mint or authority")]
    InvalidTokenAccount,
    #[msg("The transferred amount does not equal the configured contribution")]
    InvalidAmount,
    #[msg("Not all members have contributed in the current round")]
    IncompleteRound,
    #[msg("This round was already distributed")]
    AlreadyDistributed,
    #[msg("The beneficiary does not match the predetermined payout order")]
    InvalidBeneficiary,
    #[msg("The vault does not have enough funds for this operation")]
    InsufficientVaultBalance,
    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
    #[msg("The account owner or PDA derivation is invalid")]
    InvalidAccount,
    #[msg("Only the creator can perform this operation")]
    UnauthorizedCreator,
    #[msg("Only the original contributor can request this refund")]
    UnauthorizedRefund,
    #[msg("There is no refundable contribution for this wallet")]
    NothingToRefund,
    #[msg("A started group cannot be cancelled")]
    CancellationNotAllowed,
    #[msg("The payout order is not correctly configured")]
    InvalidPayoutOrder,
}
