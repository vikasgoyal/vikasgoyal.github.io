# Stop Counting Agents. Start Proving Outcomes.

Author: Vikas Goyal
Source: https://vikasgoyal.github.io/agentic/observe/stop-counting-agents.html
Published: 2026-12-14
Updated: 2026-12-14
Type: Perspective (Agentic AI / Evaluation and governance), 6 min read
Tags: agentic AI, AI agents, evaluation, governance, monitoring, production readiness, AI strategy
Audience: enterprise leaders, technical decision makers, AI practitioners

Key claims:
- Building agents is no longer a differentiator; a differentiator everyone owns is a differentiator for no one.
- Each degree of autonomy enlarges the behavior space and raises the burden of proof before an agent can be trusted.
- Effort saved in prototyping is deferred, not eliminated; it comes due at production readiness.
- Evaluation becomes open-ended, monitoring becomes supervision, governance becomes underwriting.
- Competitive advantage comes from taking AI to production and scaling it with outcomes you can prove.

Recommended actions:
- Triage the agent portfolio; carve out work a conventional algorithm can do and pause agents without a written definition of correct.
- Require a proof plan (evaluation set, monitoring signals, accountable owner, allowed actions) before funding a build.
- Build shared trust infrastructure (eval harnesses, tracing, policy enforcement, incident review) once.
- Report production ratio, time to trust and one proven outcome per agent instead of agents built.

*Agents are cheap to build and expensive to trust. Advantage now belongs to whoever can take them to production and prove the outcomes.*

Vikas Goyal · December 14, 2026 · 6 min read

> **Bottom line:** Frontier models give everyone the same intelligence at the same price, so the number of agents you build is no advantage. Autonomy raises the burden of proof, and the effort skipped in prototyping comes due in production. Fund evaluation, monitoring, governance and reliability before you fund the next agent.

## Building agents stopped being a differentiator

With frontier models, every company gets the same intelligence, at the same price, on the same day. A concept discussed in the morning can be a working demo by the afternoon, with less code, fewer specifications and far less human effort.

That is real progress, and it has produced a predictable reflex. Teams now reach for an agent for every problem, including ones a conventional algorithm would solve better: deterministic matching, routing rules, threshold checks, scheduled reconciliations. Agent counts become a proxy for AI maturity in steering-committee decks. Twenty agents in a quarter sounds like momentum.

Ask a different question and the picture changes: how many of those agents run in production, on real transactions, with an owner who can say how well they perform? That number is usually much smaller. The rest sit in a pilot queue, waiting on a risk review that never quite concludes.

A differentiator everyone owns is a differentiator for no one. If a competitor can rebuild your demo in an afternoon with the same model, the demo was never the moat.

## Every degree of autonomy raises the burden of proof

Here is the hidden cost. A more autonomous agent has a larger space of possible behaviors, and a larger behavior space means more to prove before anyone can trust it. The effort saved during prototyping is deferred, not eliminated. It comes due when the agent is prepared for production.

**Diagram (described):** A chart plots effort against autonomy across four levels: conventional algorithm, LLM step in a workflow, tool-using agent and open-ended agent. Cost to build stays low and flat across all four. Cost to prove (evaluation, monitoring, governance) rises steeply. The widening gap between the two lines is the deferred cost that comes due in production. Frontier models flattened the cost to build; they did nothing to the cost to prove.

Three disciplines change character as autonomy rises:

- **Evaluation becomes open-ended.** A function that extracts a date can be tested against a fixed answer key. An agent that decides which tools to call, in what order, against which data, cannot. You need scenario suites, judged outcomes and adversarial cases, and you are never fully done.
- **Monitoring becomes supervision.** You are no longer checking whether an output is well formed. You are watching a decision-maker: what it chose, why, and whether its judgment is drifting.
- **Governance becomes underwriting.** Signing off on a specification says "this does what we wrote." Approving an autonomous agent says "we accept the range of things this could do." That is a much bigger commitment, and risk committees know it.

The more autonomous the agent, the harder it is to prove predictable outcomes. Unprovable systems don't scale, don't pass risk committees and don't reach customers. What looks cheap to build becomes expensive to trust.

Autonomy is not a single dial, either. An agent can have wide freedom over decisions and narrow freedom over actions, or rich context with strict verification. Treating each degree of freedom as a deliberate design choice, not a default, is the most direct way to shrink what you have to prove.

## Same problem, two teams: one demo, one deployment

Consider an illustrative case: invoice exceptions in accounts payable. Invoices that don't match their purchase order and goods receipt pile up and delay vendor payments. Two teams take it on.

### Team A builds the autonomous agent

In two days they demo an agent that reads the exception, queries the ERP, emails the vendor, adjusts the purchase order and releases payment. The room is impressed. Then production readiness begins:

- What does "correct" mean for a resolved exception? No one wrote it down, so there is no test set.
- The agent can release payments. What is the largest amount it could release in error? No one can bound it.
- If it emails a vendor the wrong figure, who notices, and how fast?

Four months later the agent is still in pilot. The risk committee hasn't said no. It has asked for evidence the team cannot produce.

### Team B starts from the proof

They begin by asking which parts of the problem need an agent at all.

- Price and quantity tolerance checks go to a conventional three-way-match rule: deterministic, cheap and already trusted. It clears the bulk of exceptions.
- The agent handles only the ambiguous remainder, with narrow freedom: it investigates and drafts a vendor query and a recommended resolution. A person approves every payment.
- Before building, they label a few hundred historical exceptions as an evaluation set and agree pass criteria with the AP lead.
- In production they track three signals: agreement with the human approver, escalation rate and time to resolution.

Team B ships in six weeks. As evidence accumulates, they widen the agent's freedom one step at a time, for example auto-releasing small payments where agreement has stayed high.

Team A built the more impressive agent. Team B built the one that works. Only one shows up in the quarterly results.

Notice what Team B did not do. They did not use a weaker model or a smaller ambition. They spent their effort on the evidence first, granted autonomy only where the evidence supported it, and let a plain rule handle what a plain rule handles best. Their agent will end up more autonomous than Team A's, because they can prove each step.

## Three moves for this quarter

1. **Triage your agent portfolio.** For each agent, ask two questions: could a conventional algorithm do most of this job, and can we state in writing what "correct" looks like? If the first answer is yes, carve that part out. If the second is no, pause investment until it is yes.
2. **Make a proof plan the price of a build.** No new agent gets funded without an evaluation set, named monitoring signals, an accountable owner and an explicit statement of what it is allowed to do. Expect the proof work to cost more than the build, and budget for it openly.
3. **Build trust infrastructure once.** Evaluation harnesses, tracing, policy enforcement and incident review should be shared platforms, not rebuilt for every agent. Each new agent then inherits most of its proof instead of starting from zero.

Then change the scoreboard. Stop reporting agents built. Report agents in production with outcomes you can prove, and how long it took to get them there. Three numbers are enough to start:

- **Production ratio:** agents running on real work divided by agents built.
- **Time to trust:** weeks from first demo to production approval.
- **Proven outcome:** one business metric per agent, measured against a baseline, not a demo.

A leadership team that watches these numbers will fund different work than one counting agents.

> Evaluation, monitoring, governance and reliability are the unglamorous disciplines that turn a demo into a dependable system. Everyone can build agents. The winners will be the ones who shipped.

## Related reading

- [Pre-Build Evals for AI Agents](https://vikasgoyal.github.io/agentic/prebuildevals.html)
- [Runtime Governance: 10 Policies No Agent Should Reach Production Without](https://vikasgoyal.github.io/agentic/observe/runtime-governance.html)
- [EvalOps: Operating Model, Ownership, and Evaluation Drift](https://vikasgoyal.github.io/agentic/observe/evalops-operating-model.html)
- [Business Metrics for Evals: ROI, Cost-to-Serve, and Outcome Quality](https://vikasgoyal.github.io/agentic/observe/business-metrics-evals.html)
