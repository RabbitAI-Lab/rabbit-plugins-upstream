## 交付案例｜工具回包 · 工具输出

### 真实输入节选

人下达排查意图，AI 为定位问题去读真实代码检索命令的完整回包；投喂前只留报错与关键定义：

```log
check_auto_publish.py:18:def chk(name, cond):
check_auto_publish.py:23:def log(msg):
check_auto_publish.py:30:def atomic(path, text):
check_auto_publish.py:41:def write_health(status, detail):
check_auto_publish.py:61:def row_field(text, rid, f):
check_auto_publish.py:74:chk("G0 回写器含 norm_pid 归一化", "def norm_pid" in code)
check_auto_publish.py:101:chk("V2.91 底座在位·真发同批登记入口", "def register_published" in bc)
check_auto_publish.py:102:chk("V2.91 底座在位·看门狗实证反查", "def reconcile" in bc)
```

### 真实产出节选

AI 为完成该意图读取这份材料时，经锚点调用链最小裁剪后的投喂结果：1,838 token → 308 token，省 83.2%，关键信息保留 100.0%，语法错误增量 0。

```log
check_auto_publish.py:18:def chk(name, cond):
check_auto_publish.py:23:def log(msg):
check_auto_publish.py:30:def atomic(path, text):
check_auto_publish.py:41:def write_health(status, detail):
check_auto_publish.py:61:def row_field(text, rid, f):
check_auto_publish.py:74:chk("G0 回写器含 norm_pid 归一化", "def norm_pid" in code)
check_auto_publish.py:101:chk("V2.91 底座在位·真发同批登记入口", "def register_published" in bc)
check_auto_publish.py:102:chk("V2.91 底座在位·看门狗实证反查", "def reconcile" in bc)
check_auto_publish.py:110:    "def event_reconcile" in bc and "LOCK_EX" in bc and "COOLDOWN" in bc)
check_auto_publish.py:111:chk("V2.93 CH 探针带精确版本参数", "--version" in bc and "def _ch_version_candidates" in bc)
check_auto_publish.py:128:chk("V2.96 收费属性闸事前判定入口", "def check_one" in pfc and '"--check"' in pfc)
check_auto_publish.py:130:    "def check_paid_free_routing(sig, role)" in reng
```

> 说明：仅对本地路径与内部编号做脱敏，代码行与裁剪结果保持原样；完整逐格指标见实测总表。
