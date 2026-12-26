# SafetyLens in 60 Seconds (Plain-English Guide)

Never worked in drug safety? Don't know what an "ICSR" is? You're in the right place.

When someone has a bad reaction to a medicine, doctors and drug companies have to fill out a safety report. In the industry, that report is called an **Individual Case Safety Report (ICSR)** — basically a structured file that mixes **form fields** (boxes and dropdowns) with **real stories** (a doctor's letter, hospital discharge notes, or follow-up emails).

**SafetyLens reads the whole file together before it gets locked and submitted**, and flags places where the boxes don't match the story.

---

## The "Checklist Form vs. Doctor's Note" Problem

Imagine a hospital clerk copying notes from a paper doctor's letter into an online form.

Normal software only checks one question: *"Did you fill in every required box with a valid format?"*

- Is there a number in the dose box? Yes.
- Is there a choice picked for frequency? Yes.
- Is the "hospitalised" box answered? Yes.
- Is an outcome selected? Yes.

So the software stamps the form **100% Complete** and lets it pass — even when the numbers and the story completely contradict each other.

Look at this real example modeled in SafetyLens:

| Field | What's typed into the form | What the doctor's letter actually says | What went wrong |
| :--- | :--- | :--- | :--- |
| **Strength / Dose** | `50 mg` | `"one 5 mg tablet"` | One extra zero = **10× higher dose** on paper |
| **How often** | `Once daily` | `"twice daily"` | Patient's real daily dose gets **cut in half** |
| **Hospitalised?** | `No` (unchecked) | `"hospitalised for 2 days"` | Looks less serious than it was, risking late reporting |
| **Outcome** | `Recovered` | `"not fully resolved"` | Makes a lingering problem look completely healed |

Every single box on the left looks completely normal *by itself*. You only spot the danger when you compare the form against the letter.

---

## What SafetyLens Actually Does (and Doesn't Do)

1. **It checks every case, not just a random sample.**  
   Instead of having someone spot-check 5% of files at the end of the month, SafetyLens scans **100% of cases** in a few milliseconds each (~3.35 ms per case on our benchmark).
2. **It uses strict rules — not an AI chatbot that guesses.**  
   You don't need an API key, an internet connection, or a language model. If a number is off, SafetyLens checks it with exact decimal math (`500 µg = 0.5 mg`). If a note says *"no hospitalisation"* or *"hospitalised in 2019 for something else"*, context rules know to leave it alone instead of crying wolf.
3. **It never edits a case behind your back.**  
   A human reviewer might look at a mismatch and discover *the doctor's letter* had the typo — not the database! So SafetyLens treats text as **evidence to check**, not automatic truth.
4. **It hands you a calm, five-part note.**  
   Every alert answers five plain questions:
   - **What was found** (the mismatch)
   - **Why it matters** (how it affects safety or reporting)
   - **Where to look** (the exact field and quoted line with doc/page)
   - **What might still be uncertain** (like a possible `10×` typo or `54` vs `45` digit swap)
   - **Question for the reviewer** (what a person needs to confirm)

---

## How Reviewers Stay 100% in Control

When a reviewer opens a flagged case in SafetyLens, they read the evidence side by side and pick one of three buttons:

- **Confirm** — yes, this is a real mismatch that needs fixing.
- **Dismiss** — false alarm (for example, a harmless wording quirk).
- **Needs Follow-Up** — we have to ask the doctor or reporter for clarification.

Those clicks never overwrite patient data. They simply build a track record showing which rules are genuinely helpful and which ones are too noisy.

---

## Try It Yourself

- **See it visually:** Open the live **SafetyLens 3D Studio** on GitHub Pages — complete cases that contradict their own notes light up right inside the red *"Complete & Inconsistent"* danger zone.
- **Dive deeper into how it works:** Read [Problem & Solution](PROBLEM_AND_SOLUTION.md) for the engineering story, or browse [Test Cases Catalog](TEST_CASES_CATALOG.md) to see the exact synthetic cases and tests behind our numbers.
- **Know the limits:** SafetyLens is an open-source research prototype built with **purely synthetic data**. It is **not** a validated medical or GxP system — real safety decisions always belong to qualified clinicians and safety professionals.
