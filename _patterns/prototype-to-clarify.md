---
title: Prototype-to-Clarify
n: 77
family: plan
maturity: emg
axes: [decision, coordination]
intent: Turn a rough requirement into a working prototype fast, and use it to get stakeholders' decisions.
aka: clickable requirement, show-don't-ask, demo-driven requirements
status: full

problem: >-
  Many business stakeholders can't say what they want until they see it. Written requirements
  and question lists get vague answers, and real decisions arrive only after a feature is built,
  which forces rework. Coding agents can now produce a working prototype in hours, but teams
  still often wait for written answers before building anything.
forces:
  - People react to software better than to documents.
  - A prototype can be mistaken for the finished product.
  - Fast prototypes still take time to review with stakeholders.
  - Feedback on look and feel can crowd out decisions on rules and data.

solution: >-
  When a requirement is unclear, have an agent build a thin, working prototype from what can be
  inferred: the main screens and happy path, using realistic sample data rather than real
  systems. Mark every assumption on the screen itself, for example "assumed: duplicates are
  rejected", so the review is about decisions, not polish. Walk stakeholders through it in a short
  session, record each decision they make, and turn the decisions into the spec. Then delete the
  prototype or keep it only as reference, and build the real feature from the spec. Repeat if the
  first round leaves major questions open.

diagram: prototype-to-clarify
diagram_caption: The prototype is a question asked in working software; its output is decisions, not code to ship.

use_when:
  - Stakeholders struggle to specify user experience in writing
  - Requirements are partial and decisions are slow
  - Agents can build a realistic prototype in hours
  - Teams already work in a build-show-adjust rhythm
avoid_when:
  - Back-end or data changes with no user-facing behaviour to show
  - Rules that must be decided by policy, not preference
  - Stakeholders who will treat the prototype as nearly done

tradeoffs:
  latency:     { score: 2, note: "Hours to build, plus a review session" }
  cost:        { score: 2, note: "Agent time for code that is mostly thrown away" }
  complexity:  { score: 2, note: "Sample data and marked assumptions" }
  reliability: { score: 4, note: "Decisions made on what people actually see" }
gains:
  - Faster, more concrete business decisions
  - Less rework from requirements that changed after build
  - Hidden assumptions become visible and get decided
costs:
  - Prototype mistaken for the real product
  - Review sessions drift into cosmetic feedback
  - Thrown-away code, which some teams find hard to accept

example:
  scenario: Linkwatch is asked for "a partner dashboard", with no further detail.
  steps:
    - who: Agent
      what: "Builds a clickable prototype in 3 hours: list of links, health status, a weekly summary, using 200 sample links."
    - who: Assumptions
      what: "Five assumptions are shown on screen, such as \"assumed: partners see only their own links\" and \"assumed: weekly email, not daily\"."
    - who: Review
      what: "A 30-minute session with two partners. They confirm 3 assumptions, change 2, and ask for an export button the requirement never mentioned."
    - who: Spec
      what: "The 6 decisions go into the spec. The prototype is deleted."
    - who: Build
      what: "The real dashboard ships in 6 days. The partner accepts it with one cosmetic change, against three rounds of rework on the previous dashboard."

failures:
  - failure: Prototype shipped
    symptom: Throwaway code ends up in production
    fix: Rebuild from the spec; delete or archive the prototype
  - failure: Polish feedback only
    symptom: Session spent on colours, not rules
    fix: Show assumptions on screen and walk through them first
  - failure: Expectations set too high
    symptom: Stakeholders expect delivery tomorrow
    fix: Say up front that it is a question, not a release
  - failure: Decisions lost
    symptom: The same debates return during build
    fix: Record every decision into the spec in the session

related:
  - { type: Combines with, pattern: requirement-interrogator }
  - { type: Analog of, pattern: spike-and-compare }
  - { type: Next step, pattern: spec-driven-development }
  - { type: Combines with, pattern: thin-slice-mvps }
  - { type: Combines with, pattern: generative-ui }
---
