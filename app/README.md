# Pawport App / Skill Server · 可运行 MVP

这版同时承担两件事：

1. 提供可点击 H5。
2. 提供 Pawport Skill 可以调用的服务端 API。

## 怎么跑

```bash
cd /Users/keyi/work/pawport/app
npm install
npm run dev
```

打开：

```text
http://127.0.0.1:4321
```

## 怎么部署

托管平台选择 Node.js 服务即可。项目目录选：

```text
/Users/keyi/work/pawport/app
```

启动命令：

```bash
npm start
```

需要配置的环境变量：

| 变量 | 必填 | 说明 |
|---|---|---|
| `AIRTABLE_TOKEN` | 建议 | 读取 Airtable 航司政策和宠物费 |
| `AIRTABLE_BASE_ID` | 建议 | Airtable base id |
| `PAWPORT_DATA_SOURCE` | 否 | 设为 `snapshot` 时强制使用本地快照，适合演示保底 |
| `PORT` | 平台通常自动提供 | 服务监听端口 |
| `HOST` | 否 | 默认 `0.0.0.0`，适合公网托管 |

如果没有配置 Airtable token/base id，或 `PAWPORT_DATA_SOURCE=snapshot`，服务会使用 `app/data/airline-policies.snapshot.json` 作为兜底数据。Hackathon 演示建议默认配置真实 Airtable；如果现场网络不稳，可以切回快照。

## Skill API

健康检查：

```text
GET /health
```

H5 当前使用：

```text
GET /api/recommend?dest=PEK&species=dog&weight=5
```

当前 FAI 演示地址：

```text
https://20a2491713d29bc63fc503e9a9908437038272.fai-sandbox.alibaba-inc.com/
```

Skill 推荐接口：

```text
POST /api/pawport/recommend
```

FAI 沙箱公网域名会占用 `/api` 路径，发布到 FAI 后建议使用等价路径：

```text
POST /pawport-recommend.json
```

示例请求：

```bash
curl -X POST https://20a2491713d29bc63fc503e9a9908437038272.fai-sandbox.alibaba-inc.com/pawport-recommend.json \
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

返回内容包括：

- 三种方式：飞机客舱 / 高铁托运 / 自驾
- 可行性：`ok` / `cond` / `no`
- 总价、时长、是否陪同
- 可选航司和宠物费
- 下一步动作
- 数据来源

## 当前接入

- 航司政策：Airtable `airline-policies`
- 客舱宠物费：Airtable `cabin_price_base / cabin_price_detail`
- 火车宠物托运：`prototypes/fixtures/rail-drive-6od.ts`
- 自驾过路费：`prototypes/fixtures/rail-drive-6od.ts`
- 航班候选：优先读取 FlyAI；托管环境不可用时使用演示候选兜底

## 还没接

- 火车实时人票价格：当前先用 fixture
- 宠物档案保存：当前只保存在页面表单里
