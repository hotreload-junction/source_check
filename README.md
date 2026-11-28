# Source Check

**Propaganda fakes its sources. We show you where.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-sourcecheck.tech-2e9d62)](https://sourcecheck.tech)

Source Check is an open-source tool that shows whether the sources of a news article really back up what it says.
Paste a link. It picks out the main claims, follows every source and shows the exact sentence from that source as
proof.

**[Try it at sourcecheck.tech](https://sourcecheck.tech)**

We built the first version at the Junction 2026 hackathon and
[won first place](https://www.linkedin.com/posts/hostinger_what-do-you-do-when-2000-builders-voluntarily-activity-7528829002405453824-qHRI)
with it, in Hostinger's challenge to build a propaganda detection tool.

## Contents

- [Why](#why)
- [Features](#features)
- [How it works](#how-it-works)
- [Accuracy and limits](#accuracy-and-limits)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [License and data sources](#license-and-data-sources)

## Why

A link next to a claim looks like proof. Readers rarely open it, and even more rarely check whether it says the same
thing. Propaganda uses this: it cites sources that say something else, that are run by the same operator, or that only
cite each other.

Source Check checks the **cited** sources. It checks sourcing, not truth: a faithful quote of a false source counts as
supported.

## Features

- **Claim by claim:** up to 6 central claims per article, each with its own verdict.
- **Evidence you can read:** the quoted passage comes from the source page. Code matches it against that page, so a
  quote the model invented cannot support a claim.
- **Follows the chain:** it also looks at what the sources cite, and detects citation circles.
- **Looks behind the sources:** shared analytics or AdSense IDs, very young domains and published propaganda network
  lists.
- **Careful by design:** dead links, paywalls and social media posts are neutral. One bad claim is never enough to
  call an article propaganda.
- **Inputs:** a web address or a PDF, plus an optional question about one point of the article.
- **Browser extension:** check the page you are reading ([browser-extension/](browser-extension/), development
  install only).

## How it works

```mermaid
flowchart LR
    A[Article] --> B[Central claims]
    B --> C[Cited sources]
    C --> D[Quote, then verdict]
    C --> E[Infrastructure and citation checks]
    D --> F[Article verdict by fixed rules]
    E --> F
```

Each claim gets one verdict: `supported`, `distorted`, `contradicted`, `not_mentioned`, `unsourced` or
`not_checkable`.

The article verdict comes from code, not from the language model. It uses four warning signals:

| Signal | Fires when |
|---|---|
| Evidence | at least 2 claims are distorted, contradicted, not mentioned or unsourced |
| Infrastructure | a published network list matches, domains share a tracking ID, or a source domain is under 90 days old |
| Circle | the citations lead back to where they started |
| Laundering | the article rests on reposted Telegram or social media content |

| Article verdict | Meaning |
|---|---|
| `propaganda_pattern` | at least 2 different signals agree |
| `insufficient_evidence` | no claims found, or more than half could not be checked |
| `weakly_sourced` | the claims lack support, or are mostly confirmed only by pages the article does not cite |
| `well_sourced` | none of the above |

This is a summary: the order of the rules matters when several apply. The exact order and thresholds are in
[backend/app/verdict.py](backend/app/verdict.py).

## Accuracy and limits

We publish our error rates, including the unflattering ones.

**Claim check**, 100 expert-labelled claim and source pairs (Check-COVID and WiCE), detecting "not supported":

| Model | Prompt version | Precision | Recall |
|---|---|---|---|
| DeepSeek 4.1 Flash (current) | v13 | 0.83 | 0.82 |
| Claude Sonnet 5.5 (earlier) | v10 | 0.82 | 0.82 |

**Article verdict**, 15 articles from the Pravda network and 15 from mainstream outlets, measured with the **earlier**
setup (Claude models, prompt v10):

| | With the published network list | Without the list |
|---|---|---|
| Network articles flagged | 11 of 15 | 5 of 15 |
| Mainstream articles wrongly flagged | 0 of 15 | 0 of 15 |

What this means:

- The article numbers have **not** been measured again with the current model and prompt.
- The sample is small.
- Much of the detection of known networks comes from the published list.
- Results can differ between fresh runs, because search and language models are not fully deterministic.
- The claim pairs contain no cross-language cases.

Details and reproduction steps are in [eval/](eval/).

## Getting started

### Requirements

- Docker with Docker Compose
- API keys for [Verda](https://verda.com) (language model), [Exa](https://exa.ai) (search) and
  [Context.dev](https://context.dev) (page reading)

These are external services and may cost money.

### Run it

```bash
git clone https://github.com/hotreload-junction/source_check.git
cd source_check
cp .env.example .env        # add VERDA_API_KEY, EXA_API_KEY, CONTEXT_DEV_API_KEY
docker compose -f deploy/docker-compose.yml --env-file .env up --build
```

Then open <http://localhost:8080>.

### Develop

Frontend with example data, no backend or API keys needed (<http://localhost:5174>):

```bash
cd frontend
npm ci
npm run dev:mock
```

Backend tests (Python 3.12 recommended), no paid API calls:

```bash
cd backend
pip install -e ".[dev]"
pytest
```

All settings are documented in [.env.example](.env.example). The HTTP API is described in
[contracts/api.md](contracts/api.md), deployment in [docs/deploy.md](docs/deploy.md).

## Project structure

| Path | Content |
|---|---|
| `backend/` | Python and FastAPI: analysis pipeline, signals, verdict rules, API |
| `frontend/` | React and TypeScript: input, result graph, methodology page |
| `browser-extension/` | extension for Chrome-based browsers and Firefox (Firefox untested) |
| `contracts/` | API contract and example payloads |
| `eval/` | labelled data, evaluation scripts and metrics |
| `deploy/` | Docker Compose and deployment scripts |

Results are stored in MariaDB with the evidence quote, match score, model and prompt version.

## Contributing

Issues and pull requests are welcome. A wrong verdict is the most useful report: please include the article link, the
claim and what you expected.

Before you open a pull request, run the backend tests and `npm test` in `frontend/`.
[AGENTS.md](AGENTS.md) describes the rules that the detection logic must keep, and [DECISIONS.md](DECISIONS.md)
records why it works the way it does.

## License and data sources

The code is released under the [MIT License](LICENSE). Third-party data keeps its own terms:

- Propaganda network domains: VIGINUM,
  [technical reports](https://github.com/VIGINUM-FR/Rapports-Techniques)
- Source reputation context: Wikipedia Perennial Sources and the [Tranco](https://tranco-list.eu) list
- Evaluation data: Check-COVID (Wang et al., ACL Findings 2023, MIT) and WiCE (Kamoi et al., EMNLP 2023,
  CC BY-SA 4.0)
