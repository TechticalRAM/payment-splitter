# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
This is a Solana smart contract (program) built with the Anchor framework. The project implements a payment splitter functionality on the Solana blockchain.

## Essential Commands

### Building and Testing
```bash
# Build the Solana program
anchor build

# Run all tests (automatically starts local validator)
anchor test

# Run a specific test file
yarn run ts-mocha -p ./tsconfig.json -t 1000000 tests/payment_splitter.ts

# Deploy to configured cluster
anchor deploy
```

### Code Quality
```bash
# Check code formatting
yarn lint

# Auto-fix formatting issues
yarn lint:fix
```

## Architecture

### Program Structure
- **Main Program**: `/programs/payment_splitter/src/lib.rs`
  - Entry point for all on-chain logic
  - Uses Anchor's procedural macros for instruction handlers
  - Program ID: `Bf2K2Cr36LWLJiaGBBwXhDk16ay1GvaX9QvJLakz42sZ`

### Testing Architecture
- Tests are written in TypeScript in `/tests/`
- Tests use Anchor's testing utilities to interact with the program
- Local validator is automatically started during test runs

### Key Design Patterns
1. **Anchor Framework Patterns**:
   - Use `#[program]` module for instruction handlers
   - Define accounts with `#[derive(Accounts)]` structs
   - Use `#[account]` macros for account validation and initialization

2. **Testing Patterns**:
   - Tests should set up necessary accounts before each test
   - Use `anchor.workspace.PaymentSplitter` to access the program
   - Handle async operations properly with proper error handling

## Development Notes

### When Adding New Instructions
1. Define the instruction handler in `lib.rs` within the `#[program]` module
2. Create corresponding `#[derive(Accounts)]` struct for account validation
3. Add tests in `/tests/payment_splitter.ts` to verify functionality
4. Run `anchor build` before testing to ensure IDL is updated

### Common Gotchas
- Always run `anchor build` after modifying the Rust program to regenerate the IDL
- Test timeout is set to 1000000ms to accommodate blockchain operations
- The program ID in `Anchor.toml` must match the one in `lib.rs`
- Use `localnet` for development (configured as default in Anchor.toml)