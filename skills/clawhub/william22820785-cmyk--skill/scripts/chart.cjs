/**
 * Retired legacy chart entry point. Kept only to explain migration.
 * Project and third-party license notices remain in their original files.
 */
'use strict';

console.error(`chart.cjs 已退役 / chart.cjs is retired (exit 2).
旧版八字、紫微与真太阳时算法已停用；此入口不再支持排盘，不计算、不生成或覆盖任何图盘文件。
The legacy Bazi, Ziwei and true-solar-time algorithms are disabled.
This entry point does not calculate charts or create/overwrite chart files.

请迁移到私有会谈正式流程，阅读 prepare 返回的保存告知，取得用户明确同意后才能 confirm 和 run。
Migrate to the managed-session workflow. Read the storage notice from prepare
and obtain explicit user consent before confirm and run:
  python scripts/session_store.py init --base <PRIVATE_BASE>
  python scripts/session_store.py prepare --base <PRIVATE_BASE>
  python scripts/session_store.py confirm --session <SESSION> --notice-sha256 <NOTICE_SHA256> --explicit-request
  python scripts/session_store.py run --session <SESSION> --kind birth -- --year=2000 --month=2 --day=4 --hour=12

<SESSION> 与 <NOTICE_SHA256> 使用 prepare 返回值；示例生辰为合成数据，请换成已确认的出生资料。
Use the SESSION and NOTICE_SHA256 returned by prepare. The example birth data
is synthetic; replace it with the confirmed birth details.
若安装包缺少 session_store.py，请先升级到含会谈管理的完整包。
If session_store.py is missing, upgrade to a complete package with session management.`);
process.exitCode = 2;
