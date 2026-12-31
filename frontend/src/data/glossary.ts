export interface CheckMeta {
  id: string;
  title: string;
  shortTitle: string;
  category: "Dosing" | "Timeline" | "Seriousness" | "Coding" | "Traceability" | "Cross-Case";
  e2b: string;
  plainEnglish: string;
  whyItMatters: string;
  example: string;
}

export const CHECK_META: Record<string, CheckMeta> = {
  C1: {
    id: "C1",
    title: "Product Strength Mismatch",
    shortTitle: "Strength vs Source",
    category: "Dosing",
    e2b: "G.k.4.r.1a/b · H.1",
    plainEnglish: "Compares the tablet/drug strength entered in the structured field against what doctors or patients wrote in source letters and the narrative.",
    whyItMatters: "Both 5 mg and 50 mg look valid to a computer, yet a missing zero exaggerates drug exposure 10× and distorts safety conclusions.",
    example: "Database says 50 mg, follow-up letter says “one 5 mg tablet”.",
  },
  C2: {
    id: "C2",
    title: "Event Onset & Timeline Conflict",
    shortTitle: "Onset & Timeline",
    category: "Timeline",
    e2b: "E.i.4 · G.k.4.r.4/5",
    plainEnglish: "Checks that symptom start dates match across source documents and flags impossible sequences (like treatment stopping before it started).",
    whyItMatters: "Time-to-onset is the single strongest clue when doctors assess whether a drug actually caused a reaction.",
    example: "Field says 12 May, clinic record says 21 May (2 vs 11 days).",
  },
  C3: {
    id: "C3",
    title: "Dosing Frequency Mismatch",
    shortTitle: "Frequency Wording",
    category: "Dosing",
    e2b: "G.k.4.r.2/3 · G.k.4.r.8",
    plainEnglish: "Translates prose instructions (“twice daily”, “BID”, “q12h”) into doses per day and compares them against the structured frequency field.",
    whyItMatters: "Entering “once daily” instead of “twice daily” halves the patient’s apparent daily exposure.",
    example: "Prescription label says “twice daily”, field says “once daily”.",
  },
  C4: {
    id: "C4",
    title: "Daily Dose Math Mismatch",
    shortTitle: "Daily Dose Math",
    category: "Dosing",
    e2b: "G.k.4.r.1 · G.k.4.r.2/3",
    plainEnglish: "Multiplies dose-per-intake × frequency using exact decimal math and compares the result to the stated total daily dose.",
    whyItMatters: "Catches subtle arithmetic errors (including 0.25 mg / 500 µg unit conversions) missed by single-field checks.",
    example: "10 mg × twice daily = 20 mg, but daily dose field says 10 mg.",
  },
  C5: {
    id: "C5",
    title: "Missed Hospitalisation Seriousness",
    shortTitle: "Hospitalisation Flag",
    category: "Seriousness",
    e2b: "E.i.3.2c · H.1",
    plainEnglish: "Flags inpatient hospital admission mentioned in text when the seriousness checkbox is still false — while ignoring negated or old historical stays.",
    whyItMatters: "Hospitalisation makes a case “serious”, which triggers strict expedited regulatory reporting deadlines (e.g., 15 days).",
    example: "Discharge note says “hospitalised 2 days”, flag says Not Selected.",
  },
  C6: {
    id: "C6",
    title: "Outcome Recovery Conflict",
    shortTitle: "Outcome Status",
    category: "Seriousness",
    e2b: "E.i.7 · H.1",
    plainEnglish: "Detects cases marked “Recovered” when text says the reaction was still ongoing, improving, or not fully resolved.",
    whyItMatters: "Overstating recovery hides persistent or lasting patient harm during aggregate safety reviews.",
    example: "Outcome says “Recovered”, discharge note says “not fully resolved”.",
  },
  C7: {
    id: "C7",
    title: "Stale Product After Correction",
    shortTitle: "Stale Product Name",
    category: "Traceability",
    e2b: "G.k.2.2 · H.1",
    plainEnglish: "After a follow-up corrects the suspect drug (e.g. from Product G to Product F), scans narrative and assessment fields for leftover references to the old drug.",
    whyItMatters: "A safety decision tied to the wrong drug label invalidates both causality and listedness assessments.",
    example: "Field updated to Product F, narrative & rationale still say Product G.",
  },
  C8: {
    id: "C8",
    title: "Uncoded Reported Symptom",
    shortTitle: "Missing Event Code",
    category: "Coding",
    e2b: "E.i · H.1",
    plainEnglish: "Finds symptoms affirmed in free-text (skipping negated ones like “no difficulty breathing”) that are missing from the coded adverse-event list.",
    whyItMatters: "Automated safety-signal dashboards only count coded terms — uncoded symptoms disappear from statistical tracking.",
    example: "Text reports “itching and rash”, only “Rash” is coded.",
  },
  C9: {
    id: "C9",
    title: "Dechallenge & Causality Consistency",
    shortTitle: "Dechallenge / Peer",
    category: "Cross-Case",
    e2b: "G.k.9.i · H.1",
    plainEnglish: "Flags improvement after stopping a drug when dechallenge is “unknown”, unrecorded competing history/conmeds, and divergence from similar cases.",
    whyItMatters: "Reviewers normally look at one case at a time — missing risk factors or peer comparisons weaken scientific consistency.",
    example: "“Much improved after stop”, yet dechallenge field is “unknown”.",
  },
  C10: {
    id: "C10",
    title: "Invalid Label Version / Date",
    shortTitle: "Label Version Date",
    category: "Cross-Case",
    e2b: "E.i · Ref Label",
    plainEnglish: "Checks whether the cited reference label was actually effective in that jurisdiction on the assessment date (never penalizing valid EU vs US differences).",
    whyItMatters: "Using a future or expired label flips whether a reaction is judged “Expected” vs “Unexpected” for regulators.",
    example: "Assessed 24 Jun 2025 using label v3.0 effective 01 Jul 2025.",
  },
  C11: {
    id: "C11",
    title: "Regimen / Indication Outside Label",
    shortTitle: "Label Dose / Use",
    category: "Dosing",
    e2b: "G.k.4 · G.k.7",
    plainEnglish: "Compares daily dose (including compound prose like “1,000 mg TID plus 500 mg at night”) and indication against the effective reference label.",
    whyItMatters: "Flags potential overdose or off-label use that changes how an adverse event should be interpreted.",
    example: "3,500 mg/day exceeds 3,000 mg max; indication “weight loss” off-label.",
  },
  C12: {
    id: "C12",
    title: "Incomplete Follow-Up Propagation",
    shortTitle: "Partial Follow-Up",
    category: "Traceability",
    e2b: "C.1.5 · Follow-ups",
    plainEnglish: "Extracts every new fact from follow-up emails (stop date, dose change, interacting drug, narrative status) and checks how many actually made it into the case.",
    whyItMatters: "Saving one updated field satisfies version checks while silently leaving other critical follow-up facts behind.",
    example: "Email had 4 new facts; only outcome was updated in v2.",
  },
  C13: {
    id: "C13",
    title: "Patient Demographic Conflict",
    shortTitle: "Age / Demo Conflict",
    category: "Traceability",
    e2b: "D.2 · Follow-ups",
    plainEnglish: "Spots conflicting patient ages across versions and automatically flags classic adjacent-digit swaps like 54 ↔ 45.",
    whyItMatters: "Pediatric vs adult vs elderly bands directly alter drug dosing expectations and safety risk.",
    example: "Database keeps 54 years; follow-up clarifies 45 years.",
  },
  C14: {
    id: "C14",
    title: "Potential Duplicate / Related Case",
    shortTitle: "Duplicate Link",
    category: "Cross-Case",
    e2b: "C.1.1 · D.2 · E.i",
    plainEnglish: "Compares drug core tokens, event similarity (UK/US spelling tolerant), onset window, jurisdiction, sex, and age to surface likely duplicate reports.",
    whyItMatters: "Double-counting the same patient artificially inflates safety signals during population monitoring.",
    example: "DUP-001A (est. age 60, Diarrhoea) ↔ DUP-001B (62, Diarrhea).",
  },
  C15: {
    id: "C15",
    title: "Unsupported Narrative Assertion",
    shortTitle: "Source Traceability",
    category: "Traceability",
    e2b: "H.1 · Sources",
    plainEnglish: "Catches polished claims like “no relevant medical history” when no source supports it — or when an attachment mentions a condition omitted from history.",
    whyItMatters: "Unverified negative statements can hide competing medical explanations during safety assessments.",
    example: "Narrative says “no relevant history”; lab note mentions CKD.",
  },
};

export const TAG_META: Record<string, { label: string; tip: string }> = {
  possible_ocr_zero_shift: {
    label: "Possible 10× OCR / Zero Shift",
    tip: "Values differ by an exact factor of 10× or 100× — commonly caused by a dropped/extra zero or OCR reading error.",
  },
  possible_digit_transposition: {
    label: "Possible Digit Swap",
    tip: "Two adjacent digits appear swapped (e.g., 54 ↔ 45 or 12 ↔ 21) — classic human keystroke typo.",
  },
  partial_date: {
    label: "Partial Date",
    tip: "The text date lacked a year (e.g., “12 May”); the engine inferred it from the structured onset date for comparison.",
  },
  ambiguous_dmy_mdy: {
    label: "DMY / MDY Ambiguous",
    tip: "Both numbers are ≤12 (e.g., 05/06/2026), so DD/MM and MM/DD are both valid calendar dates.",
  },
  implausible_sequence: {
    label: "Impossible Sequence",
    tip: "An end date occurs strictly before a start date — verify against original documentation.",
  },
  dose_range: {
    label: "Dose Range",
    tip: "Source states a range (e.g., 10–20 mg); verify which dose was actually administered.",
  },
  regimen_change_possible: {
    label: "Possible Regimen Change",
    tip: "Differing frequencies could reflect a legitimate dose titration over time rather than an error.",
  },
  ed_vs_inpatient_ambiguity: {
    label: "ED vs Inpatient",
    tip: "Emergency Department visits do not always count as inpatient hospitalisations — confirm admission status.",
  },
  potential_later_followup: {
    label: "Check Later Follow-Up",
    tip: "A newer follow-up document might supersede this status; source text is evidence, not automatic authority.",
  },
  version_propagation_gap: {
    label: "Version Sync Gap",
    tip: "A correction made in one structured field was not carried through to narrative or assessment sections.",
  },
  coding_guidance_dependent: {
    label: "Coding Judgment",
    tip: "Whether to add a separate term depends on applicable MedDRA coding rules — review before changing.",
  },
  competing_factor_possible: {
    label: "Competing Risk Factor",
    tip: "Another condition or concomitant medication may explain the event and justify a different causality rating.",
  },
  cross_case_divergence: {
    label: "Differs From Peer Case",
    tip: "A similar product–event case in this batch reached a different causality conclusion.",
  },
  label_effective_window_mismatch: {
    label: "Outside Label Dates",
    tip: "The cited label version was not yet active (or was already retired) on the case assessment date.",
  },
  jurisdiction_matched: {
    label: "Same Jurisdiction",
    tip: "Compared strictly within the same regulatory region so legitimate EU vs US differences are never penalized.",
  },
  possible_off_label_use: {
    label: "Possible Off-Label / Overdose",
    tip: "Could be valid clinician off-label prescribing, a dose titration, or a prefilled default indication error.",
  },
  partial_followup_propagation: {
    label: "Follow-Up Partially Applied",
    tip: "Only some facts extracted from a follow-up message appear in the updated case version.",
  },
  fuzzy_match: {
    label: "Fuzzy Similarity Match",
    tip: "Records matched via weighted similarity across product, event, dates, jurisdiction, sex, and age.",
  },
  unsupported_assertion: {
    label: "Unsupported Claim",
    tip: "The narrative states a negative claim that lacks matching evidence in the attached source records.",
  },
  source_contradiction: {
    label: "Contradicted by Source",
    tip: "An attached source document mentions a medical fact that directly contradicts the narrative statement.",
  },
  missing_source_support: {
    label: "No Source Attached",
    tip: "No attached document addresses this claim — verify whether an unlinked record exists.",
  },
};

export const STATUS_META = {
  HOLD_BEFORE_LOCK: {
    label: "Hold Before Lock",
    short: "Hold",
    tip: "A CRITICAL conflict (risk ≥ 80) was found. A qualified reviewer should check the evidence before locking and submitting this case.",
  },
  REVIEW_RECOMMENDED: {
    label: "Review Recommended",
    short: "Review",
    tip: "One or more Medium/High findings (risk 35–79) warrant human verification before case lock.",
  },
  READY_TO_LOCK: {
    label: "Ready to Lock",
    short: "Ready",
    tip: "Zero consistency conflicts detected across all 15 checks. Normal lock workflow can proceed.",
  },
};

export const METRIC_META = {
  ms_per_case: {
    title: "Processing Speed (ms/case)",
    tip: "Average time SafetyLens takes to analyze one complete ICSR (all 15 checks). At ~3 ms/case, it scans ~300+ cases per second without slowing down a safety database.",
  },
  clean_fpr: {
    title: "False Positive Rate (FPR)",
    tip: "Percentage of clean or hard-negative test cases wrongly flagged. 0.0% means zero false alarms on clean baselines, negated hospitalisations, and valid EU/US variations.",
  },
  precision: {
    title: "Precision (Low Noise)",
    analogy: "Out of every alarm raised, how many were real issues?",
    tip: "TP / (TP + FP). Higher precision means fewer false alarms and less reviewer fatigue.",
  },
  recall: {
    title: "Recall (Safety Coverage)",
    analogy: "Out of all real issues present, how many did we catch?",
    tip: "TP / (TP + FN). High recall matters most in drug safety so serious errors don't slip past.",
  },
  f1: {
    title: "F1 Score (Balanced)",
    analogy: "Single score balancing Precision & Recall equally.",
    tip: "Harmonic mean of Precision and Recall (0.00 to 1.00).",
  },
  f2: {
    title: "F2 Score (Safety-Weighted)",
    analogy: "Rewards catching real bugs 2× more than avoiding extra alerts.",
    tip: "Used in pharmacovigilance because missing a hospitalisation flag is costlier than checking an extra alert.",
  },
  completeness: {
    title: "Completeness Score (0–1)",
    tip: "vigiGrade-inspired score measuring whether key structured fields (onset, age, sex, indication, outcome, dose, narrative) are filled in. ≥0.80 = Well Documented.",
  },
  consistency: {
    title: "Consistency Score (0–100)",
    tip: "Measures whether the case agrees with itself across structured fields, narrative, sources, labels, and peers. Notice a case can score 1.00 on Completeness yet 3/100 on Consistency!",
  },
};

export interface TourStep {
  tab: "overview" | "queue" | "analyzer" | "cases" | "health";
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  actionLabel: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    tab: "overview",
    eyebrow: "Step 1 of 6 · Welcome to Pharmacovigilance",
    title: "What is an ICSR — and why does SafetyLens exist?",
    body: "An Individual Case Safety Report (ICSR) is a safety report of a suspected medicine side effect — part structured database checkboxes, part written doctor/patient story, plus attached letters and follow-ups.",
    bullets: [
      "Standard checks only verify format (e.g., “Is the dose field filled in?”) — both 5 mg and 50 mg pass!",
      "SafetyLens reads all parts together BEFORE a case is locked, flagging hidden contradictions without editing data.",
      "Click any (i) info icon anywhere in the platform for instant plain-English explanations.",
    ],
    actionLabel: "Explore 3D Universe",
  },
  {
    tab: "overview",
    eyebrow: "Step 2 of 6 · Spatial Intelligence",
    title: "Reading the 3D Case Risk Universe",
    body: "Every floating 3D node is one ICSR positioned across three axes at once — drag to rotate, scroll to zoom, and click any node to open its full evidence dossier.",
    bullets: [
      "Right side (Completeness ≥ 0.80) = all required fields filled in.",
      "Crimson octahedron nodes inside the danger slab = “Complete but Inconsistent” — cases that fool normal validation!",
      "Curved arcs connect related cases (duplicate pairs, label mismatches, and peer causality comparisons).",
    ],
    actionLabel: "Go to Review Queue",
  },
  {
    tab: "queue",
    eyebrow: "Step 3 of 6 · Explainable Triage",
    title: "Inside the Five-Part Review Queue",
    body: "SafetyLens never says “FIX THIS ERROR.” Instead, every finding is a calm, traceable 5-part briefing built for a qualified human reviewer to judge.",
    bullets: [
      "Toggle between Expanded Cards and Compact Split-Inbox for rapid triage (supports J/K/C/D/F shortcuts).",
      "Add an optional reviewer note, then click Confirm, Dismiss, or Needs Follow-Up — saved directly to JSONL.",
      "Click “Inspect Side-by-Side” on any card to compare database fields against exact quoted documents.",
    ],
    actionLabel: "Try Live Analyzer",
  },
  {
    tab: "analyzer",
    eyebrow: "Step 4 of 6 · Hands-On Sandbox",
    title: "Test Any Case Live (No Coding Needed!)",
    body: "Want to see SafetyLens react in milliseconds? Use either the Visual Guided Form Builder (sliders & dropdowns!) or drop any JSON / ICH E2B(R3) XML file.",
    bullets: [
      "Flip Hospitalisation to “False” or change Strength from 5 mg to 50 mg and watch the 3D Risk Beacon react.",
      "Click “Load Sample E2B(R3) XML” to test a real healthcare-standard XML report instantly.",
      "Download the analyzed report or switch tabs anytime.",
    ],
    actionLabel: "Browse Cases Directory",
  },
  {
    tab: "cases",
    eyebrow: "Step 5 of 6 · Full Case Audit",
    title: "Visual Cases Directory & Evidence Drawer",
    body: "Switch between rich visual Portfolio Cards (showing Completeness bars & radial Consistency rings) and a sortable Table View across every case in your batch.",
    bullets: [
      "Filter by Hold Before Lock, Review Recommended, Ready to Lock, or Jurisdiction (EU/US).",
      "Click any case to open the slide-over inspector with chronological timelines and highlighted quotes.",
    ],
    actionLabel: "See Rule Health & Eval",
  },
  {
    tab: "health",
    eyebrow: "Step 6 of 6 · Trust & Continuous Improvement",
    title: "Rule Health, Stress Tests & Data Exports",
    body: "SafetyLens measures its own honesty. Reviewer Confirm/Dismiss decisions continuously score each rule, and adversarial stress tests expose real-world limits like OCR typos.",
    bullets: [
      "Use the Data Hub (sidebar) to export Findings as CSV (Excel/Sheets) or JSON (pipelines/scripts).",
      "Run the Live Stress Test to compare clean baselines against spelling swaps, paraphrases, and OCR noise.",
      "You're ready! Close this tour anytime and reopen it via “Guided Tour” in the top bar.",
    ],
    actionLabel: "Start Using SafetyLens",
  },
];

export const FORM_PRESETS = [
  {
    id: "strength_ocr",
    label: "10× Strength Typo (C1)",
    desc: "50 mg field vs 5 mg tablet in source",
    data: {
      case_id: "DEMO-STR-01",
      product: "Product A",
      strength: "50 mg",
      dose_per_intake: "50 mg",
      frequency_text: "once daily",
      daily_dose: "50 mg",
      indication: "generalised anxiety disorder",
      event: "Agitation",
      onset_date: "2026-03-09",
      start_date: "2026-03-02",
      hosp_flag: false,
      outcome: "unknown",
      narrative: "Patient started one 5 mg Product A tablet each morning on 02 Mar 2026. Agitation began on 09 Mar 2026.",
      source_text: "Follow-up letter: Takes one 5 mg Product A tablet each morning since 02 Mar 2026.",
    },
  },
  {
    id: "hosp_outcome",
    label: "Hospitalised & Ongoing (C5/C6)",
    desc: "Unchecked seriousness & wrong outcome",
    data: {
      case_id: "DEMO-SER-02",
      product: "Product C",
      strength: "10 mg",
      dose_per_intake: "10 mg",
      frequency_text: "once daily",
      daily_dose: "10 mg",
      indication: "hypertension",
      event: "Angioedema",
      onset_date: "2026-04-03",
      start_date: "2026-03-13",
      hosp_flag: false,
      outcome: "recovered",
      narrative: "Patient was hospitalised for 2 days with angioedema. On discharge, swelling was reduced but not fully resolved.",
      source_text: "Discharge summary: Admitted via emergency department with lip swelling; not fully resolved at discharge.",
    },
  },
  {
    id: "negated_clean",
    label: "Negated Admission (Clean)",
    desc: "Tests smart negation — 0 false alarms",
    data: {
      case_id: "DEMO-NEG-03",
      product: "Product Z",
      strength: "20 mg",
      dose_per_intake: "20 mg",
      frequency_text: "once daily",
      daily_dose: "20 mg",
      indication: "migraine",
      event: "Rash",
      onset_date: "2026-05-05",
      start_date: "2026-05-01",
      hosp_flag: false,
      outcome: "recovered",
      narrative: "Patient took Product Z 20 mg once daily starting 01 May 2026. Mild rash on 05 May 2026. No hospitalisation was required; symptoms resolved.",
      source_text: "Clinic note: Prior hospitalisation in 2019 for appendicitis. Hospitalisation was ruled out for this event.",
    },
  },
  {
    id: "freq_math",
    label: "Frequency & Dose Math (C3/C4)",
    desc: "BID wording vs once daily field",
    data: {
      case_id: "DEMO-DOS-04",
      product: "Product E",
      strength: "5 mg",
      dose_per_intake: "5 mg",
      frequency_text: "once daily",
      daily_dose: "15 mg",
      indication: "atrial fibrillation",
      event: "Haematuria",
      onset_date: "2026-05-30",
      start_date: "2026-05-10",
      hosp_flag: false,
      outcome: "unknown",
      narrative: "Patient took Product E 5 mg tablets twice daily starting 10 May 2026. Blood in urine on 30 May 2026.",
      source_text: "Prescription label: Product E 5 mg tablets, take one tablet twice daily.",
    },
  },
];
