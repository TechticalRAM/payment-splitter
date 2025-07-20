pub const MAX_RECEIVERS: usize = 10;
pub const PAYMENT_SPLITTER_SEED: &[u8] = b"payment_splitter";
pub const ESCROW_SEED: &[u8] = b"escrow";
pub const BASIS_POINTS_DIVISOR: u128 = 10000; // 100% = 10000 basis points

// ZK-related constants
pub const ZK_PAYMENT_SPLITTER_SEED: &[u8] = b"zk_payment_splitter";
pub const ENCRYPTED_CONTRIBUTION_SEED: &[u8] = b"encrypted_contribution";
pub const DECRYPTION_SHARE_SEED: &[u8] = b"decryption_share";
pub const MIN_PAYMENT_AMOUNT: u64 = 0;
pub const MAX_PAYMENT_AMOUNT: u64 = 1_000_000_000_000; // 1 million tokens (with 6 decimals)
pub const TIMELOCK_DURATION: i64 = 86400; // 24 hours in seconds
pub const MAX_DECRYPTION_AUTHORITIES: usize = 10;