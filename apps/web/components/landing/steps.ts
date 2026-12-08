export const steps = [
  { label: "Stress", title: "Find the break", color: "var(--color-teal)",
    body: "Shock prices and lock positions. See the move that takes the account below maintenance margin.",
    callouts: ["Adverse move", "Maintenance line"] },
  { label: "Plan", title: "Cut the least", color: "var(--color-amber)",
    body: "Search reduce-only plans and keep the one that meets the buffer with the smallest exposure cut.",
    callouts: ["Reduce-only", "Smallest cut"] },
  { label: "Prove", title: "Run the orders", color: "var(--color-mint)",
    body: "Execute on Phoenix program binaries in LiteSVM, or simulate unsigned on Solana mainnet.",
    callouts: ["Phoenix programs", "LiteSVM"] },
  { label: "Receipt", title: "Reconcile", color: "var(--color-pink)",
    body: "Match every fill to the plan and export a receipt anyone can replay.",
    callouts: ["Fills reconciled", "Replayable"] },
] as const;
