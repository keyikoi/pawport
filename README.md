# Pawport · Hackathon Submission

Pawport is a pet travel decision tool for people traveling with cats or dogs from Hangzhou.

The product answers one practical question:

```text
Can this person travel with this pet, and what should they do next?
```

Users enter route, date, and pet profile. Pawport compares flight cabin, rail pet transport, and driving, then returns feasibility, estimated total cost, duration, whether the pet can stay with the owner, and next actions.

## Demo

Live demo:

```text
https://20a2491713d29bc63fc503712b3721661972a6.fai-sandbox.alibaba-inc.com/
```

Demo path:

```text
杭州 → 北京 · 2026-07-20 · 比熊 · 狗 · 5kg
```

## What Is In This Repository

| Path | Purpose |
|---|---|
| `app/` | Clickable H5 demo and Pawport service API |
| `prototypes/eligibility.ts` | Pet flight cabin eligibility logic |
| `prototypes/airtable.ts` | Airtable read helper, with local snapshot fallback in the app |
| `prototypes/fixtures/rail-drive-6od.ts` | Rail pet transport and driving data for 6 destinations |
| `skills/pawport-travel/` | Generic agent package for calling Pawport from another AI agent |
| `docs/headless-and-data.md` | Short architecture and data-maintenance notes |

## Run Locally

```bash
cd app
npm install
npm run dev
```

Open:

```text
http://127.0.0.1:4321
```

If Airtable credentials are not configured, the app uses `app/data/airline-policies.snapshot.json` as fallback data.

## API

H5 route-level recommendation:

```text
GET /recommend.json?dest=PEK&species=dog&weight=5&date=2026-07-20
```

Agent / Skill endpoint:

```text
POST /pawport-recommend.json
```

Example:

```bash
curl -X POST http://127.0.0.1:4321/pawport-recommend.json \
  -H 'content-type: application/json' \
  -d '{
    "origin": "HGH",
    "destination": "PEK",
    "depart_date": "2026-07-20",
    "pet": {
      "species": "dog",
      "breed": "比熊",
      "weight_kg": 5,
      "is_brachycephalic": false
    }
  }'
```

## Data Scope

Current v1 scope:

- Origin: Hangzhou
- Destinations: Shanghai, Beijing, Chengdu, Dali, Guangzhou, Shenzhen
- Pets: cats and dogs
- Modes: flight cabin, rail pet transport, driving

Data sources:

- Airline cabin policy and pet fees: maintained Airtable schema, with public snapshot fallback
- Rail pet transport: 12306 App manual verification
- Driving: AMap route data, toll-only cost estimate

## Safety Notes

This public repository does not include:

- Airtable tokens or `.env`
- private research screenshots
- internal links
- raw user research materials
- personal process logs

Agents and users should not read Pawport's Airtable directly. They call the Pawport server, and the server returns processed recommendations.
