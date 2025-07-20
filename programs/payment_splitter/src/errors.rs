use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("No receivers specified")]
    NoReceivers,
    #[msg("Too many receivers")]
    TooManyReceivers,
    #[msg("Invalid shares - must sum to 10000")]
    InvalidShares,
    #[msg("Invalid amount")]
    InvalidAmount,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("No funds to distribute")]
    NoFundsToDistribute,
    #[msg("Incorrect number of receiver accounts")]
    IncorrectReceiverAccounts,
    #[msg("Invalid receiver account")]
    InvalidReceiverAccount,
    #[msg("Unauthorized")]
    Unauthorized,
    #[msg("Invalid payer account")]
    InvalidPayerAccount,
    #[msg("Invalid token mint")]
    InvalidTokenMint,
    #[msg("Invalid escrow account")]
    InvalidEscrowAccount,
    #[msg("Invalid public key for ElGamal encryption")]
    InvalidPublicKey,
    #[msg("Invalid ciphertext")]
    InvalidCiphertext,
    #[msg("Invalid zero-knowledge proof")]
    InvalidProof,
    #[msg("Amount out of allowed range")]
    AmountOutOfRange,
    #[msg("Decryption failed")]
    DecryptionFailed,
    #[msg("Invalid stealth address")]
    InvalidStealthAddress,
    #[msg("Insufficient decryption shares")]
    InsufficientDecryptionShares,
    #[msg("Privacy mode mismatch")]
    PrivacyModeMismatch,
    #[msg("Timelock not expired")]
    TimelockNotExpired,
    #[msg("Invalid decryption authority")]
    InvalidDecryptionAuthority,
}