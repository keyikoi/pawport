# Pawport Travel API

## Endpoint

Current demo service:

```text
POST https://20a2491713d29bc63fc503421b6d125d715396.fai-sandbox.alibaba-inc.com/pawport-recommend.json
```

If Pawport is redeployed:

```text
Replace this URL with the latest Pawport server URL provided by the owner.
```

Do not put Airtable credentials in an agent package. The agent calls Pawport's server; the server handles maintained data and returns a processed result.

Local development endpoint:

```text
POST http://127.0.0.1:4321/api/pawport/recommend
```

## Request

```json
{
  "origin": "HGH",
  "destination": "PEK",
  "depart_date": "2026-07-20",
  "pet": {
    "species": "dog",
    "breed": "比熊",
    "weight_kg": 5,
    "is_brachycephalic": false
  }
}
```

Fields:

| Field | Required | Notes |
|---|---|---|
| `origin` | yes | v1 supports `HGH` only |
| `destination` | yes | v1 route data covers `SHA`, `PEK`, `CTU`, `DLI`, `CAN`, `SZX`; other codes return a structured "not covered yet" response |
| `depart_date` | no | Use ISO date when known |
| `pet.species` | yes | `dog` or `cat` |
| `pet.weight_kg` | yes | Required for cabin feasibility |
| `pet.breed` | no | Helps explain breed risk |
| `pet.is_brachycephalic` | no | Helps explain short-nose risk |

## Response

Important top-level fields:

| Field | Meaning |
|---|---|
| `query` | Normalized route and pet profile |
| `summary.headline` | One-line route feasibility summary |
| `summary.recommended_mode` | Recommended mode id |
| `modes[]` | Flight, rail, and drive results |
| `data_meta` | Data source notes |

Mode fields:

| Field | Meaning |
|---|---|
| `mode` | `flight`, `rail`, or `drive` |
| `status` | `ok`, `cond`, or `no` |
| `cost_total` | Estimated total cost in CNY |
| `eta_minutes` | Estimated duration |
| `accompany` | Whether pet stays with owner |
| `detail` | Human-readable rationale |
| `chips` | Small UI labels |
| `next_actions` | What user should do next |
| `carriers` | Flight cabin carrier options when available |

## Interpretation Rules

- If `summary.recommended_mode` is `null` and `modes` is empty, Pawport has not covered this route yet. Say that clearly and do not infer availability.
- `ok`: can be presented as available under current data.
- `cond`: usable with extra confirmation or offline step.
- `no`: do not recommend as a route.
- Prefer routes where `accompany=true` when duration and cost are reasonable.
- Keep "carrier quota" and "12306 pet slot" as confirmation items, not guaranteed availability.

## Pairing With Live Travel Search

Pawport does not replace live flight or train search.

Recommended flow:

1. Use FlyAI or another OTA/search source to get live flights and trains.
2. Use Pawport to judge whether the route and pet profile can work.
3. Combine the two outputs into a user-facing answer.

Current v1 is route-level. If an integration needs to screen a list of individual flights or train numbers, add a candidate-list input in the next API version.

## Example Files

- `../examples/request-hgh-pek.json`
- `../examples/response-hgh-pek.json`
