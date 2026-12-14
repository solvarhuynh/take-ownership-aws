# Challenge: the Take Ownership web shop in 90 minutes with Kiro

![Take Ownership Build Challenge, 90 minutes with Kiro, Watch & Build Party Ho Chi Minh City](assets/cover.jpg)

Take Ownership is a shop that sells refurbished laptops, phones and tablets. In this challenge you use **Kiro** with the **AgentWorks** workflow to build their web shop, in **at most 90 minutes**. Clone this repo and build in it.

Đọc bằng tiếng Việt: [`README.vi.md`](README.vi.md). The documents in `docs/` and `.kiro/steering/` are in English only.

## What's in this repo

| Path | What it holds |
|---|---|
| [`docs/requirements.md`](docs/requirements.md) | The requirements: the problem, what to build, the rules, the success criteria |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md) | The required stack and the four `npm` commands |
| [`docs/BRAND.md`](docs/BRAND.md) | Take Ownership's colors, fonts and tone |
| [`seed/seed-products.json`](seed/seed-products.json) | 10 sample devices, used as they are |
| [`seed/images/`](seed/images/) | The device photos and their credits in `CREDITS.md` |
| [`SETUP.md`](SETUP.md) | Setup before the clock starts: tools, Kiro, cloning and AgentWorks |
| [`.kiro/steering/`](.kiro/steering/) | Ready-made steering: `product.md`, `tech.md`, `structure.md`. Use them as they are, or edit them |

## Before the clock starts

Install the tools and Kiro, clone this repo and add AgentWorks, all before the start time; setup doesn't count toward the 90 minutes. The steps are in [`SETUP.md`](SETUP.md).

## Rules

1. Work in a team of at least 2 people. Each team builds in one repo, and one member submits the form for the team; list every member's name in `SUBMISSION.md`.
2. The organizers record the start and end times. Only commits between them count.
3. Build in your clone of this repo, with AgentWorks added as in [`SETUP.md`](SETUP.md). Don't edit `docs/` or `seed/`.
4. Use Kiro with AgentWorks, and commit `.kiro/` and `agentworks-docs/`. `agentworks-docs/` must hold at least `requirements.md`, `execution-plan.md` and `audit.md`.
5. Use the stack and the four commands in `docs/TECH_STACK.md`. Commit as you go: at least 5 commits during the session, spread over at least 45 minutes, no squashing.
6. Write `SUBMISSION.md` at the repo root: the URL that opens the app, the extras you built, what isn't finished, and any extra setup step.
7. Push to your **public** GitHub repo, then submit through the [organizers' form](https://docs.google.com/forms/d/e/1FAIpQLSc9nHcleXMuvne-1UfOLJXP7ECCPv_GO8MjmdObtv5CjUPy7Q/viewform): your name, email, repo link and the link to your LinkedIn post about the challenge. If you submit more than once, the last one counts.

## Submit

**Submission form:** https://docs.google.com/forms/d/e/1FAIpQLSc9nHcleXMuvne-1UfOLJXP7ECCPv_GO8MjmdObtv5CjUPy7Q/viewform

Fill in your name, email, repo link and the link to your LinkedIn post about the challenge.

## Suggested approach: AgentWorks in 90 minutes

AgentWorks runs two phases, **Define** and **Deliver**, and waits for your approval after each stage. To fit in 90 minutes, keep it lean and answer quickly.

| Minutes | AgentWorks stages | You | Commit |
|---|---|---|---|
| 0 - 15 | Workspace Scan, Requirements Analysis, Delivery Planning | Answer its questions with a letter, choose **Lean**, leave addons off, skip optional stages. Check that `requirements.md` and `execution-plan.md` exist | `Define: requirements and plan` |
| 15 - 25 | Solution Design or Functional Design, if it proposes one | Check the data model and API fit `docs/TECH_STACK.md` | `Define: design` |
| 25 - 70 | Implementation | Approve the plan, then let it build: store, cart, checkout, then admin | `Build: <what you finished>` after each working part |
| 70 - 82 | Build and Verify | Run `npm test`, try the app against the success criteria | `Test: <what you fixed>` |
| 82 - 90 | | Extras if there's time, `SUBMISSION.md`, push | `Deploy: submission` |

### Suggested prompts

Paste them into Kiro's chat and adjust them as you like.

**Start.**

```text
Build the Take Ownership web shop described in docs/requirements.md,
with the stack in docs/TECH_STACK.md, the brand in docs/BRAND.md and the
sample data in seed/seed-products.json.

We have 90 minutes in total, so:
- use the Lean level of detail and leave the addons off,
- run Requirements Analysis and Delivery Planning, so agentworks-docs/ gets
  requirements.md and execution-plan.md, then only the other stages this needs,
  as one unit of work,
- build the required part first and leave "Extras, if there's time" out of scope.
```

**At Delivery Planning**, if it plans more than you have time for:

```text
Skip User Stories, Non-Functional Requirements and Infrastructure Design.
The stack is already fixed in docs/TECH_STACK.md.
```

**At Implementation.**

```text
Order the plan as: project skeleton with all four npm commands working, home page,
product page, cart, checkout, admin products, admin orders.
Write the pytest tests for shipping and stock with the code they test.
```

**At Build and Verify.**

```text
Run npm test and fix failures until everything passes.
Then go through each success criterion in docs/requirements.md
and tell me whether it's met, and why not if it isn't.
```

**At the end.**

```text
Write SUBMISSION.md at the repo root with: the URL that opens the app,
the extras built, what isn't finished, and any extra setup step.
```

If time runs short, put success criteria 1, 3, 4 and 5 first.

## Credits

The device photos come from Wikimedia Commons, each under its own license listed in [`seed/images/CREDITS.md`](seed/images/CREDITS.md). The cover image is AI-generated. AgentWorks is by its own authors at https://github.com/the-khiem7/AgentWorks.
