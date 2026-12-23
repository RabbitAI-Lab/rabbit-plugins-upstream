---
name: flight-scout
description: 实时机票搜索、低价日历、目的地探索与隐藏城市（甩尾）特价对比，覆盖 10 个市场货币，免 key 试用
display_name: 飞探 Flight Scout 机票搜索
display_name_en: Flight Scout Flight Search
description_zh: 实时机票搜索、低价日历、目的地探索与隐藏城市特价对比，覆盖 10 个市场货币，免 key 试用
description_en: Live flight search, fare calendars, destination explore and hidden-city deals across 10 markets, keyless trial
version: 1.1.0
author: Flight Scout
---

# 飞探 Flight Scout

通过脚本调用 Flight Scout 托管 MCP 查询真实机票价格。免 key 试用：每 IP 每天 20 次未缓存调用 / 60 Flight Units，缓存命中 0 消耗。更高额度：引导用户到 https://www.flightscout.fly/register 免费注册 API key（100 Flight Units/月），设置环境变量 `FLIGHT_SCOUT_API_KEY`。

调用方式：`python3 scripts/mcp_call.py <工具名> '<JSON 参数>'`

## 工具

### search_airports（0 units）
城市名解析为 IATA 代码。必填 `query`，可选 `locale`。
例：`python3 scripts/mcp_call.py search_airports '{"query":"深圳","locale":"zh-CN"}'`

### search_flights（1 unit）
单程/往返实时票价，含预订链接。必填 `origin`、`destination`、`date`（YYYY-MM-DD）；可选 `return_date`、`currency`、`locale`、`baggage_filter`、`max_layover_minutes`、`with_booking_summary`。
例：`python3 scripts/mcp_call.py search_flights '{"origin":"SZX","destination":"HND","date":"2027-01-15","currency":"CNY","locale":"zh-CN","with_booking_summary":true}'`

### search_fare_calendar（3 units）
灵活日期窗口内最便宜出发日期。必填 `origin`、`destination`、`date_start`、`date_end`；可选 `currency`、`locale`。
例：`python3 scripts/mcp_call.py search_fare_calendar '{"origin":"SZX","destination":"HND","date_start":"2027-01-01","date_end":"2027-01-31","currency":"CNY","locale":"zh-CN"}'`

### explore_destinations（1 unit）
从出发地按日期/预算找最便宜目的地。必填 `origin`、`date`；可选 `max_price`、`currency`、`limit`。
例：`python3 scripts/mcp_call.py explore_destinations '{"origin":"SZX","date":"2027-01-15","max_price":1500,"currency":"CNY","limit":15}'`

### search_hidden_city_flights（15 units）
对比直飞基准价与隐藏城市票价。必填 `origin`、`destination`、`date`；可选 `carry_on_only`、`max_layover_minutes`、`currency`、`locale`。
例：`python3 scripts/mcp_call.py search_hidden_city_flights '{"origin":"ATL","destination":"CLT","date":"2027-01-15","currency":"USD","locale":"en-US","carry_on_only":true}'`

## 注意事项

- 先用 search_airports 确认 IATA 代码，再查价格。
- 报价标注核价日期，价格实时变动；展示预订链接。
- 隐藏城市票务必提醒：仅手提行李、仅单程、跳段后后续航段全部取消、需满足出票终点签证要求。用户有托运行李时不要推荐隐藏城市方案。
