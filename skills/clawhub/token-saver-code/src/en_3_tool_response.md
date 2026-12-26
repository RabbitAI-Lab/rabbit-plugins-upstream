## 交付案例｜Tool outputs · 工具输出

### Input

A user asks the AI to diagnose an issue; the AI reads the raw output of a real code-search command, and only key definitions and errors are kept before feeding it in:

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

### Output

Anchor call-chain minimal slice fed to the AI while it reads this material to fulfill the intent: 1,838 tokens -> 308 tokens, 83.2% reduction, 100.0% key-information retention, syntax error delta 0.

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

> Note: only local paths and internal IDs are redacted; code lines and the actual slice are unchanged.
