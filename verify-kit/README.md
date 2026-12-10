# How to use this kit

## What is this?

Some physics simulations (called HEOM) can't be run perfectly. To keep them fast, you cut them off at some "depth" N. Cutting them off makes the answer a bit wrong.

The big question is: **how wrong?**

We made a method that gives a number **B** for each run. We claim the real error is **never bigger than B**. B is usually close to the real error too.

This kit lets **you** check that claim yourself. You don't need to trust us. You don't need to see our method. The checking is done with QuTiP, a free physics library that we did not write.

## What you need

- A normal laptop (Windows, Mac or Linux).
- Python 3. Get it from python.org. On Windows, tick "Add python.exe to PATH" when you install it.
- Internet the first time only, so the kit can download QuTiP.

## Start it (2 steps)

1. Unzip the folder anywhere.
2. Start it:
   - **Windows:** double-click `START (Windows).bat`.
   - **Mac or Linux:** open a terminal in the folder and type `sh start.sh`.

The first start takes a few minutes, because it installs QuTiP into a private folder called `.venv`. After that it starts in a few seconds.

Your browser opens the app by itself. If it doesn't, go to **http://127.0.0.1:8765** in your browser.

Keep the black window open while you use the app. Close it when you're done.

**No Python?** You can still double-click `app/index.html`. You can look at all the recorded results, but you can't recompute anything.

## The two modes (top right)

- **Replay:** shows the numbers we got on our university's computer cluster. It's instant, but you're looking at our numbers.
- **Live:** your own computer redoes the calculation from zero with QuTiP. This is the real test.

## The five tabs

1. **Results:** the main picture. Each dot is one test.
   - If a dot is on or above the solid line, our B was big enough. That is good.
   - If a dot is below the line, our claim is broken. That counts as a "violation".
   - The boxes at the top count everything for you.
2. **Check cases:**
   1. Click **Select the 5 fastest**.
   2. Switch to **Live**.
   3. Click **Check selected**.

   Each case takes a few seconds to a few minutes. The "Your check" column shows what your computer got, and whether it matches our recorded number.
3. **Your own system:** pick your own settings and press run. It shows the usual trick people use ("keep going deeper until the answer stops changing"). It also shows how often that trick stops too early and gives a wrong answer.
4. **Tamper test:** shows the data's "fingerprint" (a SHA-256 code). Press the red button to fake-edit one of our numbers. You'll see that the fingerprint changes and the case turns red. That's how you know if someone changed the file.
5. **Scope and limits:** what this kit proves, and what it does not prove. Please read it.

## Words you'll see

- **B (bound):** our claimed maximum error.
- **True error:** the real error, found by running a much deeper (slower, more exact) calculation.
- **Valid:** B is at least the true error. This is what we promise.
- **Useful:** B is at most 10 times the true error, so B is close enough to be practical.
- **Violation:** B is smaller than the true error. Even one violation means our claim is wrong.
- **Reference depths:** how deep the "exact" answer goes. "Quick" is fast but rough. "Full" is slow but best.

## Doing it without the app (terminal)

```
.venv\Scripts\python verifier.py --list                      (Windows; use .venv/bin/python on Mac/Linux)
.venv\Scripts\python verifier.py --ids N2-9-sx-t3-N4         check one case
.venv\Scripts\python verifier.py --suite NAIVE2 --limit 5    check the first five
```

## Check the fingerprint yourself

Open a terminal in the kit folder and run:

```
Windows (PowerShell):   Get-FileHash app\data\cases.json
Mac or Linux:           shasum -a 256 app/data/cases.json
```

The long code it prints should match the one shown in the app's Tamper test tab. It should also match the one the authors published on omega-quantum-research.vercel.app or in the verification brief.

## If something goes wrong

- **"Python 3 was not found":** install Python, then double-click the start file again.
- **"cannot listen on port 8765":** the app is probably already open in another window. Use that one, or close it first.
- **The Live button is grey:** QuTiP didn't install. Check your internet and run the start file again.
- **A case is taking very long:** some cases are big. Press Cancel and pick a faster one.

## Tell us what you found

Good or bad, please tell us. A failed check is just as useful to us as a passed one. If you want to test us properly, follow `CHALLENGE.md`: you pick secret settings, we send you B, and you check it here.
