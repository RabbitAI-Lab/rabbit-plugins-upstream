# 选品数据取数

在小题 `collect_commerce` 中选用实际需要的子命令。首屏优先使用最少字段，按同一市场和关键词记录来源。

| 任务 | command | request | 返回 |
| --- | --- | --- | --- |
| Amazon 关键词找商品 | `search_amazon_products` | `keyword`、`country`、`page: 1` | `data.products[]`、`total_products` |
| Amazon 类目热销样本 | `get_amazon_best_sellers` | `category`、`country`、`page: 1` | `data.best_sellers[]` |
| Amazon 单品详情 | `get_amazon_product_detail` | `asin`、`country` | `data` 中的商品字段 |
| Amazon 热门评论样本 | `get_amazon_top_reviews` | `asin`、`country` | `data.reviews[]`、`rating_distribution` |
| 1688 同规格货源候选 | `search_ali1688_items` | `keyword`、`page: 1`、按需 `pageSize` | `data.items[]`、`has_next_page` |
| 1688 货源详情 | `get_ali1688_item_detail` | `itemId` | `data` 中的规格、起订量和阶梯价格 |

```json
{"command":"search_amazon_products","request":{"keyword":"wireless mouse","country":"US","page":1}}
```

```json
{"command":"search_ali1688_items","request":{"keyword":"无线鼠标","page":1,"pageSize":10}}
```

## 字段与口径

- Amazon 搜索列表按 ASIN 去重，取 `product_title`、`product_url`、`product_price`、`currency`、`product_star_rating`、`product_num_ratings`，近月购买提示用 `sales_volume` 原文。榜单名次来自 `rank`；用于比较时记录榜单日期、站点与类目。样本总数与市场全量分开。
- 对需要深入判断的 ASIN 才取详情。核对实际类目、规格、价格、变体和可用评价。商品价格与运费、含税口径分开标记。热门评论用于提炼样本内卖点和问题，原帖链接取真实 `review_link`。
- 1688 先从 `data.items[]` 取 `item_id`、`title`、`product_url`、`price`／`price_info`、`quantity_prices`、`moq` 和 `shop_info`。确认规格后按需查详情的 `skus`、`tiered_price_info`、`moq`、`currency` 和 `delivery_info`。报价要注明对应的规格、批量和单位，和用户提供的真实进货价分列。
- Amazon 续查按已验证的页码入口处理；1688 在返回 `has_next_page=true` 且未达范围时使用同一条件和下一页，带回该查询返回的最新 `paginationContext`（若有）。达到范围、成功空页、整页无新增或失败时停止。

优先读取 `structuredContent`，没有时解析工具文本 JSON。检查 MCP 层错误、业务 `success=true`、`code=200` 和实际数据对象。区分空结果、部分返回、鉴权失败和请求失败。鉴权失败按[配置引导](auth-prompt.md)处理。
