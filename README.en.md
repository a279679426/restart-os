# Restart OS

[简体中文](README.md) · **English** · [Project details](https://a279679426.github.io/en/restart-os.html)

## How do I test a career change with a one-week experiment?

Work through a career decision using past experience as evidence. Turn an assumption into a small experiment, then use the result to revise the plan.

```mermaid
flowchart LR
  A["Experience"] --> B["Evidence"] --> C["Hypothesis"] --> D["Experiment"] --> E["Review"]
```

## Quick start

Use Node.js 24 to check the principle cards. The analysis and page source are included. The full website needs the hosting environment.

```sh
npm ci
node --test tests/principle-quality.test.mjs
```

Try “I want to move from development into teaching and have four hours per week.” Follow `app/lib/engine.ts` and the principle cards to identify relevant evidence and design a trial lesson within that budget.

## Usage notes

The full suite passed 20 tests. Four checks failed on missing files. Restore `.openai/hosting.json`, `build/sites-vite-plugin`, `.env.example` and `public/book-covers/` and configure Workers bindings and the model provider for a full deployment.

## Files and resources

[docs/analysis-engine.md](docs/analysis-engine.md) · [app/lib/principles.ts](app/lib/principles.ts) · [app/restart-os.tsx](app/restart-os.tsx) · [WINDOWS-部署说明.md](WINDOWS-%E9%83%A8%E7%BD%B2%E8%AF%B4%E6%98%8E.md)
