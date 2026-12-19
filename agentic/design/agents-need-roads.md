# AI Agents Won't Pay Off Until You Build the Roads

Author: Vikas Goyal
Source: https://vikasgoyal.github.io/agentic/design/agents-need-roads.html
Published: 2026-12-14
Updated: 2026-12-14
Type: Perspective (Agentic AI / Work design and human-AI collaboration), 6 min read
Tags: agentic AI, AI agents, work redesign, human-AI collaboration, managing agents, AI ROI, AI strategy
Audience: enterprise leaders, technical decision makers, AI practitioners

Key claims:
- The gap between individual enthusiasm for AI and organizational disappointment shows the problem is how work is structured, not the technology.
- Like cars (roads, rules, licensed drivers) and electrification (redesigned factory floors), AI creates value only once complementary investments are made.
- Agents need more organizational change than earlier technologies because they make judgments and pursue goals rather than execute predetermined processes.
- Four complements matter most: goal-based workflows, redrawn roles and handoffs, agent management as a real job, and learning loops with governance.
- Managing an agent is real work (onboarding, coaching, correction, review, calibration); a business case that assumes agents are free after deployment is wrong.

Recommended actions:
- Redesign one workflow end to end instead of running ten pilots.
- Give every agent a named manager with budgeted time and an onboarding packet; treat the first 90 days like a new hire's.
- Build the feedback loop (log corrections, turn them into evaluation cases, review on a cadence) before scaling.
- Measure workflow outcomes (cycle time, quality, cost per case), not agent usage or agents deployed.

*People love their AI tools. Companies are cutting AI budgets. That gap isn't a technology problem. It's a missing-complements problem, and leaders can fix it.*

Vikas Goyal · December 14, 2026 · 6 min read

> **Bottom line:** AI's disappointing returns are an organizational problem, not a technology problem. Cars needed roads, rules and trained drivers before they changed anything; agents need redesigned workflows, roles, handoffs and real management. Stop funding agents bolted onto old processes, and fund the complements that let them create value.

## The disappointment is predictable, and the model isn't the cause

AI is billed as the most transformational technology of our lifetimes, yet many leadership teams are now asking hard questions about its bottom-line value. Pilots stall. Budgets get trimmed. Steering committees want to know where the savings went.

Ask the same executives how they use AI personally and the tone flips. They draft with it, research with it, think out loud with it, and say they would not go back. The technology clearly works for individuals. So why does it disappoint organizations?

Because an individual quietly redesigns their own work around the tool, and an organization usually doesn't. Most enterprise deployments drop an agent into a process built for people and deterministic software, then expect the old process to run faster. It rarely does. The symptoms are familiar:

- **Double work.** People re-check the agent's output line by line, because nothing in the process tells them when they can trust it.
- **Unchanged handoffs.** The agent saves an hour inside one step, while the case still waits days in queues between six others.
- **No owner.** Nobody is accountable for how well the agent performs, so mistakes surface late and nobody learns from them.

None of this is new. Factories that swapped a steam engine for one large electric motor saw little gain; the payoff came when they redesigned the floor around a motor per machine. Companies that digitized paper processes as-is saw small returns, while those that reimagined the process captured most of the value.

## Cars needed roads. Agents need complements.

When cars were invented, there were no paved roads, fuel stations, headlights, seatbelts, driver's licenses or traffic lights. The machine alone created little value. Cars became transformational only after society built the complements around them: infrastructure, rules, skills and, eventually, new ways of living and working.

**Diagram (described):** A grid maps the complements for cars then and AI agents now across five columns. Technology: engine and chassis / models and agents. Infrastructure: paved roads, fuel stations / data access, tools, identity. Rules: licenses, traffic lights, seatbelts / guardrails, escalation, audit. Skills: driving lessons, mechanics / onboarding, review, calibration. Redesigned work: suburbs, trucking, supply chains / goal-based workflows, roles, handoffs. Most budgets go to the first column. A bar beneath shows value rising from little (technology alone) to transformational (all complements in place).

Agents demand even more organizational change than earlier technologies. Conventional software executes a predetermined process. Agents make judgments, pursue goals without a fixed script, adapt, and increasingly work with other agents. In drug discovery, for example, an agent can shift a scientist's work from running a defined protocol to pursuing a goal such as "find molecules with this property." That changes the job, not just its speed. Bolting a goal-seeking system onto a step-by-step process wastes most of what makes it useful.

Four complements matter most:

- **Workflows built around goals.** Redesign the process around the outcome and its exceptions, not around the steps people used to perform.
- **Roles and handoffs redrawn.** Decide explicitly where human judgment sits, what the agent owns, and when it must escalate.
- **Management as a real job.** Like a new colleague, an agent needs onboarding, coaching, correction, regular review and ongoing calibration. Someone must own that, with time budgeted for it.
- **Learning loops and governance.** Humans and agents both make mistakes. You need real-time feedback to spot them, fix them and learn from them, with governance that can see it happening.

If a business case assumes an agent costs nothing once deployed, the business case is wrong. Managing an agent is work, and that work is where the value is earned.

## Same agent, two operating models: bolted on versus redesigned

Consider an illustrative case: onboarding new business customers at a commercial bank. Today a case takes about eleven days and passes through six handoffs. Analysts spend most of their time chasing missing documents. Two teams deploy the same agent.

### Team A bolts the agent on

The agent summarizes customer documents at step three. Everything else stays the same.

- Analysts re-verify every summary, because no one defined when it can be trusted.
- Document chasing is still manual, and cases still wait in the same queues.
- Errors surface weeks later in quality review. Nobody owns the fix.

Cycle time drops from eleven days to ten. The CFO asks where the value is, and the program lands on the list of AI budgets to cut.

### Team B redesigns the work

They give the agent a goal: a complete, verified file ready for a decision.

- The agent requests missing documents from the customer directly, cross-checks registries and flags risks.
- Analysts become case owners who handle flagged and high-risk cases only. The handoffs between them disappear.
- A senior analyst becomes the agent lead, spending part of each week reviewing a sample, tuning instructions and owning escalation rules.
- Every analyst override is logged and becomes a test case. Compliance joins a monthly calibration review.

Clean cases close in about three days. Analysts spend their time on judgment, not paperwork.

Same model, same agent, very different results. Team A bought a car and drove it on dirt tracks. Team B built the roads, the rules and the driver training, and redesigned the trip.

Notice the new role in Team B. The agent lead didn't exist before, and the job is part supervisor, part coach and part quality engineer. That's the pattern history keeps repeating: transformational technologies remove some tasks and create roles nobody planned for.

The trade-off is real. Team B was slower to start: redesigning the process took weeks of work with operations and compliance before the agent did anything useful, and it cost political capital to change six teams' handoffs. Team A's speed bought a ten percent improvement and a budget review. Team B's patience bought a different business.

*Figures are illustrative, chosen to show the shape of the difference rather than a benchmark.*

## Three moves for this quarter

1. **Redesign one workflow end to end instead of running ten pilots.** Pick a process with a measurable outcome. Start from the goal, map every handoff, and remove the steps that only existed to move information between people.
2. **Give every agent a manager.** Name an owner, budget their time, and write an onboarding packet: context, policies, examples of good work and escalation rules. Treat the first 90 days the way you would for a new hire.
3. **Build the feedback loop before you scale.** Log every human correction, turn corrections into evaluation cases, and review them on a fixed cadence with the business and risk owners. Scale only what the loop shows is working.

Then measure the workflow, not the agent. Cycle time, quality and cost per case tell you whether the complements are in place. Usage counts and agents deployed do not.

> Within a decade, agents will deliver what's promised: personalized service, faster discovery, proactive care, learning tailored to each person. The companies that get there first won't have better models. They'll have built the roads.

## Related reading

- [Stop Counting Agents. Start Proving Outcomes.](https://vikasgoyal.github.io/agentic/observe/stop-counting-agents.html)
- [The Agentic Advantage: How AI Agents Transform Knowledge Work](https://vikasgoyal.github.io/agentic/agneticadvantage.html)
- [Working with AI: Delegation or Collaboration](https://vikasgoyal.github.io/ecp/ai-delegation-vs-collaboration.html)
- [Runtime Governance: 10 Policies No Agent Should Reach Production Without](https://vikasgoyal.github.io/agentic/observe/runtime-governance.html)
