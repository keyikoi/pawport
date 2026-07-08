# Pawport Travel Agent Skill

Pawport helps an agent answer one question:

```text
Can this person travel with this pet, and what should they do next?
```

It is not a flight or train search engine. Use it with a travel search source, ideally FlyAI, when live flights or train tickets are needed.

Start here, then read `references/api.md` when you need field details. Use `examples/request-hgh-pek.json` and `examples/response-hgh-pek.json` to check whether an integration is behaving as expected.

## Recommended Use With FlyAI

Use FlyAI first to get live transportation candidates:

1. Ask FlyAI for flights / trains for the user's route and date.
2. Send Pawport the route and pet profile.
3. Use Pawport's result to screen feasibility, compare modes, and explain next steps.

This division matters:

- FlyAI knows live flights, train tickets, prices, and booking links.
- Pawport knows pet-specific feasibility, pet fees, cabin rules, rail pet transport rules, and preparation steps.

If FlyAI is unavailable, Pawport can still return a route-level demo answer, but do not describe live ticket availability as confirmed.

## Endpoint

Temporary demo service:

```text
POST https://<pawport-service-domain>/pawport-recommend.json
```

For a stable production integration, replace this with the Pawport server URL provided by the owner. The endpoint is intentionally not hardcoded in this package, because temporary demo domains may change.

## Input

Ask for pet weight before giving a final answer. Breed and date are helpful.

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

Supported v1 destinations: `SHA`, `PEK`, `CTU`, `DLI`, `CAN`, `SZX`.

## Output

Pawport returns:

- route summary
- recommended mode
- flight cabin / rail pet transport / driving results
- estimated total cost
- estimated duration
- whether the pet stays with the owner
- next actions
- data source notes

## How To Answer Users

Lead with whether the trip is possible, then recommend a mode, then say what to do next.

Example:

```text
杭州到北京可以走，优先看飞机客舱。

飞机客舱最快，约 2h18m，宠物可以在身边；高铁可托运但不能陪同；自驾也可行，但时间约 12h48m。

下一步先用 OTA 平台确认人票，再按航司要求申请客舱携宠。如果选高铁，要去 12306 爱宠行确认宠物托运仓位。
```

## Data Notes

Agents and end users do not read Pawport's Airtable directly. They call Pawport's server. The server reads Pawport's maintained data and returns a processed result.

The temporary demo service can return valid Pawport results, but it may use a cached data snapshot if the hosted environment has not been configured with the live Airtable connection. For live Airtable data, the Pawport owner must deploy the server with the Airtable connection configured in the hosting platform.

## Boundaries

- Do not expose Airtable tokens, private links, raw screenshots, or internal research files.
- Do not say a specific pet slot or cabin quota is guaranteed.
- Say "needs carrier / 12306 confirmation" when the action depends on the airline or train service.
- Do not invent weight limits, breed bans, prices, or booking rules.
- If live flight or train search is unavailable, clearly say that the answer is route-level feasibility, not live ticket availability.
- Read `references/api.md` for endpoint fields.
- Read `references/openapi.yaml` for a machine-readable API shape.
