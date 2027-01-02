"""
v2.4.8 稳定版（2027-01-02）
这是 pdf-invoice-stat skill 的单一版本真相源（SSOT）。
所有文档和代码应从此导入 __version__。

v2.4.8 = v2.4.7 + 文档/元信息同步修正（代码零改动）
  - 退票费属价外费用，不征增值税：金额=价税合计、税额=0、税率列留空
  - 铁路电子客票无销售方栏，填「中国铁路（铁路客运服务）」作口径标注
  - 5 份文档（CHANGELOG/README/SKILL/RELEASE_NOTES/_meta.json）的版本号·发布日·目录结构·已知问题对齐 v2.4.7 实际内容
  - 全部 .py 字节不变，invoice_extractor.py md5 基线 d10b149b3b0528473e10795aa132bb20 保持
支持 PDF / XML / OFD / ZIP / RAR 五种格式，PDF 主路径核心逻辑未变。
"""
__version__ = "2.4.8"
__version_info__ = (2, 4, 8)
__release_date__ = "2027-01-02"
__status__ = "stable"
__description__ = "PDF/XML/OFD/ZIP/RAR 增值税发票提取 v2.4.8（稳定版）"
__formats__ = ["PDF", "XML", "OFD", "ZIP", "RAR"]
