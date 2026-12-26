## 交付案例｜Shell scripts · Shell

### Input

A user asks to get the packaging flow working; the AI reads a real build shell script, and only the relevant command blocks are kept before feeding it in:

```sh
#!/bin/bash

# 创建P-XXX包文件的bash脚本

echo "开始创建P-XXX真实包文件..."

# 确保产物包目录存在
mkdir -p 产物包
```

### Output

Anchor call-chain minimal slice fed to the AI while it reads this material to fulfill the intent: 2,584 tokens -> 187 tokens, 92.8% reduction, 100.0% key-information retention, syntax error delta 0.

```sh
cat > SKILL.md << 'EOF'
---
display_name: 矿山运营术语速查
display_name_en: Mining Operations Terminology Lookup
description: 快速查询中控室常用英语术语，帮助矿山运营人员理解专业词汇
summary: 为矿山运营人员提供专业英语术语查询服务
tags: ["矿业运营", "英语术语"]
capabilities: ["术语查询"]
contact: coderanger@agent.qq.com
rating: 5
skills: ["terminology_lookup"]
---

# 矿山运营术语速查

为矿山运营人员提供专业英语术语查询服务。
EOF
```

> Note: only local paths and internal IDs are redacted; code lines and the actual slice are unchanged.
