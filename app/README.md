# Pawport App 与 Skill 服务

这个 Node.js 服务同时提供：

1. 可点击的 Pawport H5。
2. H5 使用的路线推荐接口。
3. Pawport Skill 调用的结构化推荐接口。

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:4321`。

## 部署配置

在支持 Node.js 20 的托管平台中，将 `app` 设为项目目录，启动命令使用：

```bash
npm start
```

环境变量：

| 变量 | 是否必填 | 说明 |
|---|---|---|
| `AIRTABLE_TOKEN` | 否 | 读取 Airtable 航司政策和宠物费 |
| `AIRTABLE_BASE_ID` | 否 | Airtable Base ID |
| `PAWPORT_DATA_SOURCE` | 否 | 设为 `snapshot` 时强制使用本地快照 |
| `PORT` | 通常由平台提供 | 服务监听端口 |
| `HOST` | 否 | 默认 `0.0.0.0` |

缺少 Airtable 配置或设置 `PAWPORT_DATA_SOURCE=snapshot` 时，服务自动使用 `data/airline-policies.snapshot.json`。快照模式适合比赛演示，能避免外部数据服务波动影响主流程。

## 接口

健康检查：

```text
GET /health
```

H5 推荐：

```text
GET /recommend.json?dest=PEK&species=dog&weight=5&date=2026-09-01
```

Skill 推荐：

```text
POST /pawport-recommend.json
```

部署后服务：

```text
https://YOUR_PAWPORT_HOST/
```

返回内容包括三种交通方式、可行性、总价、时长、陪同状态、航司选项、下一步动作和数据来源说明。

## 当前数据接入

- 航司政策与客舱宠物费：Airtable `airline-policies`，带本地快照兜底。
- 高铁宠物托运：已核验路线 fixture。
- 自驾：高德路线距离、时长与过路费 fixture。
- 航班候选：优先使用实时搜索结果；托管环境不可用时返回演示候选。

当前尚未接入火车实时人票价格和云端宠物档案保存。
