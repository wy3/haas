# HaaS EDU K1 JS 轻应用模拟 BLE HID 键盘 — 方案

- 日期：2026-12-31
- 状态：**已确认（2026-12-31 09:44）** — 用户同意按方案执行（新建 `haas-js` 拉完整上游 SDK、重编并烧录固件覆盖当前 MicroPython；按键触发先定时发送 `A`）
- 板卡：HaaS EDU K1（SoC：HaaS1000，板级名 `haaseduk1`）
- 目标语言：JavaScript 轻应用（AliOS Things AMP + `bt_host` 模块）

## 1. 背景与目标

在 HaaS EDU K1 上用 JS 轻应用模拟一个标准 **BLE HID 键盘**（HOGP，HID over GATT Profile），使 PC / 手机能扫描、配对并把开发板识别为键盘，收到模拟按键事件（先实现单个按键，如按一下发送字母 `A` 的按下+释放）。

已确认的事实（调研结论）：

1. 当前板载固件（MicroPython + 配网）**不含 JS 引擎**，也没有 BLE HOGP 服务；扫描 `firmware/ota_bin/ota_rtos.bin` 无 `duktape` / `quickjs` / `BT_HOST` / `amp_engine` 符号。
2. AliOS Things 完整仓库（`alibaba/AliOS-Things`）中，AMP 轻应用框架自带 `bt_host` 模块：
   - `components/amp/jslib/src/bt_host.js`：JS 封装
   - `components/amp/engine/duktape_engine/addons/wireless/bt_host/module_bt_host.c`：Duktape 原生绑定
   - `.../bt_host/bt_host_adapter.c`、`bt_gatts_adapter.c`：`ble_stack_*` 适配层
   - 支持 `open`、`start_adv`、`stop_adv`、`start_scan`、`stop_scan`、`add_service`、`update_char`，以及 `connect` / `disconnect` / `onCharWrite` 事件
   - 依赖组件 `ble_host` 由 `AMP_WIRELESS_ADDON_BT_HOST=1` 打开
3. AliOS Things 的 `solutions/amp_demo`（默认 `board_name: haaseduk1`）已开启 `AMP_WIRELESS_ADDON_BT_HOST: 1`；`solutions/javascript_demo` 支持 `haas-edu-k1` 板级目录。
4. 本地 `haas1000-demo` 是**裁剪后的子集**（VENDORED.md：仅 vendored 了 `helloworld_demo` 的依赖闭包），缺少 AMP 所需的 `components/amp`、`components/amp_adapter`、`components/ble_host`、`components/ble_netconfig`、`components/littlefs`、`components/mbedtls`、`components/linksdk`、`components/uagent`、`components/debug` 等，**无法直接在现有工程里编出 JS 固件**。
5. 现有 AMP `bt_host` 的 GATT 服务能力有局限（见第 5 节），要实现标准 HOGP 需要补齐或修补。

## 2. 改动范围

本方案会新增/修改以下内容（均在 `F:\work-data\haas` 工作区内）：

| 路径 | 改动 |
|---|---|
| `haas-js/`（新目录，独立于 `haas1000-demo`） | 拉取上游 `alibaba/AliOS-Things` 完整源码（或所需组件集合）并加入本项目的 `amp_demo`/`javascript_demo` 解决方案 |
| `haas-js/haas100/solutions/amp_demo/`（或新增 `solutions/ble_hid_kbd/`） | 以 `haaseduk1` 为目标，开启 `AMP_WIRELESS_ADDON_BT_HOST`，配置 JS 应用入口 |
| `haas-js/haas100/components/amp/...`（必要时打补丁） | 补齐 `bt_host` 的 GATT 能力：Report Reference 描述符（0x2908）、多个描述符、按 UUID 查找特征并触发 notify（若上游实现有缺陷） |
| `src/`（JS 应用源码，放在解决方案/应用目录） | 键盘 HOGP 服务注册、报告描述符、按键上报逻辑（JS） |
| `docs/plans/2026-12-31-haas-edu-k1-js-ble-hid-keyboard-progress.md` | 进度日志（确认后创建） |

不改动：
- `src\main.py`（Python 示例保持原样，不删除）
- `haas1000-demo` 现有 5 个 solution
- 现有 `firmware/`、`burn/` 工具链目录（仅使用，不修改）

## 3. 系统设计与数据流

### 3.1 总体结构

```text
PC/手机 (BLE Host, HOGP Client)
        │  BLE 广播 / GATT 连接 / CCC 订阅 / 键盘输入报告(notify)
        ▼
ble_host (Zephyr 风格协议栈：bt_enable / bt_le_adv / bt_gatt_service_register / bt_gatt_notify)
        ▲   ble_stack_gatt_registe_service / ble_stack_gatt_notificate
        │
bt_gatts_adapter.c  ◄──  module_bt_host.c (Duktape 原生绑定 BT_HOST.*)
        ▲
bt_host.js  (JS 封装：open/add_service/update_char/on)
        ▲
应用 JS（app.js / index.js）：注册 HID 服务、描述符、报告，按按键事件或定时发送 report
        ▲
板载按键 GPIO（KEY1~KEY4，可选触发源）或定时器
```

### 3.2 启动与状态流转

1. 上电 → AliOS Things 启动 → `amp_entry` 启动 AMP 引擎（Duktape）。
2. AMP 加载 `/data/jsamp` 下的 JS 应用（`app.json` + `app.js`/`index.js`）。
3. JS 调用 `bt_host.open({deviceName, conn_num_max, success, failed})`
   → 原生 `native_bt_host_init` → `bt_host_adapter_init` → `ble_stack_init` + 注册事件回调。
4. JS 调用 `bt_host.add_service({service: "<JSON 字符串>"})`
   → `native_bt_host_add_service` 解析 `s_uuid`、`chars_list[]`、`char_descr`
   → `bt_gatts_adapter_add_service` 组装 `gatt_attr_t` 数组
   → `ble_stack_gatt_registe_service` 注册到协议栈。
5. JS 调用 `bt_host.start_adv({type, adv_data, scan_rsp_data, ...})`
   → `bt_host_adapter_start_adv` → `ble_stack_adv_start`。
   - `adv_data` 十六进制包含：Flags（`020106`）、完整本地名、HID Service UUID（`03 03 12 18`）、HID Appearance（`03 19 C0 01`）等。
6. PC/手机扫描到设备并连接；Host 发现 GATT 服务表：
   - HID Service `0x1812`（Primary Service）
   - HID Information `0x2A4A`（只读）
   - Report Map `0x2A4B`（只读，标准键盘报告描述符）
   - HID Control Point `0x2A4C`（Write Without Response）
   - Protocol Mode `0x2A4E`（读写）
   - Report `0x2A4D`（Input Report，含 CCC `0x2902` 与 Report Reference `0x2908`）
   - 可选：Output Report `0x2A4D`（LED 等）
   - Host 写 CCC 打开通知（`EVENT_GATT_CHAR_CCC_CHANGE`）
7. 用户按板载按键 KEY1（或定时触发）→ JS 调用 `bt_host.update_char({arg: "{\"uuid\":\"0x2A4D\",\"value\":[0,0,4,0,0,0,0,0]}"})`（发送 A 按下）→ 延时 → 发送全 0 释放。
   - 原生 `native_bt_host_update_chars` → `bt_gatts_adapter_update_chars` → `ble_stack_gatt_notificate` → Host 收到按键。

### 3.3 HID 键盘报告描述符（计划）

标准 Boot Keyboard 8 字节输入报告：
- byte 0：修饰键（左/右 Ctrl、Shift、Alt、GUI）
- byte 1：保留
- byte 2~7：6 个键码（Usage Page 0x07 Keyboard/Keypad，`A` = 0x04）

Report Map 采用标准键盘描述符（约 63 字节），注册为 Report Map 特征的只读值。

## 4. 实现步骤

### 阶段 0：准备完整上游 SDK（预计 1 次操作 + 较长时间下载）
1. 新建 `F:\work-data\haas\haas-js`，从 `https://github.com/alibaba/AliOS-Things` 拉取完整源码（浅克隆 + LFS；若网络慢/被墙，用本机已配置的代理或 gitee 镜像尝试）。
2. 确认其中 `components/amp`、`components/amp_adapter`、`components/ble_host`、`solutions/amp_demo`、`solutions/javascript_demo`、`hardware/board/haaseduk1` 齐全。
3. 复用本机工具链（`F:\work-data\haas\arm-toolchain`，`arm-none-eabi-gcc 15.2.1`）和 `aos` 命令；如上游 SDK 用旧工具链编译踩坑，按本地 `haas1000-demo` 的 `VENDORED.md` 补丁思路处理（`-Wno-*`、`aos_compat.h` 等）。

### 阶段 1：编译并烧录 AMP JS 固件到 EDU K1
1. 在 `haas-js/haas100/solutions/` 下准备 `amp_demo`（或复制为 `ble_hid_kbd`）：
   - `board_name: haaseduk1`
   - `def_config.AMP_WIRELESS_ADDON_BT_HOST: 1`
   - 最小化修改，先不加额外外设依赖
2. 执行 `aos make amp_demo@haaseduk1`（或项目自带 build 脚本）；输出 `out/*.bin`。
3. 备份当前板子固件（现有 `firmware/ota_bin/*` 与 `haas1000-demo` 的 `release_bin`）后，按 `HaaS1000-烧录环境清单.md` 的 `bes_download.exe` / `haas1000_write_flash_main.exe` 烧录。
4. 串口 1500000 查看启动日志，确认 AMP 引擎启动、JS 应用加载。

### 阶段 2：验证 JS 侧 `bt_host` 广播与 GATT 可见
1. 先写一个最简 JS 应用：调用 `bt_host.open` + `add_service`（自定义测试服务）+ `start_adv`。
2. 用手机 BLE 扫描工具（nRF Connect 或系统蓝牙）确认能看到设备与自定义服务。
3. 若 `bt_host` 某一步失败，记录串口日志并定位（AMP 调试日志 `amp_debug` 前缀 `BT_HOST`/`BT_GATTS_ADAPTER`）。

### 阶段 3：实现 HOGP 键盘服务
1. 对照 AMP `bt_gatts_adapter.c` 现状（目前只识别 16-bit UUID 和 `CCC` 一种描述符、`add_service` 每次覆盖 `g_attrs_list` 只能注册一个服务、`bt_gatts_adapter_update_chars` 存在索引/返回值的可疑实现），在**开发副本**中修补或扩展：
   - 支持为同一特征挂多个描述符（CCC 0x2902 + Report Reference 0x2908，后者内容为 `report_id, report_type(0x01=input)`）
   - 修正 `update_chars` 按 UUID 找到目标特征 handle，并在 CCC 已订阅时调用 `ble_stack_gatt_notificate`
   - 为只读特征（Report Map、HID Information、Report Reference）预置数据
   - 为 `0x2A4D` 读取/写入做准备
   - 必要的话把 `add_service` 改为支持数组服务或多次注册
2. JS 侧组装 HOGP 服务 JSON（`s_uuid: 0x1812`，`chars_list` 含上述特征），注册后开始可连接广播（`adv_data` 带 HID Service UUID 与 Appearance）。
3. 实现按键发送函数 `sendKey(usage)`：8 字节数组，先发按下（修饰键 0，键码数组含 usage），约 20~50ms 后发全 0 释放。

### 阶段 4：按键触发
- 默认：先用定时器（如每 3 秒发一次 `A`），方便无操作验证。
- 再加板载键触发：在 `app.json` 中配置 KEY1（GPIO23，irq falling，pullup），JS 里 `gpio.on('irq', ...)` 回调里 `sendKey(0x04)`。（此步可选，先保证定时发送可被 PC 收到。）

### 阶段 5：联调与恢复预案
- 用 PC（Windows 蓝牙）或手机配对，确认设备显示为键盘、按键 `A` 能输入到文本框。
- 保留可随时刷回原 MicroPython 固件的镜像与工具路径。

## 5. 验证方式

| 项 | 方法 | 通过标准 |
|---|---|---|
| 编译 | `aos make amp_demo@haaseduk1` | 生成 bin 无未定义符号错误 |
| AMP 启动 | 串口 1500000 查看日志 | 出现 AMP REPL/JS 引擎启动与 `bt_host` 初始化日志 |
| 广播 | 手机 nRF Connect 扫描 | 看到设备名，广播含 `0x1812` |
| GATT 服务 | nRF Connect 连接后查看服务表 | 能看到 HID Service `0x1812` 及 Report Map/Report/CCC |
| 配对/订阅 | 手机或 PC 选中设备连接、开启通知 | 收到 CCC 写入、连接保持 |
| 按键输入 | 打开记事本/文本框聚焦，触发发送 `A` | 文本框出现 `a` |
| 可回退 | 用原 `firmware/ota_bin` 重新烧录 | 恢复 MicroPython REPL |

注意：AMP 的 `bt_host` 是否支持 HOGP 所需的**绑定/安全加密**与 **Report Reference 0x2908** 尚未在真机验证，阶段 3 的补丁是预期风险点。

## 6. 风险与影响

1. **会覆盖当前板载固件**：当前 MicroPython 应用（`src/main.py` RGB LED 示例）及 `bleNetConfig` 将被 AMP 固件替代；`src/main.py` 仍保留在电脑上，可重新刷回。**烧录前需再次向你确认**。
2. **完整上游 SDK 拉取体积大（数百 MB~GB）且可能被网络限制**；若失败，退路是只拉取 `amp_demo@haaseduk1` 所需的组件闭包（amp、amp_adapter、ble_host 等）到 `haas1000-demo` 的 vendored 结构里。
3. **上游 AMP 是 2023 年停更代码**，与 GCC 15 工具链可能存在兼容问题（需要按 VENDORED.md 的方式加宏/补丁）。
4. **AMP `bt_host` 原生实现有疑似缺陷**（`bt_gatts_adapter_update_chars` 的 UUID 匹配与返回码处理、只支持 CCC 描述符），HOGP 服务可能需要改 C 代码；若补丁过大，方案需回到"用 C 方案实现 HOGP"，届时再确认。
5. **HOGP 配对**：PC/手机作为 HID Host 通常要求 HID Service 包含 Report Reference 与完整 Report Map，并可能需要安全配对（Just Works 或 passkey）；AMP 默认安全配置未知，可能要在 C 侧设置 `ble_stack_security` 参数。
6. **板卡内存**：HaaS1000 有 PSRAM/Flash 余量，但 AMP + Duktape + ble_host 同时运行可能吃紧（上游 `amp_demo` 已在 haaseduk1 上编译通过，属低风险）。
7. **不影响** `haas1000-demo` 现有 5 个 solution 与 Python 示例源码；不会修改 `firmware/` 原始镜像。

## 7. 待确认事项

1. 是否同意按本方案执行（包含**新建 `haas-js` 上游 SDK 目录**、**重编并烧录固件覆盖当前 MicroPython**）？
2. 第一阶段按键触发方式：先定时发送 `A` 即可，还是必须用板载 KEY 按键触发？
3. 烧录前我会再次确认；如你希望先只做到"能编译出带 AMP 的固件、用别人机器/真机验证广播"，也可告知。

**请确认方案，确认后我开始实现。**
