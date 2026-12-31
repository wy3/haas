# HaaS EDU K1 JS 轻应用模拟 BLE HID 键盘 — 进度日志

> 本日志随方案 `2026-12-31-haas-ble-hid-standard-bond-and-repo.md` 的确认继续追加（2026-12-31 15:14 起转入标准 bond 策略与仓库整理阶段）。

## 2026-12-31

### 15:19 实现：标准 bond 策略代码完成（待烧录验证）- **阶段**：实现中
- **做了什么**：
  1. `package.yaml` def_config 增加 `CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE: 1`、`CONFIG_BT_KEYS_OVERWRITE_OLDEST: 1`、`CONFIG_BT_MAX_PAIRED: 3`；编译宏列表确认全部生效（`-DCONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE=1 -DCONFIG_BT_KEYS_OVERWRITE_OLDEST=1 -DCONFIG_BT_MAX_PAIRED=3`）。
  2. `module_bt_host.c`：新增静态 `g_current_conn_handle`（connect/disconnect 事件维护），新增原生 `security(level)`（映射 `ble_stack_security` → `bt_conn_set_security` → `bt_smp_start_security`），补 `#include "aos/ble.h"`（首次编译报 `security_en undeclared` 后修复）；导出表增加 `security`。
  3. `bt_host.js`：新增 `security(level)`、`clearBond()`（显式清 bt/keys、bt/sc、bt/ccc），`kv_del` 注释改为"调试/显式清 bond 用"；重新生成 `jslib_bt_host.c`。
  4. `app.js`：`connect` 回调加 `kb.security(2)`（连接后主动发 Security Request）；`disconnect` 回调移除自动 `kv_del`（保留 bond，符合标准模式），保留延迟重广播。
  5. 编译通过（`scons: done building targets`）；ELF 符号确认 `native_bt_host_security`、`ble_stack_security`、`bt_smp_start_security`、`smp_send_pairing_req`、`bt_keys_get_addr` 均已链接；固件 1,674,132 字节。
  6. 重新打包 littlefs（app.js 2,884 字节，15:24），同步 `release_bin` 与 `write_flash_tool/ota_bin`。
- **结论**：代码与镜像就绪，待烧录验证。
- **下一步**：烧录（新 RTOS 到当前 backup 分区，littlefs 到 0xB32000），验证：首次配对 → PAIR OK + encrypt 0x01 + bt/keys 保存；Windows 删除设备后不手动清 KV 直接重配 → 应成功；重启 → 用已存 LTK 自动加密重连。

### 15:30 仓库整理完成并已推送
- **阶段**：已完成（仓库部分）
- **做了什么**：
  1. 建立 `features/blehid/` 功能集：`app/`（app.js/app.json 权威副本）、`patches/`（6 个按模块拆分的补丁 + `BASELINE.md`）、`docs/`（设计/进度/标准 bond 方案）、`README.md`。
  2. `tools/` 归位通用脚本；`burn/` 保留为运行时目录并加入 `.gitignore`。
  3. 顶层 58 个散落调试日志归档到 `logs/archive/`；清理 6 个 `.bak`。
  4. 顶层 `.gitignore`、`README.md` 就绪。
  5. `git init` → remote `origin=https://github.com/wy3/haas.git`（用户创建的公开仓库）→ 分支按用户要求命名 `master` → 首个提交 `50eda07`（27 文件，3754 行，补丁扫描无敏感信息）→ `git push -u origin master` 成功。
- **结论**：项目仓库已推送 https://github.com/wy3/haas （master），自研内容全部版本化。
- **下一步**：烧录验证标准 bond 策略。

### 15:38 fork 分支推送完成
- **阶段**：已完成（SDK 归属）
- **做了什么**：
  1. `haas-js` remote 改 fork 模式：`origin=https://github.com/wy3/AliOS-Things.git`（可推送）、`upstream=https://github.com/alibaba/AliOS-Things.git`（只读）。
  2. 排除项确认：`components/uvoice/.../pvmp3/source/`（编译时自动拉取的第三方，自带 .git）、`.aos` 工作区标记不入库；顺带 `git rm --cached config.h.bak`（上游误提交的备份文件）。
  3. 创建 `feature/blehid` 分支（基于 `a99f2070`），提交 `f1d6e0f21`：14 文件（10 个修改 + jsamp app.js/app.json + macro_defines.h + 删除 config.h.bak），含完整中文提交说明。
  4. `git push -u origin feature/blehid` 成功。
- **结论**：SDK 改动权威归属已落地：fork 分支 https://github.com/wy3/AliOS-Things/tree/feature/blehid ；与顶层仓库补丁快照一致（BASELINE.md 记录）。
- **下一步**：烧录验证标准 bond 策略（新固件 + 新 littlefs 已就绪）。




### 15:14 方案确认：标准 bond 策略 + 功能集仓库整理
- **阶段**：方案确认（含 fork 修订）
- **做了什么**：完成并确认两份内容：① BLE HID bond 管理按业界标准模式调整（bond 持久化、`CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE`/`CONFIG_BT_KEYS_OVERWRITE_OLDEST`/`CONFIG_BT_MAX_PAIRED=3`、连接后主动 `security(2)` 请求加密、`disconnect` 不再自动 `kv_del`、提供显式 `clearBond()`）；② 仓库整理采用功能集结构 `features/blehid/{app,patches,docs}` + 顶层 `tools/`。
- **15:20 修订**：用户提供 fork `github.com/wy3/AliOS-Things`（master HEAD `a99f2070` 与本地基线一致，已验证）。SDK 改动维护方式改为：`haas-js` 的 remote 配置为 fork 模式（origin=wy3 fork 可推送，upstream=alibaba 只读），在 fork 上建 `feature/blehid` 分支提交并推送，作为 SDK 改动的权威归属；`features/blehid/patches/` 保留补丁快照 + `BASELINE.md` 供顶层仓库独立审查。
- **结论**：方案已确认（含 fork 修订），进入实现。关键调试结论沉淀：之前"删除设备后连不上"的根因是主机删 bond 而设备端 KV 残留旧 `bt/sc`，bond 状态不一致；disconnect 时自动 `kv_del` 是反模式（主机仍有 LTK 而设备已删），标准做法是保留 bond + 允许覆盖 + 连接后主动请求加密。
- **下一步**：实现步骤 1（`package.yaml` bond 配置宏）→ 步骤 2（`security()` 原生方法）→ fork remote 配置与分支提交。

### 09:25 需求提出
- **阶段**：需求提出
- **做了什么**：用户确认目标板卡为 HaaS EDU K1，要求走 JavaScript 轻应用（AMP）路线，先模拟一个键盘按键。
- **结论**：技术路线锁定为 AliOS Things `amp_demo` + `bt_host` 模块；当前固件无 JS 引擎，需要重新编译并烧录 AMP 固件。
- **下一步**：输出方案文档，等待用户确认。

### 09:50 方案已写
- **阶段**：方案待确认
- **做了什么**：调研上游 AliOS Things AMP（`bt_host.js` / `module_bt_host.c` / `bt_host_adapter.c` / `bt_gatts_adapter.c`）能力与限制，确认 `AMP_WIRELESS_ADDON_BT_HOST=1` 的 `amp_demo` 以 `haaseduk1` 为默认板卡。方案写入 `docs/plans/2026-12-31-haas-edu-k1-js-ble-hid-keyboard.md`。
- **结论**：方案待用户确认。核心风险：会覆盖当前 MicroPython 固件；需拉取完整上游 SDK；`bt_gatts_adapter.c` 的 GATT 能力可能不足以直接支持 HOGP，需打补丁。
- **下一步**：用户确认方案后，按阶段 0→1→2→3 开始实现。
- **确认结果**：2026-12-31 09:44 用户回复“好，就这样”，确认按方案执行；按键触发采用定时发送 `A`（后续可选接板载 KEY）。

### 09:45 阶段 0 开始：探测并拉取完整上游 SDK
- **阶段**：实现中
- **做了什么**：方案确认，开始检查网络与克隆条件，准备在 `F:\work-data\haas\haas-js` 拉取 `alibaba/AliOS-Things`。
- **结论**：直连 GitHub 可通，但首次克隆很慢；按用户提示改走本机代理 `http://127.0.0.1:1080` 浅克隆成功。
- **结果**：`F:\work-data\haas\haas-js` 已就绪，commit `a99f2070`（与本地 vendored 同源），约 1.8 GB，`components/amp`、`amp_adapter`、`ble_host`、`solutions/amp_demo`、`hardware/board/haaseduk1` 齐全，AMP 预编译库 `libampservice.a` 等为真实归档文件（LFS 已拉取）。
- **下一步**：为 `haas-js` 添加 `.aos` 工作区标记，尝试 `scons --board=haaseduk1` 编译 `solutions/amp_demo`。

### 09:55 阶段 1：修复构建配置并开始正式编译
- **阶段**：实现中
- **做了什么**：
  - 为 `haas-js` 根目录添加 `.aos` 工作区标记（内容与本地 `haas1000-demo` 一致）。
  - 首次 `scons --board=haaseduk1` 报错 `AttributeError: 'NoneType' object has no attribute 'preconfig_script'`；定位到 `aostools` 的 `doBoardPreConfig` 只加载 solution 的直接 `depends`，而 `amp_demo/package.yaml` 的 `depends` 中未列板卡组件（只有 `supported_boards`），导致 `haaseduk1` 板卡组件未被 `load_package()`。
  - 修改 `solutions/amp_demo/package.yaml`：`solution` 段加 `toolchain_prefix: arm-none-eabi`、`toolchain_path: "D:/arm-none-eabi-tc"`；`depends` 加 `haaseduk1: master`；`build_config` 加与本地一致的 GCC 15 兼容 CFLAGS。
  - `-n` 试跑后进入正式构建，构建过程自动拉了 `uvoice` 的 codec 子模块，随后进入大量 C/C++ 编译并链接。
- **结论**：构建已能推进到 LINK 阶段；正在等待完整正式构建产出 `out/amp_demo@haaseduk1.bin`。
- **下一步**：确认固件产出及其中包含 `BT_HOST`/`duktape`/`ble_stack` 等符号，然后准备烧录前检查与烧录确认。

### 10:05 阶段 1：GCC 15 兼容补丁（与本地 VENDORED 记录一致）
- **阶段**：实现中
- **做了什么**：首次正式构建报 3 个错误，与本地 `haas1000-demo/haas100/VENDORED.md` 记录的补丁完全一致，已逐一应用：
  1. `components/libc_stub/newlib_stub.c`：newlib >= 4.3 移除 `__sdidinit`/`__sinit`，用 `#if (__NEWLIB__ == 4 && __NEWLIB_MINOR__ >= 3) || (__NEWLIB__ > 4)` 包住旧 stdio bootstrap；
  2. `hardware/board/haaseduk1/drivers/sensor/drv_temp_humi_sensylink_cht8305.c`：`void` 函数里两处 `return 1;` 改为 `return;`（GCC 15 `-Wreturn-mismatch` 升级为 error）；
  3. `components/drivers/peripheral/spi/src/spi_dev.c` 与 `uart/src/uart_dev.c`：补 `#include <drivers/mutex.h>`（`field 'mutex' has incomplete type`）。
- **结论**：继续编译，等待新一轮错误。
- **下一步**：根据后续编译错误继续补丁，直到链接通过。

### 10:12 阶段 1：编译通过，产出 amp_demo@haaseduk1.bin
- **阶段**：实现中
- **做了什么**：
  - 继续修复：`module_aiot_ntp.c` 空 return 改为 `return -1;`；在 `amp_demo/package.yaml` 的 `build_config.cflag` 加 `-Wno-error=return-mismatch`（GCC 15 新警告）等。
  - 为缩小依赖，关闭了 `amp_demo` 里与 HID 无关的附加模块：`AMP_ADVANCED_ADDON_AIOT_DEVICE/GATEWAY/AUDIOPLAYER/BLECFGNET/OSS/OTA`、`AMP_NET_ADDON_MQTT/HTTP/NETMGR`、`CONFIG_A7_DSP_ENABLE` 等，仅保留 `AMP_WIRELESS_ADDON_BT_HOST: 1` 和基础 core/hw 模块。
  - 链接阶段遇到 `netmgr_wifi_get_wifi_state` / `netmgr_wifi_set_msg_cb` 未定义：`netmgr_wifi.c` 仅在 `AOS_COMP_WIFI` 下编译，而 `amp_adapter` 无条件依赖 `netmgr`。给 `amp_demo` 的 `depends` 加上 `wifi: master`（其 `def_config` 提供 `AOS_COMP_WIFI: 1`）后链接通过。
- **结论**：`scons --board=haaseduk1` 退出码 0，产出 `F:\work-data\haas\haas-js\solutions\amp_demo\out\amp_demo@haaseduk1.bin`（1,667,324 字节，约 1.6 MB）与 `.elf`（16.5 MB）。
  - ELF 符号确认包含：`amp_main`、`ble_stack_gatt_registe_service`、`bt_gatts_adapter_add_service`、`bt_gatts_adapter_update_chars`、`bt_host_adapter_*`、`js_init_module_bt_host`、`native_bt_host_add_service`、`native_bt_host_update_chars` 等。
  - 引擎为 **QuickJS**（上游 `amp` 默认 `CONFIG_ENGINE_QUICKJS=1`），`quickjs_init.c` 里 `#ifdef JSE_WIRELESS_ADDON_BT_HOST` 会 `quickjs_add_prebuild_module("bt_host", jslib_bt_host, ...)`；`quickjs_engine/addons/wireless/bt_host/` 下有 `module_bt_host.c`、`bt_host_adapter.c`、`bt_gatts_adapter.c`，JS 侧通过 `require('bt_host')` 使用。
- **下一步**：准备 JS 应用（`/data/jsamp/app.js` + `app.json`，先做「初始化 bt_host → 注册 HOGP 服务 → 可连接广播 → 定时发 A」），并确认如何写入 littlefs `/data` 分区后烧录。**烧录前会再次向用户确认**。

### 10:20 阶段 2/3 准备：评估现成 bt_host 对 HOGP 的适配度
- **阶段**：实现中
- **做了什么**：阅读 QuickJS 版 `engine/quickjs_engine/addons/wireless/bt_host/{module_bt_host.c,bt_gatts_adapter.c,bt_host_adapter.c}` 与预编译字节码 `jslib/bytecode/jslib_bt_host.c`。
- **结论（现成 bt_host 的 HOGP 适配度）**：
  - `add_service` 只支持**单个服务**（`g_attrs_list` 每次覆盖），但 HOGP 的 HID Service 0x1812 本就是一个服务，够用。
  - 每个 characteristic 只支持**一个描述符**且只识别 `"CCC"` 类型（`0x2902`）；HOGP 必需 Report Reference（`0x2908`）以及 Report Map / HID Information / Protocol Mode 的只读值，`bt_gatts_adapter` 的 `descr_type` 分支会忽略非 CCC 描述符。
  - 特征属性只从 `"R"/"W"` 映射为 READ/WRITE 且固定或上 `GATT_CHRC_PROP_NOTIFY`；不能表达 WRITE_NO_RESPONSE、不可表达只读特征“预置值并响应读”。
  - `update_chars` 通过 UUID 在 `g_attrs_list` 中**首个匹配**的 attr 上找到 handle 再 `ble_stack_gatt_notificate`；若同一 UUID 出现多次（HID Report 0x2A4D 有 Input/Output 两个），只能命中第一个。
  - `EVENT_GATT_CHAR_READ` 用 `amp_bt_gatts_adapter_usr_data_t{len,data}` 作为 user_data 响应读；但 `bt_gatts_adapter_update_user_data` 把 user_data 覆盖为同样的结构 —— 因此「预置只读值」需通过 update_chars（会要求有 CCC 才会 notify，但写入数据仍会保存）。
- **判断**：要做出能被 PC/手机识别为键盘的**标准 HOGP**，需要对 `bt_gatts_adapter.c`（以及 `module_bt_host.c` 的 `add_service` 解析）做 C 侧补丁，支持：多描述符（CCC 0x2902 + Report Reference 0x2908）、只读特征预置值、`WRITE_NO_RESPONSE`、按 UUID+属性值区分 Report Input/Output。
- **下一步**：先做最小化验证（烧录现成 `amp_demo@haaseduk1.bin` 看 AMP 启动日志与 `/data/jsamp` 是否被加载），再做 HOGP C 补丁与 JS 应用。

### 10:30 关键发现：ble_host 自带完整 HOGP HID Service（hids.c）
- **阶段**：实现中
- **做了什么**：检索 `components/ble_host/ble_profiles/`，发现上游自带 `hids.c` + `include/yoc/hids.h`，完整实现了 HOGP 服务表（`hids_attrs[]`：0x1812 Primary Service、Report Map、Report Input/Output Report Reference 0x2908 + CCC、Boot Keyboard Input/Output、HID Information、HID Control Point、Protocol Mode），并暴露 `hids_init(mode)`、`set_data_map(buf,len,type)`（设置 Report Map 等只读数据）、`hids_key_send(handle, key, len)`、`hids_notify_send(...)`、`init_hids_call_func`。`ble_host/package.yaml` 已把 `ble_profiles/hids.c` 列为 source，`out/ble_host/ble_profiles/hids.o` 已生成且符号齐全（`hids_init`/`hids_key_send`/`set_data_map`/`g_hids` 等）；但 `aos.map` 中 hids.o 各段为 0 → **链接器未拉入**（因无任何代码引用 `hids_init`）。
- **结论（路线调整）**：不需要给 `bt_gatts_adapter.c` 打 HOGP 补丁，也不需要手拼 HOGP GATT 表 —— 改用 ble_host 原生 HIDS（`hids_init` + `set_data_map` + `hids_key_send`）。只需：
  1. 在 QuickJS addon `bt_host`（`module_bt_host.c` 或新增 module）暴露 JS 接口（`hid_init` / `hid_set_report_map` / `hid_send_key` / `hid_on_*`），C 层调用 `hids_init`/`set_data_map`/`hids_key_send`；
  2. 提供广播（沿用 `bt_host.open`/`start_adv` 或新增 `hid_adv`），因为 `hids_init` 只注册服务，广播仍需 `ble_stack_adv_start`；
  3. JS 应用写 `/data/jsamp/app.js` + `app.json` + littlefs 镜像；
  4. 烧录验证（**烧录前再次向用户确认**）。
- **备注**：`ble_stack_gatt_notificate(hids->conn_handle, hids->svc_handle + HIDS_IDX_REPORT_INPUT_VAL, ...)` 里的句柄算法依赖 `ble_stack_gatt_registe_service` 返回 service handle 且 attr 连续寻址，编译后需真机验证 notify 是否被 Host 收到（风险点，若不行再看 ble_host 内部 handle 分配方式）。
- **下一步**：在 `module_bt_host.c` 增加 HID 原生方法并更新 `bt_host.js`（或直接用 QuickJS 原生模块 `BT_HOST` 的导出），重新编固件。

### 10:40 阶段 3 完成：C 侧 HID 接口 + JS 键盘应用 + littlefs 镜像
- **阶段**：实现中（待烧录验证）
- **做了什么**：
  1. C 侧：`components/amp/engine/quickjs_engine/addons/wireless/bt_host/module_bt_host.c` 增加 `#include "yoc/hids.h"`，新增 4 个原生方法 `hid_init` / `hid_set_report_map` / `hid_send_key` / `hid_notify_send`，包装 `hids_init(HIDS_REPORT_PROTOCOL_MODE)`、`set_data_map(buf,len,REPORT_MAP)`、`hids_key_send`、`hids_notify_send`；在 `js_bt_host_funcs[]` 与 `js_bt_host_init`（JS_SetModuleExportList）导出。
  2. JS 封装：`components/amp/jslib/src/bt_host.js` 增加 `hid_init()` / `hid_set_report_map()` / `hid_send_key()` / `hid_notify_send()`，调用 `BT_HOST.hid_*`；用 `components/amp/jslib/qjsc.exe -c -m -M events -M BT_HOST -N jslib_bt_host -o bytecode/jslib_bt_host.c src/bt_host.js` 重新生成 `jslib/bytecode/jslib_bt_host.c`（新字节码 2980 字节，含 4 个 hid 方法）。
  3. 重新编译 `amp_demo@haaseduk1`：EXIT=0；`arm-none-eabi-nm` 确认 ELF 已链接 `hids_init`、`hids_key_send`、`hids_notify_send`、`execute_hids_call_func`、`hids_attrs`、`g_hids` 及 `native_bt_host_hid_*`；固件 `out/amp_demo@haaseduk1.bin` 1,669,972 字节（MD5 A3A318DB…）。
  4. JS 应用：新建 `haas-js/hardware/chip/haas1000/prebuild/data/data/jsamp/app.js` + `app.json`；app.js 用 `import * as bt_host from 'bt_host'` → `bt_host.open({deviceName:'HaaS-HID-KBD', conn_num_max:1})` → `hid_init()` → `hid_set_report_map(标准键盘 63 字节报告描述符)` → `start_adv(adv_data='0201060e09486161532d4849442d4b424403031218', scan_rsp_data='0319c103')` → `setInterval` 每 5 秒 `hid_send_key([0,0,0x04,0,0,0,0,0])` 后 30ms 发 `[0,0,0,0,0,0,0,0]` 释放；处理 connect/disconnect 事件（断开后重播）。
  5. littlefs：用 `haas1000/release/auto_build_tool/mklittlefs.exe -c prebuild\data\ -d 5 -b 4096 -p 1198 -s 4907008 prebuild\littlefs.bin` 重新打包（4,907,008 字节，MD5 6F2EEC5D…，含 `data/jsamp/app.js` 与 `app.json`），并同步复制到 `release/write_flash_tool/ota_bin/littlefs.bin` 与 `release/release_bin/littlefs.bin`。验证：镜像字符串含 `jsamp`、`app.js`、`hid_init`。
- **结论**：固件与文件系统镜像均已就绪，代码层面无遗留编译错误；下一步需要烧录到 HaaS EDU K1 并串口验证 AMP 启动、bt_host 初始化、HID 服务与广播，再用 PC/手机配对测试按键输入。
- **下一步（待用户确认后执行）**：备份当前 MicroPython 固件（`firmware/ota_bin/*` 保持不变即已备份），板子进下载模式（上电按住 Download/boot 键），用 `bes_download.exe` 烧录 `ota_rtos.bin` + `littlefs.bin`（如有必要同时烧 boot2a/boot1 等），然后串口 1500000 看日志。

### 10:16 烧录完成（无需 Download 键）+ 发现连接问题
- **阶段**：开发验证
- **做了什么**：确认 HaaS EDU K1 **没有 Download 键**；正确方式是 2ndboot 启动窗口串口发 `w` 进 CLI 菜单（`2ndboot-1.0.0-20200916`），菜单 `[1] Uart Ymodem Upgrade` → 输入 Flash 地址 → YModem 传镜像。用 `burn/ymodem.py` 的 `YModem.send_file` 完成烧录。
  - A/B 双分区：A 0x2a000，B 0x5ba000，各 0x578000；littlefs 在 0xB32000；`[4] Switch AB Boot` 切换，`[2] System Reboot` 重启。
  - 烧录流程：RTOS 烧到当前 backup 分区，`Switch AB` 切过去重启；littlefs 烧到 0xB32000。
  - 顺便把 `system.reboot()` 等 REPL 命令也确认可用。
- **重要修复（JS 应用 bug）**：
  - `app.js` 的 `kb` 在 `success` 回调（同步调用）时未赋值 → `TypeError: cannot read property 'hid_init' of null`；改为 `var kb = bt_host.open(...)` 之后再调 `kb.hid_init()`。
  - 广播数据 `ADV_DATA` 原始写错了名称长度（0x0e 应为 0x0d），且**不能包含设备名**：因为 `ble_stack_adv_start` 里 `if (ble_dev.init.dev_name) p.options |= BT_LE_ADV_OPT_USE_NAME` → 栈会自动把设备名追加到扫描响应，adv 数据里也带 name 会返回 `-EINVAL (-22)`（`le_adv_update err = -22`）。修正 `ADV_DATA='02010603031218'`，`SCAN_RSP_DATA='0319c103'`（Appearance=HID Keyboard）。
  - `bt_host.js` 的 `start_adv` 在 `adv_flag==true` 时调用 `stop_adv()` 无参 → `TypeError: cannot read property 'success' of undefined`；在 REPL 中先置 `kb.adv_flag=false` 再调用可绕过（后续可修 JS）。
  - 发现 AMP 固件自带 **QuickJS REPL**：`app.json` 设 `"repl":"enable"` → 启动后串口出 `QuickJS - Type "\h" for help`、`amp > `，可 `evalScript` 在**同一 JS 全局上下文**执行代码。在 `app.js` 里把 `kb` 挂到 `globalThis.kb`，即可串口交互调试（`kb.hid_send_key([0,0,4,...])` 等），**不用每次重烧**。
- **连接问题定位（关键）**：
  - 现象：手机/Windows 能搜到 `HaaS-HID-KBD` 广播（含 0x1812 UUID），bleak/WinRT 能连上，但 Windows 上 `get_characteristics_async` 对 HID 服务返回 status 3（AccessDenied），配对返回 FAILED。
  - 抓设备端 HCI 日志：Windows 配对时发 SMP Pairing Request（io_cap=0x03, oob=0x00, auth_req=0x09, max_key=0x10），设备回复 `Unhandled SMP code 0x0c` → `SMP Pairing Failed (0x05), reason 0x07 (Authentication Requirements)`。
  - 根因：`components/ble_host/include/ble_default_config.h` 里 `CONFIG_BT_ECC` 被注释掉（`//#define CONFIG_BT_ECC 1`），只定义了 `CONFIG_BT_TINYCRYPT_ECC=1`。而 `smp.c` 的 `handlers[]` 里 `smp_public_key` / `smp_dhkey_check` 在 `#if defined(CONFIG_BT_ECC)` 下 —— 未定义就没有这两个 handler，导致 LE Secure Connections 配对流程（SMP code 0x0c = DHKey Check）报 "Unhandled SMP code"。
  - 修复：在 `solutions/amp_demo/package.yaml` 的 `def_config` 加 `CONFIG_BT_ECC: 1`，重新 `scons --board=haaseduk1`（EXIT=0，日志宏确认 `-DCONFIG_BT_ECC=1`），ELF 确认 `smp_dhkey_check`/`smp_public_key`/`smp_public_key_slave` 已链接（固件 1,672,188 字节，MD5 变化）。
  - 用 2ndboot YModem 把新 RTOS 烧到 A 分区（`0x2a000`），`[4] Switch AB Boot`（B→A）→ `[2] System Reboot`。
  - 验证：重启后 `amp > ` REPL 正常、`kbd: start adv success`、`hid_init ret=0`、`hid_set_report_map ret=0`。再用 bleak `pair()` → **PAIR OK**（成功配对、链路加密 encrypt=0x01），Windows PnP 出现 `HIDClass 符合蓝牙低能耗 GATT 的 HID 设备`（0x1812 服务）、`HID Keyboard Device`、`Bluetooth HaaS-HID-KBD`。
- **遗留问题（正在排查）**：
  - 配对成功后，Windows 的 HID 驱动会反复 connect → 立即 disconnect（reason 0x13 Remote User Terminated / 0x08 Connection Timeout），重连时设备端日志里**看不到 SMP/encrypt 命令**（没有 LE Start Encryption 0x2019）。
  - Windows 的 WinRT `get_characteristics_async` 对 0x1812 仍返回 status 3（AccessDenied，疑似 Windows GATT 缓存/配对态问题）；bleak 的 `c.services` 只列 1800/1801（也是缓存）。
  - 下一步排查方向：Windows 侧配对后 bond 失效/未持久化（`CONFIG_BT_SETTINGS` 默认在，`settings_kv` 用 `aos_kv`）、`ble_stack_setting_load` 是否加载了 LTK、或 Windows 的连接参数/安全要求（`ble_stack_security`）需要调整；也可尝试 Windows 解除配对后重新配对，或换手机验证。

### 17:30 GUI 烧录工具目录核对与文档补充
- **阶段**：验证准备
- **做了什么**：核对三处镜像目录的 SHA-256：
  - `littlefs.bin`（4,907,008 字节）在 `prebuild`、`release_bin`、`write_flash_tool/ota_bin`、`write_flash_gui/ota_bin` 哈希一致（`D731AEDF8B0DD991…`），镜像内已确认含 `kb.security(2)`、`clearBond`、`0319c103`，且与 `features/blehid/app/app.js` 一致。
  - `ota_rtos.bin`（1,674,132 字节）在 `release_bin`、`write_flash_tool/ota_bin`、`write_flash_gui/ota_bin` 与 `solutions/amp_demo/out/amp_demo@haaseduk1.bin` 哈希一致（`0E2DFE94535C2A16…`），含 `clearBond` 等新符号；`ota_rtos_ota.bin` 为同源 OTA 派生。
  - 其余 boot/factory 镜像与 `prebuild` 原厂一致，未改动。
- **结论**：GUI 烧录工具 `haas-js/hardware/chip/haas1000/release/write_flash_gui/` 下的 `ota_bin/` 已是最新镜像，可直接用它烧 littlefs/RTOS，绕开 2ndboot 串口地址吞字符问题。顶层 `firmware/` 是原厂 MicroPython 备份（2021 镜像），不应放新 bin。
- **文档**：`docs/plans/2026-12-31-haas-flashing-guide.md` 新增 4.4 GUI 烧录章节；`README.md` 更新烧录与 `firmware/` 说明。
- **下一步**：等用户重刷/接上 COM4 后，用 GUI 烧 littlefs 到 `0xB32000`（如需要再烧 RTOS 到 backup 并切换），然后做标准 bond 验证（首次配对、删除重配、重启重连、KEY1 输入、LED）。

### 17:32 提交记录
- **阶段**：仓库同步
- **做了什么**：将本轮文档改动（`README.md`、烧录说明 4.4 GUI 章节、进度日志）提交为 `2e245b8`（docs: 补充 GUI 烧录工具目录说明与镜像核对记录），并推送到 `origin/master`（https://github.com/wy3/haas）。
- **结论**：`master` 分支最新提交 `2e245b8`；`haas-js`（fork `feature/blehid`）工作区仅剩烧录工具运行产生的 `productline_cfg.xml` 改动与未跟踪的 `.aos` 等，无源码改动，无需提交。
- **下一步**：等板子接上 COM4 后用 GUI 烧录 littlefs/RTOS，再做标准 bond 实测。

### 17:35 忽略本地备份 haas.rar
- **阶段**：仓库同步
- **做了什么**：按用户要求 `haas.rar`（约 4.96 GB 本地压缩备份）不提交，在 `.gitignore` 增加 `haas.rar` / `*.rar`；提交 `690d383` 并推送 `origin/master`。
- **结论**：工作区仅剩 `features/blehid/app/app_flat.js`、`app_oneline.js` 两个未跟踪临时文件（均为 `app.js` 的单行/去空白变体，缺 `clearBond` 注释块，未被引用，待用户确认是否删除）。
- **下一步**：等板子接上 COM4 后用 GUI 烧录 littlefs/RTOS，再做标准 bond 实测。
