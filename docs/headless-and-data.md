# Headless And Data Notes

Pawport is designed as a decision capability first, and a page second.

```text
route + date + pet profile
        ↓
Pawport decision core
        ↓
feasibility + cost + duration + accompany status + next actions
        ↓
H5 / app / search result / detail page / agent answer / reminder
```

## Why Headless Matters

The same decision result can appear in different surfaces:

- H5 demo: compare flight cabin, rail pet transport, and driving
- Agent package: answer "杭州到北京带 5kg 比熊怎么走"
- Search or detail page: explain whether the selected trip supports pet travel
- Reminder flow: turn next actions into deadlines

This keeps the product from becoming a single fixed UI. The reusable part is the judgment: can this specific pet take this specific trip, and what should the user do next?

## Data Maintenance

Pet travel rules are scattered across airline pages, mini programs, apps, PDFs, and 12306 mobile flows. Pawport keeps:

- structured fields for product judgment
- original policy text snapshots for later comparison
- route-level rail and driving fixtures for the v1 demo

AI helps compare new source material with the saved baseline, but policy updates should still be reviewed by a human before changing structured data. In this domain, a wrong automated update can become a wrong travel decision.

## Current Integration Boundary

Pawport does not replace live ticket search. For a full answer, use live travel search first for current flights, trains, prices, and booking links; then call Pawport for pet-specific feasibility and next actions.
