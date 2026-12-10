# Scope and limits (kit v2, 2026-12-09)

- **What it checks:** for each case, whether our bound B is at least the true error. The true error comes from a deeper QuTiP reference; its uncertainty is reported, and a case passes if B ≥ true − uncertainty.
- **Model covered:** spin-boson only. Every case in this kit is one qubit; the wider work covers 1–2 qubits. Baths are Drude–Lorentz or underdamped Brownian with 3 Matsubara terms; t ≤ 10, λ 0.5–3, γ 0.1–2, T 0.1–2.
- **Not covered:** multi-site excitonic (molecular) models, and AAA or Prony bath fits.
- **Data snapshot:** this kit's local copy holds 119 of the 131 NAIVE2 instances (93 useful, 0 violations).
- **The newer HPC tally:** 130 of 131 recorded, 104 useful, 0 violations. It is not in this kit yet; the kit will be rebuilt after the sync.
- **Verdict bar (fixed before the runs):** 105 of 131 useful, with 0 violations. Unfinished instances count as not useful. The last instance is still running.
- **STRESS4:** its 32 cases ship with the bound only. You compute the truth in Live mode.
- **Not shown:** how B is computed. The method is withheld and fixed by the hashes in COMMITMENT.txt (2026-11-26).
- **Loose cases:** on some weakly damped baths at low temperature and long times, B stays valid but is more than 10× the true error.
- **Failed side test:** a separate cheap stopping detector (B5-P) failed its pre-registered test (missed 4 of 3,568 stops). It is not part of this kit.
- **Independence:** verifier.py uses only QuTiP and numpy, not the authors' code. Its rebuilt bath exponents match the stored ones to 5e-15.
- **Tamper check:** compare the data fingerprint and the root hash of SHA256SUMS.txt with the copy published on omega-quantum-research.vercel.app or in the verification brief.
- **Outside review:** no one outside the authors has run this kit yet.
