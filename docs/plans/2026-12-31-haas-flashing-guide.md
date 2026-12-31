# 烧录说明（HaaS EDU K1 / HaaS1000）

本文描述不依赖 Download 键的串口烧录流程（2ndboot + YModem），以及标准 bond 验证流程。工具脚本见 `tools/`。

## 1. 前置条件

- 串口：COM4 @ 1500000 8N1（CP210x USB 转串口）
- 关闭所有占用 COM4 的程序（HaaS Studio 串口监视器等），否则报 PermissionError(5)
- 固件产物：`haas-js/solutions/amp_demo/out/amp_demo@haaseduk1.bin`
- 文件系统镜像：`haas-js/hardware/chip/haas1000/prebuild/littlefs.bin`（4,907,008 字节）
- 烧录依赖：`tools/ymodem.py`（`YModem.send_file`），运行环境 `C:\ProgramData\aos\miniconda3\python.exe`

## 2. 分区表

| 分区 | 地址 | 大小 | 说明 |
|---|---|---|---|
| A（kernel） | `0x2a000` | `0x578000` | RTOS 镜像 A；十进制 172032 |
| B（kernel2） | `0x5ba000` | `0x578000` | RTOS 镜像 B；十进制 598064 |
| littlefs | `0xB32000` | — | 共享文件系统；十进制 11739136 |

A/B 双分区：**只烧当前运行分区的 backup（对侧）**，然后 `Switch AB Boot` 切换并重启。littlefs 为共享分区，直接烧。

## 3. 进入 2ndboot CLI

板子重启后 300ms 窗口内串口发 `w`，进入菜单：

```text
2ndboot ver: 2ndboot-1.0.0-20200916.163506
Please input 1-4 to select functions
[1] Uart Ymodem Upgrade
[2] System Reboot
[3] Show AB Boot
[4] Switch AB Boot
[h] Help Info
aos boot#
```

- 从 REPL 触发：发 `system.reboot()\r\n`，随后持续发 `w` 直到出现 `aos boot#`
- 上电/复位触发：复位后立即连发 `w`
- **坑**：通过 REPL 发 `system.reboot()` 后用"看到 `Press key 'w'` 再发 w"的方式不可靠（行缓冲吃字符），应直接持续发 `w`
- 若输入命令后菜单反复回显（如把 `1` 回显成 `s`/`e`/`m`），说明 2ndboot 行缓冲残留了垃圾字符——关闭串口重开（`s.close()` 后重新 `serial.Serial(...)`）再发命令即可恢复

## 4. 烧录步骤

### 4.1 YModem 发送（菜单 [1]）

```python
import serial, sys
sys.path.insert(0, r"F:\work-data\haas\burn")   # 或 tools/
from ymodem import YModem

s = serial.Serial("COM4", 1500000, timeout=0.3)
# ... 进菜单、发 '1'，看到 "Please input flash addr:" 后：
s.write(b'11172032\r\n')          # 注意前导 1（见下）
# 等待 "Please start ymodem ... (press ctrl+c to cancel)\r\nCCCC"
s.timeout = 1
y = YModem(lambda n: s.read(n) or None, lambda d, t=15: s.write(d))
print(y.send_file(r"...\amp_demo@haaseduk1.bin"))
```

### 4.2 地址输入的坑（重要）

2ndboot 的行缓冲会**吞掉输入的首字符**：

- 输 `172032` → 实际收到 `72032` → 报 `addr 0x11960is err`
- 正确做法：**前导 1 补偿**，即输入 `1` + 目标十进制地址：
  - RTOS backup（A 分区）：`11172032`
  - RTOS backup（B 分区）：`11598064`
  - littlefs：`1111739136`
- 十六进制形式（`0x2a000`）同样会吞首字符且失败率更高，**统一用十进制 + 前导 1**

### 4.3 烧后操作

- `[3] Show AB Boot` 确认当前分区（`Now running on X` / `Backup part addr`）
- 烧 RTOS 后：`[4] Switch AB Boot` 切到刚烧的分区 → `[2] System Reboot`
- 烧 littlefs 后：直接 `[2] System Reboot`
- 成功标志：`Recv flash addr: 0x2a000 len:0x198754OK`

### 4.4 用 GUI 烧录工具（write_flash_gui）替代 2ndboot 串口烧录

HaaS1000 官方 GUI 工具目录：`haas-js\hardware\chip\haas1000\release\write_flash_gui\`（`haas1000_write_flash_main.exe`）。它按 `haas1000_dld_cfg.yaml` 的地址表烧写，**不需要手动输地址**，可绕开 2ndboot 吞字符的问题。

镜像目录为工具目录下的 `ota_bin\`，本项目的构建脚本会把产物同步到这里（`write_flash_gui/ota_bin`、`write_flash_tool/ota_bin`、`release_bin` 三处 `littlefs.bin` 与 `ota_rtos.bin` 哈希一致）：

| 文件 | 大小 | 来源 | 说明 |
|---|---|---|---|
| `ota_rtos.bin` | 1,674,132 字节 | `solutions/amp_demo/out/amp_demo@haaseduk1.bin` | 含 `security(2)` / `clearBond` / HID 的 AMP 固件，按 yaml 的 `RTOS` 项（`REMAP_SWITCH: true`）烧到当前 backup 分区 |
| `littlefs.bin` | 4,907,008 字节 | `prebuild/data/` 经 `mklittlefs` 打包 | 含新版 `app.js` / `app.json`，按 `LITTLEFS` 项烧到 `0xB32000` |
| `ota_rtos_ota.bin(.xz)` | 1,674,164 / 975,836 字节 | `release/build_bin.py` 由 `ota_rtos.bin` 派生 | 仅 OTA 升级用，与 `ota_rtos.bin` 同源（已确认含 `clearBond` 符号） |
| 其余 `ota_boot1*.bin` / `ota_boot2a.bin` / `boot_info.bin` / `factory.bin` / `pub_otp.bin` | — | `prebuild/` 原厂 | 与 `prebuild` 哈希一致，未改动 |

注意：

- 顶层 `firmware\` 是**原厂 MicroPython 烧录工具备份**（2021 年镜像），不是本项目产物；不要把新 bin 放进 `firmware\ota_bin\`，否则无法用它回退原厂固件。
- `ota_rtos.bin` 的 `RTOS` 项带 `REMAP_SWITCH`/`REMAP_BOTH_SWITCH`，GUI 会把它烧到当前**非运行**分区；烧完后在 GUI 里选择重启/切换，或串口进 2ndboot `[3] Show AB Boot` 确认运行分区。
- `littlefs.bin` 是共享分区，GUI 烧写会直接覆盖 `0xB32000`；不要同时把 `littlefs.bin` 当 RTOS 镜像选错位置。
- `productline_cfg.xml` 里的 `updatebtaddr` / `updatebleaddr` / `updatesn` 等产测项默认 `enable="1"`；若只是开发验证，烧写前确认这些项不会改写 BLE 地址/名称（本机 GUI 日志显示 17:19 SYNC SUCCESS / 17:20 BURN SUCCESS）。
### 4.5 启动验证

重启后串口应出现：

```text
kbd: bt host init success
kbd: hid_init ret=0
kbd: hid_set_report_map ret=0
kbd: start adv success
kbd: LED1 gpio open success
kbd: KEY1 gpio open success
amp > repl task begin
```

REPL（`amp > `）可用 `console.log("ADV=" + kb.adv_flag)` 等命令交互调试，与 app.js 共享全局上下文。

## 5. CP210x 已知问题

- 大文件 YModem 传输可能掉线（错误 31）：重插 USB 后重试
- 完全无输出时：检查是否被占用 → DTR 脉冲（`s.dtr=True; sleep(0.2); s.dtr=False`）→ 拔插 USB
- DTR/RTS 复位**不能**触发 2ndboot `w` 窗口（板子无该复位电路），必须真实断电重启

## 6. 标准 bond 验证流程

烧录新固件（含 `security(2)`、bond 覆盖、disconnect 不清 bond）后：

1. **首次配对**：Windows/手机连接 → 设备端 `encrypt 0x01`、保存 `bt/keys/...` → `PAIR OK`
2. **删除重配（关键）**：Windows 设置中删除设备 → **不手动清设备端 KV** → 直接重新添加 → 应配对成功（依赖 `CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE` 覆盖旧 bond）
3. **重启重连**：板子重启 → Windows 用已存 LTK 自动加密重连，无需重复配对
4. **按键**：按 KEY1 → Windows 输入 `a`；连接时 L1 亮、断开灭
5. **显式清 bond**（可选）：REPL 执行 `kb.clearBond()` 后重新广播，等新配对

调试时抓设备端日志：Python 线程读 COM4 写文件，同时跑 bleak 配对脚本，对比 HCI 事件（`encrypt`/`0x2026`/`0x201a`/`reason`/`setting update`）。
