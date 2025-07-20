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
The program follows a modular architecture with clear separation of concerns:

```
/programs/payment_splitter/src/
├── lib.rs              # Main entry point with program declaration
├── constants.rs        # Program constants (MAX_RECEIVERS, seeds, etc.)
├── errors.rs          # Custom error definitions
├── events.rs          # Event structures for on-chain logging
├── instructions/      # Instruction handlers
│   ├── mod.rs        # Module exports
│   ├── initialize.rs # Initialize instruction logic
│   ├── receive_payment.rs # Receive payment logic
│   └── send_payment.rs    # Send payment distribution logic
└── state/            # Account structures
    ├── mod.rs        # Module exports
    └── payment_splitter.rs # PaymentSplitter and Receiver structs
```

- **Program ID**: `Bf2K2Cr36LWLJiaGBBwXhDk16ay1GvaX9QvJLakz42sZ`
- **Main Entry**: `lib.rs` contains the `#[program]` module that delegates to instruction handlers

### Module Descriptions
- **constants.rs**: Defines `MAX_RECEIVERS`, seed constants, and basis points divisor
- **errors.rs**: Contains the `ErrorCode` enum with all custom program errors
- **events.rs**: Defines `PaymentReceived` and `PaymentDistributed` events
- **state/payment_splitter.rs**: Contains `PaymentSplitter` account and `Receiver` struct
- **instructions/**: Each instruction has its own file with handler function and Accounts struct

### Testing Architecture
- Tests are written in TypeScript in `/tests/`
- Tests use Anchor's testing utilities to interact with the program
- Local validator is automatically started during test runs

### Key Design Patterns
1. **Modular Architecture**:
   - Each instruction is in its own file with a `handler` function
   - State structures are separated from instruction logic
   - Constants and errors are centralized for easy maintenance

2. **Anchor Framework Patterns**:
   - Use `#[program]` module for instruction entry points
   - Define accounts with `#[derive(Accounts)]` structs in instruction files
   - Use `#[account]` macros for account validation and initialization

3. **Testing Patterns**:
   - Tests should set up necessary accounts before each test
   - Use `anchor.workspace.PaymentSplitter` to access the program
   - Handle async operations properly with proper error handling

## Development Notes

### When Adding New Instructions
1. Create a new file in `/programs/payment_splitter/src/instructions/` (e.g., `new_instruction.rs`)
2. Define the `#[derive(Accounts)]` struct and handler function in the new file
3. Export the new instruction from `/programs/payment_splitter/src/instructions/mod.rs`
4. Add the instruction entry point in `lib.rs` within the `#[program]` module
5. Add tests in `/tests/payment_splitter.ts` to verify functionality
6. Run `anchor build` before testing to ensure IDL is updated

### Code Organization Best Practices
1. **Instructions**: Keep each instruction's logic in its own file with a `handler` function
2. **State**: Group related account structures in the `state/` directory
3. **Constants**: Add program-wide constants to `constants.rs`
4. **Errors**: Define new error variants in `errors.rs`
5. **Events**: Add new event structures to `events.rs`

### Common Gotchas
- Always run `anchor build` after modifying the Rust program to regenerate the IDL
- Test timeout is set to 1000000ms to accommodate blockchain operations
- The program ID in `Anchor.toml` must match the one in `lib.rs`
- Use `localnet` for development (configured as default in Anchor.toml)
- When adding new modules, remember to update the corresponding `mod.rs` file

## Program Features

### Current Instructions
1. **initialize**: Sets up a payment splitter with predefined receivers and share percentages
2. **receive_payment**: Accepts SPL token payments into the escrow account
3. **send_payment**: Distributes accumulated tokens to receivers based on their shares

### Key Components
- **PaymentSplitter Account**: Stores authority, receivers, and payment statistics
- **Escrow Account**: PDA-owned token account that holds funds until distribution
- **Receiver Structure**: Contains address and share percentage (in basis points)