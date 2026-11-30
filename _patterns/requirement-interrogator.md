---
title: Requirement Interrogator
n: 75
family: plan
maturity: emg
axes: [decision, context]
intent: An agent reads a requirement and lists the missing scenarios and decisions to take to the business before coding.
aka: requirement gap finder, question-first planning, spec interrogation
status: full

problem: >-
  Coding agents build exactly what they are told, so gaps in a requirement turn into confident,
  wrong code. In many teams the slowest step isn't building at all: it is waiting weeks for the
  business to settle details nobody asked about until development was underway. The questions
  surface late, one at a time, and each one costs another round of rework.
forces:
  - Business stakeholders are busy and answer in batches.
  - Engineers can't spot every gap in someone else's domain.
  - Too many questions get ignored.
  - Some decisions can only be made once people see working software.

solution: >-
  Before planning starts, give an agent the requirement, the relevant context (existing system,
  data and its meaning, past decisions) and a checklist of what a buildable requirement must
  settle: user roles, edge cases, error paths, data rules, permissions and non-functional needs.
  The agent returns a short, ranked list of open questions. Each states why it matters, what the
  team will assume if nobody answers, and whether it blocks the work. The team removes what it
  can answer itself and sends the rest to the business as one batch. Answers go into the spec,
  and the unanswered questions with their stated assumptions become the default, so work can
  start without waiting.

diagram: requirement-interrogator
diagram_caption: Questions arrive in one ranked batch before coding, each with a default the team will use if nobody answers.

use_when:
  - Requirements arrive as short descriptions or partial documents
  - Business decisions are a known source of delay or rework
  - Agents build most of the code, so gaps turn into code quickly
  - Domain rules are complex (finance, legal, compliance)
avoid_when:
  - Small, well-understood changes
  - Exploratory work where a prototype will answer the questions faster
  - When nobody on the business side will answer; fix ownership first

tradeoffs:
  latency:     { score: 2, note: "Minutes of agent time, then one round with the business" }
  cost:        { score: 1, note: "One agent run per requirement" }
  complexity:  { score: 2, note: "A checklist and a question format" }
  reliability: { score: 4, note: "Gaps found before code, not after" }
gains:
  - Gaps surface in one batch, early, instead of one by one during build
  - Stated defaults let work start without waiting
  - Business stakeholders get specific questions, not vague requests
costs:
  - Business people may tire of question lists
  - Agent questions can miss domain subtleties
  - Answers still depend on someone deciding

example:
  scenario: "The Linkwatch team gets a one-line request: \"Let partners upload their own link lists.\""
  steps:
    - who: Agent
      what: "Reads the request, the upload code and the data model, then returns 9 questions. Three are blocking: maximum file size, what happens to duplicate links, and whether partners can see each other's lists."
    - who: Team
      what: "Answers 4 questions itself from existing behaviour, and sends the other 5 to the product owner in one message, each with a proposed default."
    - who: Business
      what: "Replies within a day, confirms 3 defaults and changes 2: duplicates are merged, not rejected, and the limit is 50,000 rows."
    - who: Build
      what: "The answers go into the spec. The agent builds against it, and the partner demo shows no surprises."
    - who: Result
      what: "The team's previous upload feature had needed 4 rounds of business questions during build; this one needed one round before it."

failures:
  - failure: Question flood
    symptom: Business ignores long lists of questions
    fix: Rank questions, cap the list, and give a default for each
  - failure: Questions the team could answer
    symptom: Stakeholders asked things the code already settles
    fix: Give the agent the existing system context; team filters first
  - failure: Answers not recorded
    symptom: The same questions come up again later
    fix: Write answers into the spec or a decision record
  - failure: Waiting for every answer
    symptom: Work stalls on non-blocking questions
    fix: Start with the stated defaults; only blocking questions wait

related:
  - { type: Next step, pattern: spec-driven-development }
  - { type: Combines with, pattern: prototype-to-clarify }
  - { type: Combines with, pattern: decision-records-for-agents }
  - { type: Combines with, pattern: plan-then-code }
  - { type: Analog of, pattern: reflection }
---
