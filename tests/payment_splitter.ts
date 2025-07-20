import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PaymentSplitter } from "../target/types/payment_splitter";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  getAccount,
} from "@solana/spl-token";
import { assert, expect } from "chai";

describe("payment_splitter", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.PaymentSplitter as Program<PaymentSplitter>;
  
  let authority: anchor.web3.Keypair;
  let tokenMint: anchor.web3.PublicKey;
  let paymentSplitterPDA: anchor.web3.PublicKey;
  let escrowPDA: anchor.web3.PublicKey;
  let paymentSplitterBump: number;
  let escrowBump: number;
  
  let receiver1: anchor.web3.Keypair;
  let receiver2: anchor.web3.Keypair;
  let receiver3: anchor.web3.Keypair;
  let receiver1TokenAccount: anchor.web3.PublicKey;
  let receiver2TokenAccount: anchor.web3.PublicKey;
  let receiver3TokenAccount: anchor.web3.PublicKey;
  
  let payer: anchor.web3.Keypair;
  let payerTokenAccount: anchor.web3.PublicKey;

  before(async () => {
    authority = anchor.web3.Keypair.generate();
    receiver1 = anchor.web3.Keypair.generate();
    receiver2 = anchor.web3.Keypair.generate();
    receiver3 = anchor.web3.Keypair.generate();
    payer = anchor.web3.Keypair.generate();

    // Airdrop SOL to accounts
    await provider.connection.confirmTransaction(
      await provider.connection.requestAirdrop(authority.publicKey, 10 * anchor.web3.LAMPORTS_PER_SOL)
    );
    await provider.connection.confirmTransaction(
      await provider.connection.requestAirdrop(payer.publicKey, 10 * anchor.web3.LAMPORTS_PER_SOL)
    );

    // Create token mint
    tokenMint = await createMint(
      provider.connection,
      authority,
      authority.publicKey,
      null,
      9
    );

    // Find PDAs
    [paymentSplitterPDA, paymentSplitterBump] = await anchor.web3.PublicKey.findProgramAddress(
      [
        Buffer.from("payment_splitter"),
        authority.publicKey.toBuffer(),
        tokenMint.toBuffer(),
      ],
      program.programId
    );

    [escrowPDA, escrowBump] = await anchor.web3.PublicKey.findProgramAddress(
      [Buffer.from("escrow"), paymentSplitterPDA.toBuffer()],
      program.programId
    );

    // Create token accounts for receivers
    receiver1TokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        authority,
        tokenMint,
        receiver1.publicKey
      )
    ).address;

    receiver2TokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        authority,
        tokenMint,
        receiver2.publicKey
      )
    ).address;

    receiver3TokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        authority,
        tokenMint,
        receiver3.publicKey
      )
    ).address;

    // Create token account for payer and mint tokens
    payerTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        authority,
        tokenMint,
        payer.publicKey
      )
    ).address;

    await mintTo(
      provider.connection,
      authority,
      tokenMint,
      payerTokenAccount,
      authority,
      1000 * 10 ** 9 // 1000 tokens
    );
  });

  it("Initializes the payment splitter", async () => {
    const receivers = [
      { address: receiver1.publicKey, share: 5000 }, // 50%
      { address: receiver2.publicKey, share: 3000 }, // 30%
      { address: receiver3.publicKey, share: 2000 }, // 20%
    ];

    await program.methods
      .initialize(receivers)
      .accounts({
        authority: authority.publicKey,
        paymentSplitter: paymentSplitterPDA,
        tokenMint: tokenMint,
        escrowAccount: escrowPDA,
        systemProgram: anchor.web3.SystemProgram.programId,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .signers([authority])
      .rpc();

    const paymentSplitter = await program.account.paymentSplitter.fetch(paymentSplitterPDA);
    
    assert.equal(paymentSplitter.authority.toString(), authority.publicKey.toString());
    assert.equal(paymentSplitter.tokenMint.toString(), tokenMint.toString());
    assert.equal(paymentSplitter.escrowAccount.toString(), escrowPDA.toString());
    assert.equal(paymentSplitter.totalReceived.toNumber(), 0);
    assert.equal(paymentSplitter.totalDistributed.toNumber(), 0);
    assert.equal(paymentSplitter.receivers.length, 3);
    assert.equal(paymentSplitter.receivers[0].share, 5000);
    assert.equal(paymentSplitter.receivers[1].share, 3000);
    assert.equal(paymentSplitter.receivers[2].share, 2000);
  });

  it("Receives payment", async () => {
    const amount = new anchor.BN(100 * 10 ** 9); // 100 tokens

    await program.methods
      .receivePayment(amount)
      .accounts({
        payer: payer.publicKey,
        payerTokenAccount: payerTokenAccount,
        paymentSplitter: paymentSplitterPDA,
        escrowAccount: escrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .signers([payer])
      .rpc();

    // Check escrow balance
    const escrowAccount = await getAccount(provider.connection, escrowPDA);
    assert.equal(escrowAccount.amount.toString(), amount.toString());

    // Check payment splitter state
    const paymentSplitter = await program.account.paymentSplitter.fetch(paymentSplitterPDA);
    assert.equal(paymentSplitter.totalReceived.toString(), amount.toString());
  });

  it("Receives another payment", async () => {
    const amount = new anchor.BN(200 * 10 ** 9); // 200 tokens

    await program.methods
      .receivePayment(amount)
      .accounts({
        payer: payer.publicKey,
        payerTokenAccount: payerTokenAccount,
        paymentSplitter: paymentSplitterPDA,
        escrowAccount: escrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .signers([payer])
      .rpc();

    // Check escrow balance
    const escrowAccount = await getAccount(provider.connection, escrowPDA);
    assert.equal(escrowAccount.amount.toString(), (300 * 10 ** 9).toString());

    // Check payment splitter state
    const paymentSplitter = await program.account.paymentSplitter.fetch(paymentSplitterPDA);
    assert.equal(paymentSplitter.totalReceived.toString(), (300 * 10 ** 9).toString());
  });

  it("Sends payment to receivers", async () => {
    // Get initial balances
    const initialReceiver1Balance = (await getAccount(provider.connection, receiver1TokenAccount)).amount;
    const initialReceiver2Balance = (await getAccount(provider.connection, receiver2TokenAccount)).amount;
    const initialReceiver3Balance = (await getAccount(provider.connection, receiver3TokenAccount)).amount;

    await program.methods
      .sendPayment()
      .accounts({
        authority: authority.publicKey,
        paymentSplitter: paymentSplitterPDA,
        escrowAccount: escrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .remainingAccounts([
        { pubkey: receiver1TokenAccount, isWritable: true, isSigner: false },
        { pubkey: receiver2TokenAccount, isWritable: true, isSigner: false },
        { pubkey: receiver3TokenAccount, isWritable: true, isSigner: false },
      ])
      .signers([authority])
      .rpc();

    // Check receiver balances
    const receiver1Balance = (await getAccount(provider.connection, receiver1TokenAccount)).amount;
    const receiver2Balance = (await getAccount(provider.connection, receiver2TokenAccount)).amount;
    const receiver3Balance = (await getAccount(provider.connection, receiver3TokenAccount)).amount;

    // 300 tokens total: 50% = 150, 30% = 90, 20% = 60
    assert.equal(
      (receiver1Balance - initialReceiver1Balance).toString(), 
      (150 * 10 ** 9).toString()
    );
    assert.equal(
      (receiver2Balance - initialReceiver2Balance).toString(), 
      (90 * 10 ** 9).toString()
    );
    assert.equal(
      (receiver3Balance - initialReceiver3Balance).toString(), 
      (60 * 10 ** 9).toString()
    );

    // Check escrow is empty
    const escrowAccount = await getAccount(provider.connection, escrowPDA);
    assert.equal(escrowAccount.amount.toString(), "0");

    // Check payment splitter state
    const paymentSplitter = await program.account.paymentSplitter.fetch(paymentSplitterPDA);
    assert.equal(paymentSplitter.totalDistributed.toString(), (300 * 10 ** 9).toString());
  });

  it("Fails to send payment when escrow is empty", async () => {
    try {
      await program.methods
        .sendPayment()
        .accounts({
          authority: authority.publicKey,
          paymentSplitter: paymentSplitterPDA,
          escrowAccount: escrowPDA,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        })
        .remainingAccounts([
          { pubkey: receiver1TokenAccount, isWritable: true, isSigner: false },
          { pubkey: receiver2TokenAccount, isWritable: true, isSigner: false },
          { pubkey: receiver3TokenAccount, isWritable: true, isSigner: false },
        ])
        .signers([authority])
        .rpc();
      assert.fail("Expected error");
    } catch (error) {
      assert.include(error.toString(), "NoFundsToDistribute");
    }
  });

  it("Fails to initialize with invalid shares", async () => {
    const invalidReceivers = [
      { address: receiver1.publicKey, share: 5000 }, // 50%
      { address: receiver2.publicKey, share: 3000 }, // 30%
      { address: receiver3.publicKey, share: 1000 }, // 10% (total 90%)
    ];

    const [newPaymentSplitterPDA] = await anchor.web3.PublicKey.findProgramAddress(
      [
        Buffer.from("payment_splitter"),
        payer.publicKey.toBuffer(),
        tokenMint.toBuffer(),
      ],
      program.programId
    );

    const [newEscrowPDA] = await anchor.web3.PublicKey.findProgramAddress(
      [Buffer.from("escrow"), newPaymentSplitterPDA.toBuffer()],
      program.programId
    );

    try {
      await program.methods
        .initialize(invalidReceivers)
        .accounts({
          authority: payer.publicKey,
          paymentSplitter: newPaymentSplitterPDA,
          tokenMint: tokenMint,
          escrowAccount: newEscrowPDA,
          systemProgram: anchor.web3.SystemProgram.programId,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
          rent: anchor.web3.SYSVAR_RENT_PUBKEY,
        })
        .signers([payer])
        .rpc();
      assert.fail("Expected error");
    } catch (error) {
      assert.include(error.toString(), "InvalidShares");
    }
  });

  it("Fails when unauthorized user tries to send payment", async () => {
    // First receive some payment
    const amount = new anchor.BN(100 * 10 ** 9); // 100 tokens

    await program.methods
      .receivePayment(amount)
      .accounts({
        payer: payer.publicKey,
        payerTokenAccount: payerTokenAccount,
        paymentSplitter: paymentSplitterPDA,
        escrowAccount: escrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .signers([payer])
      .rpc();

    // Try to send payment with unauthorized signer
    try {
      await program.methods
        .sendPayment()
        .accounts({
          authority: payer.publicKey, // Wrong authority
          paymentSplitter: paymentSplitterPDA,
          escrowAccount: escrowPDA,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        })
        .remainingAccounts([
          { pubkey: receiver1TokenAccount, isWritable: true, isSigner: false },
          { pubkey: receiver2TokenAccount, isWritable: true, isSigner: false },
          { pubkey: receiver3TokenAccount, isWritable: true, isSigner: false },
        ])
        .signers([payer])
        .rpc();
      assert.fail("Expected error");
    } catch (error) {
      assert.include(error.toString(), "Unauthorized");
    }
  });

  it("Handles rounding correctly with uneven splits", async () => {
    // Create new payment splitter with shares that don't divide evenly
    const newAuthority = anchor.web3.Keypair.generate();
    await provider.connection.confirmTransaction(
      await provider.connection.requestAirdrop(newAuthority.publicKey, 10 * anchor.web3.LAMPORTS_PER_SOL)
    );

    const [newPaymentSplitterPDA] = await anchor.web3.PublicKey.findProgramAddress(
      [
        Buffer.from("payment_splitter"),
        newAuthority.publicKey.toBuffer(),
        tokenMint.toBuffer(),
      ],
      program.programId
    );

    const [newEscrowPDA] = await anchor.web3.PublicKey.findProgramAddress(
      [Buffer.from("escrow"), newPaymentSplitterPDA.toBuffer()],
      program.programId
    );

    const receivers = [
      { address: receiver1.publicKey, share: 3333 }, // 33.33%
      { address: receiver2.publicKey, share: 3334 }, // 33.34%
      { address: receiver3.publicKey, share: 3333 }, // 33.33%
    ];

    await program.methods
      .initialize(receivers)
      .accounts({
        authority: newAuthority.publicKey,
        paymentSplitter: newPaymentSplitterPDA,
        tokenMint: tokenMint,
        escrowAccount: newEscrowPDA,
        systemProgram: anchor.web3.SystemProgram.programId,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .signers([newAuthority])
      .rpc();

    // Create payer token account for new authority and mint tokens
    const newPayerTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        provider.connection,
        authority,
        tokenMint,
        newAuthority.publicKey
      )
    ).address;

    await mintTo(
      provider.connection,
      authority,
      tokenMint,
      newPayerTokenAccount,
      authority,
      100 * 10 ** 9 // 100 tokens
    );

    // Receive payment of 100 tokens
    const amount = new anchor.BN(100 * 10 ** 9);
    await program.methods
      .receivePayment(amount)
      .accounts({
        payer: newAuthority.publicKey,
        payerTokenAccount: newPayerTokenAccount,
        paymentSplitter: newPaymentSplitterPDA,
        escrowAccount: newEscrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .signers([newAuthority])
      .rpc();

    // Get initial balances
    const initialReceiver1Balance = (await getAccount(provider.connection, receiver1TokenAccount)).amount;
    const initialReceiver2Balance = (await getAccount(provider.connection, receiver2TokenAccount)).amount;
    const initialReceiver3Balance = (await getAccount(provider.connection, receiver3TokenAccount)).amount;

    // Send payment
    await program.methods
      .sendPayment()
      .accounts({
        authority: newAuthority.publicKey,
        paymentSplitter: newPaymentSplitterPDA,
        escrowAccount: newEscrowPDA,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .remainingAccounts([
        { pubkey: receiver1TokenAccount, isWritable: true, isSigner: false },
        { pubkey: receiver2TokenAccount, isWritable: true, isSigner: false },
        { pubkey: receiver3TokenAccount, isWritable: true, isSigner: false },
      ])
      .signers([newAuthority])
      .rpc();

    // Check receiver balances
    const receiver1Balance = (await getAccount(provider.connection, receiver1TokenAccount)).amount;
    const receiver2Balance = (await getAccount(provider.connection, receiver2TokenAccount)).amount;
    const receiver3Balance = (await getAccount(provider.connection, receiver3TokenAccount)).amount;

    const receiver1Received = Number(receiver1Balance - initialReceiver1Balance) / 10 ** 9;
    const receiver2Received = Number(receiver2Balance - initialReceiver2Balance) / 10 ** 9;
    const receiver3Received = Number(receiver3Balance - initialReceiver3Balance) / 10 ** 9;

    // Check that amounts are close to expected (33.33, 33.34, 33.33)
    assert.approximately(receiver1Received, 33.33, 0.01);
    assert.approximately(receiver2Received, 33.34, 0.01);
    assert.approximately(receiver3Received, 33.33, 0.01);

    // Total should be exactly 100 (minus rounding)
    const totalDistributed = receiver1Received + receiver2Received + receiver3Received;
    assert.approximately(totalDistributed, 100, 0.01);
  });
});