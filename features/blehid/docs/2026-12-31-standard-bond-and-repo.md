# HaaS EDU K1 BLE HID 键盘 — 标准 Bond 策略与项目仓库整理方案

- 日期：2026-12-31
- 状态：**已确认（2026-12-31 15:14）** — 用户确认按方案执行：标准 bond 策略 + `features/blehid/` 功能集仓库整理
- 适用项目：`F:\work-data\haas`（HaaS EDU K1 / HaaS1000，AMP QuickJS BLE HID 键盘）

## 1. 目标

1. 将 BLE HID 配对与 bond 管理调整为业界标准模式：bond 持久化、允许新配对覆盖旧 bond、连接后主动请求加密、仅在用户显式操作时清除 bond。
2. 整理 `F:\work-data\haas` 目录，建立清晰的项目仓库结构，把自研源码、文档与调试/构建脚本纳入版本管理，把上游 SDK、工具链、备份和大体积二进制排除在版本库之外。

## 2. 改动范围

### 2.1 功能目录划分（blehid 为计划开发的功能集）

BLE HID 相关内容统一收拢在顶层仓库的 `features/blehid/`，作为**功能集（feature pack）**自包含维护，后续新功能按同样模式各建目录：

```text
F:\work-data\haas\
├── features/blehid/            ← BLE HID 功能集（权威归属）
│   ├── app/                    ← JS 应用（app.js / app.json）
│   ├── patches/                ← 依赖的 SDK 补丁（从 haas-js 导出）
│   │   ├── 0001-...patch
│   │   └── BASELINE.md         ← 基线 commit、补丁顺序、应用命令
│   ├── docs/                   ← 本功能的设计方案、进度日志、调试记录
│   └── README.md               ← 功能说明、构建/烧录/验证步骤
├── tools/                      ← 跨功能共用脚本（ymodem、串口终端等）
└── README.md
```

职责划分：

- `features/blehid/app/`：JS 应用权威副本；构建时同步到 `haas-js/.../prebuild/data/data/jsamp/` 打包 littlefs。
- `features/blehid/patches/`：该功能依赖的 SDK 补丁（QuickJS `BT_HOST` HID 原生方法、`settings_kv` bond 加载修复、GCC15 兼容等）；换基线时按 `BASELINE.md` 重新应用。
- `features/blehid/docs/`：现有 `docs/plans/2026-12-31-haas-*` 两个文档迁入此目录；功能相关的调试日志也可归档于此。
- `tools/`：与具体功能无关的通用脚本（`ymodem.py`、烧录辅助、串口监控），供多个功能集复用。

这样每个计划开发的功能都是一个自包含目录：代码、补丁、文档、验证步骤在一起，便于单独评审、迁移与复用；共用脚本放 `tools/` 避免重复。

### 2.2 标准 Bond 策略

| 路径 | 改动 |
|---|---|
| `haas-js/solutions/amp_demo/package.yaml` | 打开 `CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE`、`CONFIG_BT_KEYS_OVERWRITE_OLDEST`，将 `CONFIG_BT_MAX_PAIRED` 设为 3；保持 `CONFIG_BT_ECC=1`、`CONFIG_BT_SMP_ENFORCE_MITM=0`、`CONFIG_BT_BONDABLE=1`、`CONFIG_BT_SETTINGS=1` |
| `haas-js/components/ble_host/include/ble_default_config.h` | 仅核对默认值与 `package.yaml` 覆盖关系；本方案以 `package.yaml` 的 `def_config` 为唯一配置入口，不直接改默认头 |
| `haas-js/components/amp/engine/quickjs_engine/addons/wireless/bt_host/module_bt_host.c` | 新增原生方法 `security(level)`，映射到 `ble_stack_security(conn_handle, level)`；保留 `kv_del(key)` 作为显式调试/复位接口 |
| `haas-js/components/amp/jslib/src/bt_host.js` | 增加 `security(level)` 封装；用 `qjsc.exe` 重新生成 `jslib/bytecode/jslib_bt_host.c` |
| `haas-js/hardware/chip/haas1000/prebuild/data/data/jsamp/app.js` | `disconnect` 回调移除自动 `kv_del`；`connect` 回调调用 `kb.security(2)` 主动请求加密；提供显式清 bond 入口（REPL 可调 `kb.clearBond()`，或长按按键触发） |
| `haas-js/components/ble_host/ble_profiles/hids.c` | 仅核对 `GATT_PERM_READ_AUTHEN` 与 Just Works 加密等级的匹配关系；当前按键已可正常上报，不预先修改权限 |

### 2.3 仓库与文件整理

| 路径 | 处理 |
|---|---|
| `F:\work-data\haas\`（顶层） | 新建轻量项目 Git 仓库，**这是本项目自研内容的唯一归属仓库** |
| `F:\work-data\haas\features\blehid\` | BLE HID 功能集：`app/`（JS 应用权威副本）、`patches/`（SDK 补丁 + `BASELINE.md`）、`docs/`（方案/进度/调试记录）、`README.md` |
| `F:\work-data\haas\tools\` | 跨功能共用脚本（`ymodem.py`、烧录辅助、串口终端），从顶层散落文件与临时目录整理归位 |
| `F:\work-data\haas\haas-js\` | `alibaba/AliOS-Things` 的检出（基线 `a99f2070`，与用户 fork `github.com/wy3/AliOS-Things` 的 `master` HEAD 完全一致）；remote 改为 **fork（origin=wy3 fork，upstream=alibaba 上游）**，SDK 改动提交到 fork 的专用分支 `feature/blehid` 并推送到用户自己的 fork，作为自研 SDK 改动的权威归属 |
| `F:\work-data\haas\haas1000-demo\` | 保留为独立上游参考仓库，不并入新仓库 |
| 顶层散落日志（`pair_log*.bin`、`bootlog_*.txt`、`conn_log*.bin`、`watch_*.txt` 等） | 归档到 `logs/archive/`（不入库），保持工作区整洁 |
| `.bak` 文件、生成产物（`macro_defines.h`、`*.o`、`out/`、`littlefs.bin` 等） | 加入 `.gitignore`，删除临时 `.bak` |
| `arm-toolchain/`、`haas-backup/`、`firmware/`、`_cp210x/`、`haas-js/`、`haas1000-demo/` | 加入顶层 `.gitignore`，以 README 记录获取与恢复方式 |

## 3. 系统流程与状态流转

### 3.1 首次配对

```text
广播 (ADV_IND, UUID 0x1812)
  → 主机连接
  → 设备 connect 回调调用 kb.security(2)，发送 SMP Security Request
  → 主机无 LTK，发 SMP Pairing Request
  → LE Secure Connections + Just Works 配对（CONFIG_BT_ECC=1）
  → 双方生成并保存 LTK（设备端写入 bt/keys/... 持久化 KV）
  → 链路加密 (encrypt 0x01)
  → 主机枚举 HID 服务并订阅 CCC
  → KEY1 按下 → hids_key_send → HID Input Report notify
```

### 3.2 已配对重连

```text
广播 → 主机连接 → 主机用保存的 LTK 请求加密
  → 设备 settings_kv_load 从 KV 加载 bt/keys/...，回复 LTK
  → 链路加密 → CCC 恢复 → 按键上报
```

### 3.3 主机删除设备后重新配对

```text
广播 → 主机连接 → 设备发 Security Request
  → 主机无 LTK，发新的 SMP Pairing Request
  → 设备 update_keys_check 允许未认证 Just Works 覆盖旧 bond
     （CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE=1）
  → 多槽位 bond 池允许写入/替换旧记录
     （CONFIG_BT_MAX_PAIRED=3, CONFIG_BT_KEYS_OVERWRITE_OLDEST=1）
  → 新 LTK 保存并加密 → 按键上报
```

### 3.4 加密失败与用户主动清 bond

```text
加密失败 / 配对失败（密钥缺失）
  → 协议栈 smp_pairing_complete 清理该 peer 的 keys
  → 允许下一次配对重建 bond

用户主动清 bond（长按配对键或 REPL 调用 kb.clearBond()）
  → 删除 bt/keys/...、bt/sc/...、bt/ccc/...
  → 重新广播，等待新配对
```

`disconnect` 不再清理 bond，避免主机仍持有 LTK 而设备端已删除造成的状态不一致。

## 4. 实现步骤

1. 在 `package.yaml` 中补齐标准 bond 配置宏；重新编译 `amp_demo@haaseduk1`，确认 ELF 与编译宏生效。
2. 在 `module_bt_host.c` / `bt_host.js` 中增加 `security(level)`，重新生成 `jslib_bt_host.c`。
3. 修改 `app.js`：移除 disconnect 中的 `kv_del`，在 connect 中调用 `kb.security(2)`，提供 `clearBond()`。
4. 重新打包 `littlefs.bin` 并同步到 `release_bin` / `write_flash_tool/ota_bin`。
5. 按正确 A/B 分区流程烧录：当前运行分区的 **backup 分区**写入新 RTOS，切换启动分区并重启；`littlefs.bin` 烧到共享 `0xB32000`。
6. 验证首次配对、重启重连、Windows 删除设备后重新配对、手机配对、按键输入与 LED 状态。
7. 仓库整理：`haas-js` 的 remote 改为 fork 模式（origin=wy3 fork、upstream=alibaba），在 fork 创建 `feature/blehid` 分支提交 SDK 改动（推送需用户确认）；顶层建 `.gitignore` 与 `README.md`，归档日志到 `logs/archive/`，创建 `features/blehid/` 功能集（app/patches/docs），整理 `tools/`。顶层仓库提交前先向用户说明拟定提交消息。

## 5. 验证方式

- 构建：`scons --board=haaseduk1` 通过；`arm-none-eabi-nm` 确认 `bt_smp_start_security`、`smp_public_key`、`smp_dhkey_check`、`native_bt_host_security` 等符号存在。
- 串口：启动日志出现 `kbd: start adv success`，`ADV=true`，`typeof kb.security == 'function'`，`typeof kb.clearBond == 'function'`。
- Windows：首次配对 `PAIR OK`、设备端 `encrypt 0x01` 且保存 `bt/keys/...`；PnP 出现 `HID Keyboard Device` 且状态 OK；按 KEY1 输入 `a`。
- 删除设备重配：在 Windows 设置中删除 `HaaS-HID-KBD` 后不手动清设备端 KV，直接重新添加设备 → 应配对成功并收到按键。
- 重启重连：板子重启后 Windows 自动用已存 LTK 加密重连，不重复配对。
- 仓库：`git status` 不含日志、备份与工具链大文件；README 能独立说明构建、烧录与调试步骤。

## 6. 风险与影响

- `hids.c` 当前对 Report Input 使用 `GATT_PERM_READ_AUTHEN`（要求认证级 L3），而 Just Works 仅提供加密级 L2；目前 Windows 实测可正常上报按键，若启用主动 Security Request 后出现权限不符，需将该权限核对并调整为 `GATT_PERM_READ_ENCRYPT`。此风险在验证阶段确认，不预先改动。
- 开启 bond 覆盖后，旧主机保存的旧 LTK 可能失效，需要重新配对；这是删除设备后重配的正常前提。
- `CONFIG_BT_MAX_PAIRED=3` 会增加 KV 键数量；当前 littlefs/KV 空间充足，需确认重启加载正常。
- `haas-js` 基于上游基线 `a99f2070`（与 fork `wy3/AliOS-Things` master 一致），SDK 改动在 fork 的 `feature/blehid` 分支维护；与上游同步时需 rebase 并回归验证。
- fork 是公开 GitHub 仓库，提交前确保不含令牌、密钥等敏感信息。
- 顶层建仓库和日志归档只改版本管理与目录组织，不改变现有烧录工具链与 HaaS Studio 插件。
- `haas-js` 工作区不作为自研代码的长期归属：其 `.git` 指向上游 `alibaba/AliOS-Things`（用户不拥有），业务改动只以补丁形式保存在顶层仓库；若上游更新基线，需按 `BASELINE.md` 重新应用补丁并回归验证。

## 7. SDK 改动维护方式（fork 分支 + 功能集）

`haas-js` 的基线 `a99f2070` 与用户 fork `github.com/wy3/AliOS-Things` 的 `master` HEAD 一致，SDK 改动直接在 **fork 分支** 上维护（这是自研 SDK 改动的权威归属），`features/blehid/patches/` 仍保留一份补丁集作为顶层仓库的可审查快照：

```text
F:\work-data\haas\                      ← 项目仓库（git init，文档/脚本/功能集归属）
├── features/
│   ├── blehid/                        ← BLE HID 功能集
│   │   ├── app/                       ← app.js / app.json（权威副本）
│   │   ├── patches/                   ← fork 分支补丁快照 + BASELINE.md
│   │   ├── docs/                      ← 方案、进度、调试记录
│   │   └── README.md
│   └── <future-feature>/              ← 后续功能按同样结构各建目录
├── tools/                             ← 通用脚本（ymodem、串口、烧录辅助）
└── README.md

F:\work-data\haas\haas-js\              ← SDK 工作区
├── remotes: origin = wy3/AliOS-Things（fork，可推送）
│           upstream = alibaba/AliOS-Things（上游，只读）
└── branch: feature/blehid（基于 a99f2070，SDK 改动提交于此并推送 fork）
```

维护流程：

1. **修改 SDK 代码**：在 `haas-js` 工作区改，提交到 `feature/blehid` 分支。
2. **推送 fork**：`git push origin feature/blehid` 推到用户自己的 fork，远端可审查、可回溯。
3. **同步快照**：推送后导出补丁快照到 `features/blehid/patches/` 并更新 `BASELINE.md`（记录 fork 分支 HEAD），顶层仓库保持可独立审查的记录；JS 应用以 `features/blehid/app/` 为权威副本，构建时同步回 `prebuild/data/data/jsamp/`。
4. **重建环境**：clone fork → checkout `feature/blehid` 即得可编译工作区。
5. **上游更新**：从 `upstream` 拉取新基线，rebase/合并 `feature/blehid`，回归验证后更新 `BASELINE.md`。
6. **新功能**：在 fork 上按 `feature/<name>` 建分支；顶层仓库按功能集目录组织。
