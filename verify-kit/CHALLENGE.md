# Blind challenge protocol

1. **Choose your cases.** Choose up to 20 cases, each a JSON object: {kind: "DL" or "BO", lam, gamma, T, eps, Delta, observable: "sz" or "sx", t, N}.
   - Allowed ranges: λ from 0.5 to 3, γ from 0.1 to 2, T from 0.1 to 2, ε from 0 to 1, Δ from 0.5 to 1.5, t ≤ 10, N from 2 to 12.
2. **Commit before sending.** Before sending, publish or keep the SHA-256 of your file, so that you cannot be accused of changing the cases afterwards.
3. **Send the file.** We return B for each case within the agreed time. B comes from our withheld method, unchanged since COMMITMENT.txt.
4. **Check it yourself.** Compute the truth with QuTiP; verify.py does this if you put your cases in the claims.json format.
   - A case is a violation if B < true − unc.
   - The claim is falsified by any violation.
5. **Report.** Report the outcome either way. A failure is as important to us as a success.
