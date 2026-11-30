---
title: Change Impact Estimator
n: 76
family: plan
maturity: emg
axes: [decision, context]
intent: For each requested change, an agent estimates value, cost, schedule and risk, so the business decides with numbers.
aka: change cost preview, scope-change estimate, change impact report
status: full

problem: >-
  Business stakeholders request changes mid-project, often after seeing working software. Teams
  in short agile cycles can't run a formal change board, and saying no isn't their call. So
  changes are absorbed silently: dates slip, quality drops, or a half-built feature is thrown
  away, and nobody who asked for the change ever saw what it cost.
forces:
  - Changes are often valuable; blocking them is the wrong goal.
  - Estimating every change by hand takes engineering time.
  - Rough estimates can be mistaken for promises.
  - The person asking rarely sees the knock-on effects.

solution: >-
  When a change is requested, an agent reads the request, the current plan and the codebase, and
  produces a one-page impact note: what changes in the code, which work already done is lost,
  extra effort as a range, the effect on the next delivery date, the risk of defects (higher for
  shared or poorly tested areas), and what else this would push out. An engineer checks the note
  in a few minutes and adjusts it. The note goes to whoever asked, together with the options:
  do it now, do it after the current release, or do a smaller version. The decision and its
  reason are recorded, so later slips have a visible cause.

diagram: change-impact-estimator
diagram_caption: The change isn't blocked; its cost is made visible to the person who can decide.

use_when:
  - Frequent scope changes during delivery
  - Short cycles where a formal change board won't work
  - Stakeholders who don't see the cost of changes
  - Agents that can read the codebase and the current plan
avoid_when:
  - Trivial changes; just do them
  - Fixed-price contracts that need formal change control
  - Teams where nobody reads or acts on the estimates

tradeoffs:
  latency:     { score: 2, note: "Minutes of agent time plus a quick engineer check" }
  cost:        { score: 1, note: "One agent run per change request" }
  complexity:  { score: 2, note: "A note template and a place to record decisions" }
  reliability: { score: 3, note: "Rough ranges; better than invisible cost" }
gains:
  - Business decisions on changes are made with their cost in view
  - Fewer silent date slips and less thrown-away work
  - A record that explains why plans changed
costs:
  - Estimates are rough and can be over-trusted
  - Adds a step to every change request
  - Needs someone on the business side who will choose

example:
  scenario: Halfway through a two-week build, a partner asks Linkwatch to keep the old upload screen instead of the new one.
  steps:
    - who: Agent
      what: "Reads the request, the plan and the code. Estimate: 4–6 extra days, because the old screen must be wired to the new upload service. About 3 days of finished UI work would be discarded."
    - who: Risk
      what: "Medium risk of defects: the old screen has no automated tests. The release moves from the 12th to about the 19th."
    - who: Engineer
      what: "Checks the note in 10 minutes and adds a cheaper option: keep the old screen only for this one partner."
    - who: Business
      what: "The product owner sees all three options and picks the per-partner version: 1.5 extra days, release on the 14th."
    - who: Record
      what: "The decision and its reason are logged. In the next review, the two-day slip has a clear, agreed cause."

failures:
  - failure: Estimates read as promises
    symptom: Stakeholders hold the team to the low end of a range
    fix: Always give ranges and state the main uncertainty
  - failure: Unchecked agent estimates
    symptom: Notes miss obvious dependencies
    fix: An engineer reviews every note before it is sent
  - failure: Gatekeeping by stealth
    symptom: Notes written to discourage every change
    fix: Always offer options, including a smaller version
  - failure: Decisions not recorded
    symptom: Slips later blamed on the team
    fix: Log each decision and its reason with the plan

related:
  - { type: Combines with, pattern: requirement-interrogator }
  - { type: Combines with, pattern: decision-records-for-agents }
  - { type: Feeds, pattern: delivery-dividend-metrics }
  - { type: Combines with, pattern: small-change-budget }
  - { type: Analog of, pattern: budget-aware-planning }
---
