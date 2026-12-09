# OMEGA website

Source for **https://omega-quantum-research.vercel.app**, the public site of OMEGA, a quantum software startup based in Hyderabad, India.

OMEGA builds software that gets more reliable results out of today's quantum chips and checks physics simulations before anyone relies on them. Every run comes with a signed record that can be verified offline. The long-term goal is AI-run research labs for hard diseases, drug-resistant pathogens and ageing.

## What's on the site

| Page | What it is |
| --- | --- |
| `/` | Home: hero, why this is a business, mission, platform, proof, roadmap, notes, contact |
| `/notes` | Longer write-ups: how OMEGA works end to end, and where it stands now |
| `/tesseract` | Interactive 4D demo of three small models where standard solvers go wrong |

The home page has two optional 3D scenes: a black hole behind the hero and a DNA helix behind the mission section that walks through the plan step by step. Both load after the text and run lighter on phones.

## Run it locally

It is a static site with no build step.

```bash
python -m http.server 8000
```

Then open http://localhost:8000. Links are root-relative, so serve from this folder rather than opening the files directly.

## Layout

```
index.html            home page
tesseract.html        4D lab page
notes/                write-ups
assets/
  stealth.css         main styles
  omega.css, omega.js shared styles, simulator, request form
  blackhole-*.js      hero black hole (three.js)
  dna-omega.js        DNA helix walkthrough (three.js)
  tesseract.*         4D lab, with a small WebAssembly checker
  vendor/three/       three.js r187, minified, MIT licence
  img/                emblem and icon
vercel.json           clean URLs and redirects for old pages
```

## Deploy

Pushes to `main` deploy on Vercel automatically. `.vercelignore` keeps local test files out of the deploy.

## Contact

Pulkit Kr Srivastava, founder. Email is on the site's contact section.
