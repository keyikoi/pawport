---
name: pawport-travel
description: Use this skill when a user asks how to travel with a cat or dog from Hangzhou, especially questions like "杭州到北京带狗怎么走", "能不能带宠物坐飞机/高铁", "宠物进客舱要准备什么", or when combining FlyAI flight/train search with Pawport's pet-specific feasibility, fees, rules, next steps, and reminders. This skill should be paired with FlyAI or another live travel search source when current flights, train tickets, prices, or booking links are needed.
---

# Pawport Travel

Pawport helps an agent answer one practical question:

```text
Can this person travel with this pet, and what should they do next?
```

It is a pet-travel feasibility and next-step layer. It is not a live flight or train search engine.

For live candidates, use FlyAI or another travel search source first. Then use Pawport to judge whether the route and pet profile can work.

## Current Scope

- Origin: Hangzhou (`HGH`)
- Destinations: `SHA`, `PEK`, `CTU`, `DLI`, `CAN`, `SZX`
- Pets: cats and dogs
- Modes: flight cabin, rail pet transport, driving

If the user asks about a route outside this scope, explain that Pawport v1 has not covered that route yet. Do not invent a result. Offer a useful fallback: collect the route for expansion, suggest checking live OTA / airline / 12306 information, and give general preparation reminders only if they are clearly route-independent.

## Recommended Flow

1. Ask for missing essentials: origin, destination, date, pet species, breed if known, and weight.
2. Use FlyAI or another live source for current flights / trains if the answer needs real schedules, prices, or booking links.
3. Call Pawport with the route and pet profile.
4. Combine the live search result and Pawport result into a user-facing answer:
   - whether the trip can work
   - which mode is recommended
   - approximate total cost and duration
   - whether the pet can stay with the owner
   - what the user should do next

## Endpoint

Current demo service:

```text
POST https://20a2491713d29bc63fc503421b6d125d715396.fai-sandbox.alibaba-inc.com/pawport-recommend.json
```

If the Pawport owner redeploys the service, replace this URL with the latest service URL.

## Input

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

## How To Answer Users

Lead with the result, then the recommended mode, then the next step.

Example:

```text
杭州到北京可以走，优先看飞机客舱。

飞机客舱最快，约 2 小时多，宠物可以在身边；高铁可托运但不能陪同；自驾也可行，但时间更长。

下一步先用 OTA 平台确认人票，再按航司要求申请客舱携宠。如果选高铁，要去 12306 爱宠行确认宠物托运仓位。
```

## Data Access

Agents and end users do not read Pawport's Airtable directly. They call Pawport's server. The server reads Pawport's maintained data and returns a processed result.

The hosted demo service may use a cached snapshot if live Airtable access is unavailable. Do not expose Airtable tokens, private links, screenshots, or internal research files.

## Boundaries

- Do not say a specific pet cabin quota or rail pet slot is guaranteed.
- Do not invent weight limits, breed bans, prices, or booking rules.
- If live travel search is unavailable, say that the answer is route-level feasibility, not live ticket availability.
- For field details, read `references/api.md`.
- For a machine-readable API shape, read `references/openapi.yaml`.
