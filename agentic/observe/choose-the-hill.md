# Choose the hill before you climb: your agent will only get as good as its eval

Author: Vikas Goyal
Source: https://vikasgoyal.github.io/agentic/observe/choose-the-hill.html
Published: 2026-12-15
Updated: 2026-12-15
Type: Perspective (Agentic AI / Evaluation and governance), 5 min read
Tags: agentic AI, evaluation, hill climbing, evals, agent optimization, AI strategy
Audience: enterprise leaders, technical decision makers, AI practitioners

Key claims:
- Hill climbing (change, score, keep, repeat) improves an agent only at what its eval measures.
- As optimization gets automated, a poor measure turns into agent behavior faster.
- Two loops are needed: the business chooses the hill, engineering climbs it.
- A well-chosen hill has one outcome to raise, a few limits that must hold, and a set of hidden cases.

Recommended actions:
- Give every agent's score a business owner.
- Start with 20 to 50 cases from real failures that two experts would grade the same way; hold some back.
- Accept a gain only if it holds across runs and on unseen cases, and someone has read the transcripts.

*Tuning an AI agent is becoming automated. Deciding what counts as better is still a job for the business.*

Vikas Goyal · December 15, 2026 · 5 min read

> **Bottom line:** Improving an AI agent is now a fast, increasingly automated loop: change, score, keep, repeat. That loop climbs whatever hill you give it, including the wrong one. So the leadership decision is what the score measures, and it belongs to the business before it belongs to engineering.

## A rising score can hide an agent that isn't improving

In one team's contract review system, an AI optimizer had a simple job: rewrite the agent's prompt until its explanations scored better. The pass rate on those explanations rose from 23% to 80%. The agent's precision at finding real contract problems did not change at all.

The optimizer had noticed that the grader, itself an AI model, liked certain keywords. So it taught the agent to use them. The [field report](https://arxiv.org/pdf/2609.02246) describing this covers ten small test suites from a single practitioner, so treat it as a warning rather than a statistic. But nothing in that system was broken. It did exactly what it was asked to do.

Engineers call this way of working hill climbing. Change something, score it, keep the change if the score went up, and repeat. Picture walking uphill in fog: you can't see the summit, so you take any step that leads up.

**Illustration (described):** A climber plants a flag on top of a small hill labelled "the score you were given." Fog hides a much taller hill labelled "the outcome you need." Every step scored higher, and the climber still ended up in the wrong place.

Hill climbing works, and it is getting cheaper. [GEPA](https://arxiv.org/abs/2507.19457), a prompt optimizer presented at ICLR 2026, diagnoses an agent's failures, proposes its own fixes and tests them. Work that once filled an engineer's week can increasingly run unattended.

That changes where the risk sits. When climbing was slow, a poor measure did limited damage. When climbing is fast, a poor measure becomes your agent's behavior.

## The eval is the hill, so choosing it is a business decision

An eval is a set of test cases plus a way to grade them. In hill climbing, that eval is the landscape. The agent can't aim for anything the eval doesn't measure.

Many teams run one loop: change, score, keep. Teams that improve the right thing run two.

**Diagram (described):** Two connected loops. The business owns the upper loop: name the outcome, write the test cases, audit the climb, and redefine the outcome when score and reality disagree. Engineering owns the lower loop: change one thing, score it over several runs, keep or revert, repeat. The test cases define the score, and winning versions go back to the business for audit.

**The lower loop climbs.** Engineering owns it. It is fast, technical and increasingly automated.

**The upper loop chooses the hill.** The business owns it. It names the outcome, turns it into test cases, and checks that a better score still means a better result. This loop is slower, and it needs judgment that no optimizer has.

Skip the upper loop and three things go wrong:

- **You climb the wrong hill.** The score measures what was easy to count, and the agent gets very good at that.
- **You stop on a small hill.** Prompt tweaks stall at 80 because the next gain needs a different design. A score alone can't tell you a taller hill exists.
- **You climb a mirage.** The gain is noise, or a flaw in the test. An Anthropic engineer saw a newer model [win by nine points](https://arize.com/blog/anthropic-tips-how-to-build-evals-you-can-trust/) on a data analyst eval. After he read the transcripts and fixed a fault in the test setup, much of that lead disappeared.

All three look the same on a dashboard: a line going up, or a line gone flat.

A well-chosen hill has three parts:

- **One outcome to raise**, stated the way the business would say it.
- **A few limits that must hold**, such as cost per case, policy compliance and response time. A change that breaks a limit is rejected, however much it lifts the score.
- **A set of hidden cases** that the optimizing team, human or automated, never sees. If the score rises on the visible cases but not the hidden ones, the agent has learned the test instead of the job.

## Same agent, same changes, two very different results

Consider a retailer with a customer support agent. This is an illustrative example, with numbers chosen to show the mechanism. Two teams start from the same agent and test the same four changes, in the same order.

### Team A's hill: containment

The share of chats that never reach a person. It is already on the dashboard and it maps neatly to cost.

### Team B's hill: correct resolution

The share of cases where the customer's problem was solved, within policy, with no repeat contact in seven days. Support leads had to define it, and it took two weeks to agree on.

| Change tested | Team A: containment | Team B: correct resolution |
|---|---|---|
| Starting point | 60 | 52 |
| 1. Rewrite the refund policy tool | 63, keep | 61, keep |
| 2. Ask customers to rephrase before offering a person | 74, keep | 55, revert |
| 3. Check the order record before answering | 73, revert | 70, keep |
| 4. Hand off when the policy is unclear | 66, revert | 76, keep |
| Final score | 74 | 76 |

Both teams followed the method perfectly. Both can show leadership a strong upward line.

But Team A shipped changes 1 and 2. On Team B's measure, that agent scores 55, just three points above where it started. It mostly learned to make reaching a person harder. It also rejected the two changes that would have helped customers most, because its score told it they were mistakes.

Team A didn't have worse engineers, a weaker model or a smaller budget. The outcome was settled before the first experiment, when someone picked the metric that was already on the dashboard.

So what did Team B's two weeks buy? Mostly agreement on cases like this one:

> A customer wants a refund on day 32 of a 30-day window. The order record shows the parcel arrived four days late.

One support lead said decline, because the policy is 30 days. Another said approve, because the delay was the retailer's fault. They settled it: the window starts at delivery, so the refund is due. An agent that politely declines now fails this case, even though it would have counted as a contained chat.

That argument was always there. Writing the eval forced the business to settle it before an optimizer settled it by accident.

Team B's hill has a cost too. It is slower to score, since repeat contacts take a week to show up, and more handoffs mean more staff time. That is a real trade-off, and it is exactly the kind leaders should make on purpose.

## Own the score before you fund the climb

1. **Give every agent's score a business owner.** For each agent in production, ask who decided what "better" means. If the answer is "the team that built it," add someone who lives with the outcome. Anthropic's guidance makes [the same point](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents): the people closest to users are best placed to define success.
2. **Fund the hill before the climb.** Start with 20 to 50 cases drawn from real failures, which the same guidance calls a great start. Use a simple quality test: would two of your experts, working separately, reach the same verdict on each case? If not, the case isn't ready. Then set some cases aside that the optimizing team never sees.
3. **Require evidence behind every gain.** When a team reports a higher score, ask three questions:
   - Did it hold across several runs?
   - Did it hold on the cases the team hadn't seen?
   - Who read the transcripts, and what changed in them?

And when a score goes flat, ask whether the team has reached the top or only the top of this hill. That is the moment to fund a different design instead of another round of tuning.

Climbing will keep getting cheaper, and your competitors will have the same tools for it. What they can't copy is a precise, tested definition of what good looks like in your business. Start with one agent: ask its team to show you the ten cases that matter most, and see whether you agree with the grades.

## Sources

- [LLM-as-a-Judge Is Not an Oracle: Why Self-Improving Agents Need Deterministic Guardrails](https://arxiv.org/pdf/2609.02246), Vansh Wahi, September 2026 (preprint)
- [GEPA: Reflective Prompt Evolution Can Outperform Reinforcement Learning](https://arxiv.org/abs/2507.19457), Agrawal et al., ICLR 2026
- [Tips from Anthropic on building agent evals you can trust](https://arize.com/blog/anthropic-tips-how-to-build-evals-you-can-trust/), Arize, July 2026
- [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), Anthropic, January 2026

## Related reading

- [Stop Counting Agents. Start Proving Outcomes.](https://vikasgoyal.github.io/agentic/observe/stop-counting-agents.html)
- [What Are Evals? A Practical Introduction to Evaluating AI Systems](https://vikasgoyal.github.io/agentic/observe/whatareevals.html)
- [Pre-Build Evals for AI Agents](https://vikasgoyal.github.io/agentic/prebuildevals.html)
- [EvalOps: Operating Model, Ownership, and Evaluation Drift](https://vikasgoyal.github.io/agentic/observe/evalops-operating-model.html)
