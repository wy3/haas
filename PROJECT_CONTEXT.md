# HaaS EDU K1 项目交接文档

目的：让另一个会话能直接接手本目录下 HaaS EDU K1（HaaS1000）的 Python 应用开发，无需重复排查驱动、串口和插件问题。

## 1. 项目概况

- 硬件：HaaS EDU K1，主控 HaaS1000，板载 CP210x USB 转串口。
- 工作区：`F:\work-data\haas`
- 当前 Python 示例入口：`F:\work-data\haas\src\main.py`
- VS Code 项目配置：`F:\work-data\haas\.vscode\settings.json`
- 串口：`COM4`，波特率 `1500000`（8N1），调试与烧录共用。
- 工作区模式：HaaS Studio Python 项目（`haasStudio.appType = python`，`haasStudio.hardware.board = haaseduk1`，`haasStudio.name = src`）。
- Pylance 已在 `settings.json` 中关闭 `reportMissingImports`，因此 `utime`、`driver` 等板载模块不会报错。

## 2. 当前程序状态

`src/main.py` 是 RGB LED 循环示例：

```python
# -*- coding: UTF-8 -*-
import utime
from driver import GPIO

gpio = GPIO()
leds = ("led_r", "led_g", "led_b")

while True:
    for led in leds:
        gpio.open(led)
        gpio.write(0)
        utime.sleep_ms(200)
        gpio.write(1)
        utime.sleep_ms(200)
        gpio.close()
```

注意：`gpio.write(0)` 点亮、`gpio.write(1)` 熄灭（低电平有效）。验证阶段曾临时加入 `print("Hello Python")`，已移除并恢复上述内容。

## 3. 已装环境与关键路径

| 组件 | 路径/命令 | 说明 |
| --- | --- | --- |
| VS Code HaaS Studio 插件 | `F:\.vscode\extensions\haas.haas-studio-2.3.1` | 已打补丁，版本 2.3.1；不要升级/重装，否则补丁会被覆盖 |
| 工作区备份与插件备份 | `F:\work-data\haas\haas-backup` | 含 `.vsix`、`.zip`、驱动、工具链、完整工作区备份、`README.md` |
| CP210x 驱动 | 已安装，识别为 COM4 | 原始包见 `haas-backup\CP210x_Windows_Drivers.zip` |
| Python + aos-tools | `C:\ProgramData\aos\miniconda3` | `aos` 命令在 `C:\ProgramData\aos\miniconda3\Scripts` |
| ARM GNU 工具链 | `F:\work-data\haas\arm-toolchain`，联接 `D:\arm-none-eabi-tc` | 路径不能含空格，已入用户 PATH |
| HaaS C 固件源码 | `F:\work-data\haas\haas1000-demo` | LFS 已拉取，含 `bes_download.exe` 与编译产物 |
| 烧录工具 | `F:\work-data\haas\firmware` | 含 `haas1000_write_flash_main.exe`、`haaseduk1.zip` 等 |
| Python 板载存根 | `F:\work-data\haas\.utility` | 板载 `utime`、`driver` 等 API 的参考实现/类型提示 |
| 烧录 Python 工具 | `F:\work-data\haas\burn` | `flash_program.py`、`flash_program_ll.py`、`ymodem.py` |
| 串口终端脚本 | `F:\work-data\haas\serial_term.py` | 辅助串口脚本 |
| 环境清单 | `F:\work-data\haas\HaaS1000-烧录环境清单.md` | 固件烧录参数、分区表与已知坑 |

## 4. HaaS Studio 插件补丁内容

补丁均在 `F:\.vscode\extensions\haas.haas-studio-2.3.1\dist\extension.js`，并已打包到 `haas-backup\haas-studio-2.3.1-patched.vsix` 与 `haas-studio-2.3.1-patched.zip`。

1. 将 `require("serialport")` 指向插件自带原生模块 `F:/.vscode/extensions/haas.haas-studio-2.3.1/node_modules/serialport`，解决一直停在 `Connecting to COM4...` 的问题。
2. 串口连接超时从 15 秒调整为 5 秒，`setSerialPort` 失败时显式走错误回调。
3. 上传完成后发送 `Ctrl-B` / `Ctrl-C` / `Ctrl-D` / `reboot`，让板子回到 `MicroPython v1.15 on 2021-07-01; HaaS with AliOS` REPL。
4. 修复「调试运行」：执行当前 `.py` 前发送 `Ctrl-B` / `Ctrl-C` / `Ctrl-D` / `reboot` / `python`，避免把 Python 源码当作 AliOS `ash` 命令执行导致 `cmd not found` 或 `Python is running, cannot start another engine`。

## 5. 开发流程（新会话直接照做）

1. 打开 VS Code 工作区 `F:\work-data\haas`。
2. 编辑 `src\main.py` 或新建 `src\` 下的 Python 文件。
3. 若 HaaS Console 未连接，点击状态栏「串口（`debug-disconnect 串口`）」，选择 `COM4`，波特率 `1500000`。
4. 两种运行方式：
   - 「部署运行」（`repo-sync 部署运行`）：上传项目文件到板载 `/data/pyamp` 并重启进入 MicroPython；适合验证上电自启动文件 `main.py`。
   - 「调试运行」（`run 调试运行`）：重启并进入 MicroPython，然后把当前打开的 `.py` 源码直接执行；适合快速迭代。
5. 验证成功标志：HaaS Console 出现 `Upload done, resetting board` 或进入 `>>>`，随后能看到程序输出；已实测打印 `Hello Python`。

## 6. 板载 MicroPython 与 API 注意事项

- 板载运行时：`MicroPython v1.15 on 2021-07-01; HaaS with AliOS`。
- GPIO 通过 `from driver import GPIO` 使用，`gpio.open(name)` → `gpio.write(0/1)` → `gpio.close()`；LED 名称 `led_r`、`led_g`、`led_b`，低电平点亮。
- `utime.sleep_ms(ms)` 可用；IDE 的 `import` 提示由 `.utility` 存根和 `settings.json` 处理。
- 更多板载模块用法可参考 `F:\work-data\haas\.utility` 与 `F:\work-data\haas\haas1000-demo`。

## 7. 固件烧录（仅在需要重刷系统时）

当前板子已经可以运行 MicroPython Python 应用；只有需要重刷底层固件时才执行下面步骤。详细参数见 [HaaS1000-烧录环境清单.md](./HaaS1000-烧录环境清单.md)。

- 下载模式：上电时按住板子 Download/boot 键，放电后松开。
- 烧录工具：`F:\work-data\haas\firmware\haas1000_write_flash_main.exe` 或 `haas1000-demo` 中的 `bes_download.exe`。
- 控制台串口固定 `UART0 1500000`，不是 115200。
- CP210x 大文件传输可能掉线（错误 31），重插 USB 后重试即可。

## 8. 已验证结论与恢复方式

- 「部署运行」和「调试运行」均已实测通过。
- 如需在另一台机器恢复插件：VS Code 扩展视图 →「从 VSIX 安装…」→ `F:\work-data\haas\haas-backup\haas-studio-2.3.1-patched.vsix`。
- 如需恢复工作区：解压 `F:\work-data\haas\haas-backup\haas-workspace-backup.zip` 到 `F:\work-data\haas`。
- 所有备份包已通过 7-Zip 完整性校验。
