# HaaS EDU K1 BLE HID 键盘功能集

JS 轻应用（AMP QuickJS）模拟 BLE HID 键盘（HOGP），硬件为 HaaS EDU K1（HaaS1000）。

## 目录结构

```text
features/blehid/
├── app/        # JS 应用权威副本（app.js / app.json）
├── patches/    # 依赖的 SDK 补丁 + BASELINE.md（基线、顺序、应用命令）
└── docs/       # 设计方案、进度日志、标准 bond 策略
```

## 功能

- 标准键盘 Report Map（63 字节），KEY1 按键发送字母 `A`
- HOGP 服务使用 ble_host 原生 `hids.c`（`hids_init` + `set_data_map` + `hids_key_send`）
- 广播：Flags + UUID 0x1812，扫描响应 Appearance = HID Keyboard
- **标准 bond 模式**：bond 持久化（flash KV）、允许新配对覆盖（`CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE`）、连接后主动 `security(2)` 请求加密、断开不清 bond；显式 `kb.clearBond()` 供用户主动重置
- 连接状态 LED（L1），断开 200ms 后自动恢复广播

## 快速开始

1. 按 `patches/BASELINE.md` 应用 SDK 补丁到 `haas-js` 工作区
2. 把 `app/` 内容复制到 `haas-js/hardware/chip/haas1000/prebuild/data/data/jsamp/`
3. 按 `patches/BASELINE.md` 中命令打包 littlefs 并编译
4. 按 `patches/BASELINE.md` 中烧录说明烧录

## 验证要点

- 首次配对：Windows/手机配对成功，设备端 `encrypt 0x01`，保存 `bt/keys/...`
- 删除设备重配：Windows 删除设备后**不手动清设备端 KV**，直接重新添加应成功（依赖 bond 覆盖）
- 重启重连：板子重启后主机用已存 LTK 自动加密重连
- 按 KEY1 输入 `a`；连接时 L1 亮、断开灭

## 已知注意事项

- 2ndboot 十进制地址输入会吞首字符，用前导 `1` 补偿（见 `patches/BASELINE.md`）
- `hids.c` Report Input 权限为 `GATT_PERM_READ_AUTHEN`（L3），Just Works 为加密级 L2；实测可用，如遇权限问题改 `GATT_PERM_READ_ENCRYPT`
- 详细调试记录与坑见 `docs/2026-12-31-blehid-keyboard-progress.md`
