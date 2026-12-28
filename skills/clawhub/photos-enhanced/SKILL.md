---
name: photos-enhanced
description: 在 iPhone 照片中按画面、日期、相簿、截图文字或订单号找图，并为用户生成编号预览。
---

先提取用户记得的时间、相簿、截图类别、画面和确切文字。若给了日期，把它转成带时区的 ISO 8601 区间，结束日期不包含在内。若只记得主题，用短英文描述画面，保留最有辨识度的物件、颜色、位置关系。图片里的确切文字或号码保留原文。相簿名称先用系统 photos albums 对照 ID。

通过 bash 查看 photos find --help。下面的参数按用户线索组合。图片类别默认含截图。需要缩略图时用 --output 写一个新的工作区 JPEG 路径。结果 items 顺序对应编号，最终回复可用 SmartGoFile 文件卡片供用户查看。

```bash <!-- harness-path: example -->
photos find --query "a water meter next to a yellow pipe" --limit 8 --output matches.jpg
photos find --text "384261579" --type screenshot --limit 8 --output orders.jpg
```

查看结果的 indexed、total、unavailable 和 limited。每次最多补算一批，结果 incomplete 时先说明覆盖范围。继续同样的查询可以补齐后续照片，已索引的照片会复用。索引范围内无命中时，可以放宽时间范围或去掉不确定的修饰。语义结果按相似度排序，靠前照片仍需用户核对。有限授权只覆盖当前可见照片，iCloud 独占资源可能需要先在系统照片打开。

在回复中提供实际匹配信息。需要放大看细节时，先确定照片 ID，再用系统 photos read 导出用户选中的照片。避免把候选贴图逐张交给对话模型。用户要求把选中的照片归类时，复用系统 photos create 和 photos add，系统相簿写入前确定目标与照片。
