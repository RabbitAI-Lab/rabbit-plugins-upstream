## 交付案例｜脚本命令 · Shell

### 真实输入节选

人说「把打包流程跑通」，AI 为执行任务去读真实打包脚本；投喂前只留相关命令段：

```sh
#!/bin/bash

# 创建P-XXX包文件的bash脚本

echo "开始创建P-XXX真实包文件..."

# 确保产物包目录存在
mkdir -p 产物包
```

### 真实产出节选

AI 为完成该意图读取这份材料时，经锚点调用链最小裁剪后的投喂结果：2,584 token → 187 token，省 92.8%，关键信息保留 100.0%，语法错误增量 0。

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

> 说明：仅对本地路径与内部编号做脱敏，代码行与裁剪结果保持原样；完整逐格指标见实测总表。
