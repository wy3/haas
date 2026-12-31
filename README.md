# HaaS EDU K1 项目

基于 HaaS EDU K1（HaaS1000）的 JS 轻应用开发。自研内容按**功能集**组织在 `features/`，上游 SDK 以只读检出方式使用。

## 目录结构

```text
F:\work-data\haas\
├── features/
│   └── blehid/          # BLE HID 键盘功能集（app/patches/docs）
├── tools/               # 跨功能共用脚本（ymodem、串口终端、烧录）
├── docs/                # 项目级文档
├── src/                 # 早期 MicroPython 示例（保留参考）
├── logs/                # 调试日志归档（不入库）
├── haas-js/             # AliOS-Things 检出（fork: wy3/AliOS-Things，基线 a99f2070）
├── haas1000-demo/       # 早期 C 固件参考（只读参考）
├── firmware/            # 原厂 MicroPython 烧录工具备份（勿放新镜像）
├── haas-backup/         # 环境备份（插件 vsix、工具链 zip、驱动）
├── arm-toolchain/       # ARM GNU 工具链（链接 D:\arm-none-eabi-tc）
└── _cp210x/             # CP210x 驱动
```

## 功能集

- **blehid**：BLE HID 键盘（HOGP），标准 bond 管理。见 [features/blehid/README.md](./features/blehid/README.md)

## 上游 SDK 维护方式

`haas-js` 是 `alibaba/AliOS-Things` 的检出，基线 `a99f2070`，remote 指向用户 fork `github.com/wy3/AliOS-Things`：

- SDK 改动提交到 fork 的 `feature/blehid` 分支并推送（权威归属）
- `features/blehid/patches/` 保留补丁快照 + `BASELINE.md`（基线 commit、补丁顺序、应用命令）
- JS 应用以 `features/blehid/app/` 为权威副本，构建时同步到 `haas-js/.../prebuild/data/data/jsamp/`

新机器重建：clone fork → checkout 分支（或按 `BASELINE.md` 应用补丁）→ 复制 `features/<f>/app/` → 打包 littlefs → 编译。

## 构建 / 烧录

- 编译：`haas-js/solutions/amp_demo` 下 `scons --board=haaseduk1`（工具链 `D:\arm-none-eabi-tc`）
- 烧录：COM4 @ 1500000，重启窗口发 `w` 进 2ndboot CLI；**详细流程、分区地址、输入坑、GUI 烧录工具与验证步骤见 [docs/plans/2026-12-31-haas-flashing-guide.md](./docs/plans/2026-12-31-haas-flashing-guide.md)**
- 构建产物会自动同步到 GUI 烧录工具目录 `haas-js/hardware/chip/haas1000/release/write_flash_gui/ota_bin/`（`ota_rtos.bin` = AMP 固件，`littlefs.bin` = 含 `app.js` 的文件系统）；`firmware/` 是原厂 MicroPython 烧录工具备份，不要往里放新镜像
- 环境细节与已知坑：[HaaS1000-烧录环境清单.md](./HaaS1000-烧录环境清单.md)

## 注意事项

- HaaS Studio 插件 `haas.haas-studio-2.3.1`（`F:\.vscode\extensions\`）已打补丁，**不要升级/重装**；备份见 `haas-backup/`
- CP210x 大文件传输可能掉线（错误 31），重插 USB 重试
- 本仓库不含大体积二进制与上游 SDK；`logs/` 归档的调试日志不入库
