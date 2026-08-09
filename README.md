# Pawport · 携宠出发指南

Pawport 是一套面向猫狗家庭的跨城出行决策与执行工具。

用户填写路线、日期和宠物信息后，Pawport 会把**飞机客舱、高铁托运和自驾**放在一起比较，给出可行性、预估总价、时间、陪同状态，以及订票后还需要完成的准备事项。

## 体验方式

**[观看 Pawport 产品录屏](media/pawport-demo.mov)**

**[打开线上体验](https://20a2491713d29bc63fc503421b6d125d715396.fai-sandbox.alibaba-inc.com/)**

公开仓库也可直接在本地运行。

建议体验路径：杭州 → 北京，5kg 比熊。日期选择器会自动提供未来两个月内的日期。同一部署地址会自动适配设备：电脑端以手机外框居中展示，手机端铺满真实屏幕。

## 这个项目解决什么

普通票务搜索能找到航班和车次，却很难回答：

- 这只宠物能否走这条路线？
- 宠物可以陪在身边吗？
- 人票、宠物服务费和过路费加起来多少钱？
- 选定方式后，还要申请什么、准备什么、什么时候完成？

Pawport 将分散在航司政策、12306 App 和地图路线中的信息转成可比较、可执行的结果。

## 当前完成度

| 能力 | 当前状态 |
|---|---|
| 可点击 H5 | 已完成首页、宠物档案、交通方式比较，以及飞机、高铁、自驾详情页 |
| 飞机客舱判断 | 读取结构化航司政策，结合宠物物种、体重、品种和路线判断 |
| 费用与时间比较 | 输出三种方式的预估总价和用时 |
| 出发前执行 | 在详情页提供准备清单、时间轴、风险提示和预订入口 |
| Pawport Skill | 可供其他 Agent 调用，返回结构化 JSON |
| 数据维护 | 支持 Airtable 实时读取，并提供本地快照作为演示兜底 |

当前验证范围为**杭州出发至上海、北京、成都、大理、广州、深圳**。这是经过逐条核验的数据范围，不代表产品长期只服务这些城市。未覆盖路线会返回明确的“暂未覆盖”，不会推测或编造结论。

## App 与 Skill

```text
路线 + 日期 + 宠物档案
          ↓
    Pawport 决策服务
          ↓
可行性 + 总价 + 时间 + 陪同状态 + 下一步
       ↙                        ↘
   H5 / App                 Agent / Skill
```

- **App Demo** 展示用户从填写信息、比较交通方式到准备出发的完整流程。
- **Pawport Skill** 让其他 Agent 获得相同的判断能力。涉及实时航班、车次、票价和预订链接时，建议先搭配 FlyAI 或其他实时票务搜索能力，再用 Pawport 完成宠物规则筛选和下一步指导。

Skill 文件包位于 [`skills/pawport-travel/`](skills/pawport-travel/)，可直接查看 [`SKILL.md`](skills/pawport-travel/SKILL.md) 和 [OpenAPI 契约](skills/pawport-travel/references/openapi.yaml)。

## 仓库结构

| 路径 | 内容 |
|---|---|
| `app/` | H5、服务端 API、决策逻辑和演示快照 |
| `skills/pawport-travel/` | 通用 Agent Skill 文件包 |
| `prototypes/` | eligibility 与交通数据的原型实现 |
| `docs/headless-and-data.md` | Headless 架构和数据维护说明 |

## 本地运行

需要 Node.js 20 或更高版本。

```bash
cd app
npm install
npm run dev
```

打开 `http://127.0.0.1:4321`。

没有配置 Airtable 时，服务会自动使用 `app/data/airline-policies.snapshot.json`，因此 H5 和 Skill API 仍可完整体验。

## API 示例

```bash
curl -X POST \
  https://YOUR_PAWPORT_HOST/pawport-recommend.json \
  -H 'content-type: application/json' \
  -d '{
    "origin": "HGH",
    "destination": "PEK",
    "depart_date": "2026-09-01",
    "pet": {
      "species": "dog",
      "breed": "比熊",
      "weight_kg": 5,
      "is_brachycephalic": false
    }
  }'
```

## 数据与边界

- 航司政策与客舱宠物费：结构化 Airtable，服务端读取；公开仓库保留可运行快照。
- 高铁托运：通过 12306 App「爱宠行」核验路线与规则。
- 自驾：基于高德路线数据，当前费用以实测过路费为主，油费或电费另计。
- 实时票务：Pawport 不替代 OTA 搜索。航班、车次、余票和宠物名额仍以承运方实时结果为准。

公开仓库不包含 Airtable 密钥、内部链接、原始用户研究、私人过程记录或政策截图。
