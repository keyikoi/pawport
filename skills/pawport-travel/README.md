# Pawport Travel Agent Package

Pawport helps an agent answer:

```text
Can this person travel with this pet, and what should they do next?
```

Use this package when an agent needs to explain pet-travel feasibility for a Hangzhou-origin trip. Pawport should be paired with FlyAI or another live travel search source when the answer needs real flight or train candidates, prices, or booking links.

## What Is Included

| File | Purpose |
|---|---|
| `SKILL.md` | Standard skill entry file for agents that support skill packages |
| `INSTRUCTIONS.md` | Main agent instructions |
| `references/api.md` | Human-readable endpoint and field guide |
| `references/openapi.yaml` | Machine-readable API contract |
| `scripts/call_pawport.py` | Small test script for calling the service |
| `examples/request-hgh-pek.json` | Example request |
| `examples/response-hgh-pek.json` | Example response |
| `config.example.json` | Example endpoint configuration |

## How To Use

1. Use FlyAI or another live search source to get live transportation candidates.
2. Call the Pawport endpoint with route and pet profile.
3. Combine both results into a user answer:
   - whether the trip can work
   - which transport mode is recommended
   - total estimated cost and duration
   - whether the pet can stay with the owner
   - next actions and reminders

## Endpoint Configuration

This package does not contain Airtable credentials and does not let agents read Airtable directly. Agents call the Pawport server; the server reads the maintained data and returns a processed result.

`config.example.json` already points to the current hosted demo service. If Pawport is redeployed, replace `endpoint` with the latest service URL provided by the owner.

## Quick Test

```bash
python3 scripts/call_pawport.py \
  --url "https://20a2491713d29bc63fc503421b6d125d715396.fai-sandbox.alibaba-inc.com/pawport-recommend.json" \
  --destination PEK \
  --species dog \
  --breed 比熊 \
  --weight-kg 5 \
  --date 2026-07-20
```

Expected behavior: the response should include `summary`, three `modes` (`flight`, `rail`, `drive`), and `next_actions`.

## Current Scope

- Origin: Hangzhou (`HGH`)
- Destinations: `SHA`, `PEK`, `CTU`, `DLI`, `CAN`, `SZX`
- Pets: cats and dogs
- Modes: flight cabin, rail pet transport, driving

## Boundaries

- Do not expose Airtable tokens, private links, raw screenshots, or internal research files.
- Do not say a specific pet cabin quota or rail pet slot is guaranteed.
- Do not invent weight limits, breed bans, prices, or booking rules.
- If live travel search is unavailable, frame the answer as route-level feasibility, not live ticket availability.
