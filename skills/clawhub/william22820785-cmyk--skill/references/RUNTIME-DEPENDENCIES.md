# 运行依赖与来源 / Dependências e proveniência de execução

本文件适用于 `domestic`，盘点日期 2026-12-09。中文或巴葡 README 可链接至本页；本次不修改 README。机器清单：[RUNTIME-PROVENANCE.json](RUNTIME-PROVENANCE.json)。路径相对于本渠道根目录，SHA-256 对应实际分发文件原始字节。内嵌库共用整个 bundle 的 hash，不冒充单库 hash。

Este documento corresponde ao canal `domestic`, inventariado em 09/12/2026. Os READMEs em chinês ou português do Brasil podem apontar para esta página. O manifesto [RUNTIME-PROVENANCE.json](RUNTIME-PROVENANCE.json) registra caminhos relativos à raiz deste canal e SHA-256 dos bytes distribuídos. Para bibliotecas incorporadas, o hash pertence ao bundle inteiro, não a um pacote extraído fictício.

## 随包组成 / Componentes distribuídos

| 组件 / Componente | 版本 / Versão | 证据状态 / Estado da evidência | 许可 / Licença | 位置 / Local |
| --- | --- | --- | --- | --- |
| lunar-typescript | 1.8.6 | bundled-package-json | MIT | `engine/calculator/node_modules/lunar-typescript` |
| @aceworld/liuyao-algorithm | 0.1.1 | bundled-package-json | MIT | `scripts/node_modules/@aceworld/liuyao-algorithm` |
| lunar-typescript | 1.8.6 | bundled-package-json | MIT | `scripts/node_modules/lunar-typescript` |
| mingyu-core | 0.1.22 | embedded-version-constant | MIT | `scripts/node_modules/@aceworld/liuyao-algorithm/dist/index.js#embedded:mingyu-core` |
| tyme4ts | 未确认 / não confirmada（参考 / referência: 1.5.2） | unconfirmed-embedded-version | MIT | `scripts/node_modules/@aceworld/liuyao-algorithm/dist/index.js#embedded:tyme4ts` |
| lunar-typescript | 未确认 / não confirmada（参考 / referência: 1.8.6） | unconfirmed-embedded-version | MIT | `scripts/node_modules/@aceworld/liuyao-algorithm/dist/index.js#embedded:lunar-typescript` |
| Yiqi-BaZi-ZiWei (adapted) | 未确认 / não confirmada | adapted-source-no-release-version | MIT (existing declaration) | `yiqi-adapted-chart-core` |
| Noto Sans CJK SC derived glyphs | 未确认 / não confirmada | font-source-release-unrecorded | OFL-1.1 | `diagram-font-derived-assets` |

`bundled-package-json` 表示读取随包 metadata；`exact-byte-match-to-bundled-package` 表示与保留包文件逐字节一致；`embedded-version-constant` 表示 bundle 明文常量；`historical-build-source-attribution` 仅表示历史构建归属。`unconfirmed-embedded-version` 的实际版本为 JSON `null`，参考版本不能当作实际版本。每个组件的实际路径、逐文件 hash、许可路径与出处链接完整列在 JSON。

`bundled-package-json` é a versão lida nos metadados distribuídos; `exact-byte-match-to-bundled-package`, igualdade de bytes com uma cópia retida; `embedded-version-constant`, constante visível no bundle; `historical-build-source-attribution`, atribuição pelo histórico local. Em `unconfirmed-embedded-version`, a versão real é `null`; a versão de referência não é confirmação. O JSON contém todos os caminhos, hashes, evidências de licença e links de origem.

## 精确版本和发布 / Versões exatas e publicação

已有 package.json 的运行依赖按同渠道实际随包 package.json 精确固定，既有精确声明保留并记录依据。开发依赖原规格保存在 `packageManifests[].developmentDependenciesNotInstalled`，从发布 metadata 移出；未猜测编译器、类型包或测试依赖版本。历史 lockfile（若有）未修改，根规格可能与新 metadata 不同，不能当作新发布锁运行 `npm ci`。

As dependências de execução foram fixadas pelos package.json realmente incluídos no mesmo canal. Declarações já exatas foram preservadas com sua evidência. As especificações originais de desenvolvimento estão em `packageManifests[].developmentDependenciesNotInstalled`, fora dos metadados de publicação; não foram inventadas versões de compiladores, tipos ou testes. Lockfiles históricos, quando presentes, não foram alterados e podem divergir das especificações revisadas: não são novos locks de publicação para `npm ci`.

发布和用户运行使用现有随包文件。此次没有执行 npm install、postinstall、网络请求、构建或生命周期钩子，没有新增扫描权限。原 scripts 字段作为历史 metadata 保留，不是发布安装指引。Node.js、Python、系统命令和其他本地技能由宿主提供，未被当作本包中已锁定的第三方库。运行脚本的本地 hash 只反映快照完整性，不扩大第三方来源证明的范围。

A execução usa os arquivos já incluídos. Este trabalho não executou npm install, postinstall, chamadas de rede, compilação nem hooks, e não acrescentou permissões de varredura. Os campos scripts permanecem como metadados históricos, não como instruções de instalação. Node.js, Python, ferramentas do sistema e outras skills locais são requisitos do ambiente, não bibliotecas vendorizadas e travadas por este pacote. Os hashes dos scripts locais representam somente integridade do snapshot.

## 许可与证据缺口 / Licenças e lacunas de evidência

第三方 MIT 正文、版权声明和 OFL 等单独许可完整保留；自有代码许可不覆盖其义务。各项证据指向实际存在文件。平铺包 THIRD-PARTY-LICENSES.txt 的 Source 为历史路径，完整正文在汇总文件相应章节，不声称旧目录存在。`fullTextVerified=false` 表示未找到独立完整许可或仅有上游声明，不能等同于已获完整授权证明。

Os textos integrais de MIT, avisos de direitos autorais e licenças separadas como OFL foram preservados. A licença do código próprio não substitui obrigações de terceiros. Nos pacotes achatados, os caminhos Source de THIRD-PARTY-LICENSES.txt são históricos; os textos estão nas seções desse arquivo. `fullTextVerified=false` mantém explícita a falta de texto específico completo ou a existência apenas de declaração, sem alegar autorização integral comprovada.

Yiqi 改编模块没有可确认的独立发布版本。Hotmart 现有上游 README、固定 revision 与映射单独记录；其他渠道未自动获得这些证据。现有 MIT 声明、分发者附标准条款与作者额外授权是不同事实。Noto 派生字形未记原字体具体 release。本 JS 清单也不表示非 JS 奇门 Python 改编代码完成来源审查。

Os módulos adaptados de Yiqi não têm versão de publicação independente confirmada. O README, revisão e mapeamentos já presentes na Hotmart são registrados separadamente, sem transferir essa evidência aos outros canais. Declaração MIT, termos padrão anexados pelo distribuidor e autorização adicional do autor são fatos distintos. A versão exata da fonte Noto original não está registrada. O inventário de JS também não conclui a revisão de origem do código Python adaptado de Qimen.

## 离线校验与冻结前刷新 / Verificação offline e atualização antes do congelamento

在集成工作区执行 `python -B qa-deps/verify_runtime_provenance.py --workspace .`；单根目录加 `--root CAMINHO_DA_RAIZ`。仅用 Python 标准库，检查精确版本、metadata、许可路径、hash、package.json 和 JS 覆盖。普通模式报告来源 warnings，`--strict-provenance` 遇到任一缺口返回非零。普通通过仅表示本地清单一致。

No workspace de integração, execute `python -B qa-deps/verify_runtime_provenance.py --workspace .`; para uma raiz, use `--root CAMINHO_DA_RAIZ`. O verificador usa somente a biblioteca padrão do Python e confere versões, metadados, caminhos de licença, hashes e cobertura de package.json/JS. O modo normal apresenta lacunas como warnings; `--strict-provenance` retorna código diferente de zero quando há lacunas. Aprovação normal significa somente consistência local.

冻结前 main 可运行 `python -B qa-deps/refresh_runtime_provenance.py --workspace .`。该工具仅写各根目录的 RUNTIME-PROVENANCE.json 与 RUNTIME-DEPENDENCIES.md；幂等刷新第三方依赖及必要证据的 hash，不安装、不执行随包脚本、不更改 package.json、NOTICE、许可或版本判断。若版本 metadata 或许可内容变动则要求重新盘点，不静默接受。已按用户通知完成冻结状态刷新；后续仅依赖或证据变化时重跑。

Antes do congelamento, main pode executar `python -B qa-deps/refresh_runtime_provenance.py --workspace .`. A ferramenta escreve somente RUNTIME-PROVENANCE.json e RUNTIME-DEPENDENCIES.md, atualizando hashes de dependências de terceiros e evidências necessárias de modo idempotente. Não instala dependências, não executa scripts distribuídos e não altera package.json, NOTICE, licenças ou conclusões de versão. Mudanças nos metadados de versão ou no conteúdo das licenças exigem nova revisão. A atualização final corresponde ao estado congelado confirmado pelo usuário.

<!-- runtime-provenance-sha256: 5f42703cdeaac3294c27cb1956fd5d3ec5818cd00e35626f8205d2a1b645065b -->
依赖清单 SHA-256 / SHA-256 do manifesto: `5f42703cdeaac3294c27cb1956fd5d3ec5818cd00e35626f8205d2a1b645065b`.
只对第三方可执行依赖及必要证据记录 hash；runtime_check.py、资源 pin、QA 工具与本说明不进入 SBOM hash 范围。
Somente dependências executáveis de terceiros e evidências necessárias recebem hashes; runtime_check.py, pins, ferramentas de QA e este documento ficam fora desse escopo.

本清单不是漏洞扫描、上游权利担保或供应链安全认证。出处链接仅供后续查阅，本次未联网验证。

Este inventário não é varredura de vulnerabilidades, garantia de direitos de terceiros ou certificação de segurança da cadeia de fornecimento. Os links de origem servem para consulta posterior e não foram acessados neste trabalho.
