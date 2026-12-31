# haas-js SDK 补丁基线

## 上游基线

- 上游仓库：`https://github.com/alibaba/AliOS-Things`
- 基线 commit：`a99f20706f9c666903a12a205edce13263b1fadb`（add backlight/button/lcd/uvoice/unzip test cases）
- fork 仓库：`https://github.com/wy3/AliOS-Things`（master HEAD 与基线一致）
- SDK 工作区：`F:\work-data\haas\haas-js`

## 补丁清单（按应用顺序）

| 补丁 | 内容 |
|---|---|
| `0001-amp-bt-host-add-hid-and-security-native-methods.patch` | QuickJS `BT_HOST` 原生模块：新增 `hid_init`/`hid_set_report_map`/`hid_send_key`/`hid_notify_send`/`kv_del`/`security`，连接句柄缓存 `g_current_conn_handle` |
| `0002-amp-bt-host-js-add-hid-security-clearbond.patch` | `bt_host.js` 封装：HID 方法、`security(level)`、`clearBond()`、`kv_del` |
| `0003-amp-bt-host-bytecode-regenerate.patch` | 用 `qjsc.exe` 重新生成的 `jslib_bt_host.c` 字节码（由 0002 源码产生） |
| `0004-ble-host-settings-kv-load-bond-from-flash.patch` | 修复 `settings_kv_load` 空实现：用 `kv_item_traverse` 从 flash 加载 `bt/` 前缀 bond/LTK |
| `0005-amp-demo-config-gcc15-and-standard-bond.patch` | `amp_demo/package.yaml`：GCC15 兼容 CFLAGS、`haaseduk1`/`wifi` depends、工具链路径、标准 bond 配置（`CONFIG_BT_ECC`、`CONFIG_BT_SMP_ENFORCE_MITM=0`、`CONFIG_BT_SMP_ALLOW_UNAUTH_OVERWRITE`、`CONFIG_BT_KEYS_OVERWRITE_OLDEST`、`CONFIG_BT_MAX_PAIRED=3`） |
| `0006-gcc15-compat-fixes.patch` | GCC 15 编译兼容：`newlib_stub.c`、`spi_dev.c`、`uart_dev.c`、`cht8305.c`、`module_aiot_ntp.c` |

## 应用命令

```bash
cd haas-js
git checkout a99f20706f9c666903a12a205edce13263b1fadb
git apply --whitespace=nowarn ../features/blehid/patches/0001-*.patch
git apply --whitespace=nowarn ../features/blehid/patches/0002-*.patch
git apply --whitespace=nowarn ../features/blehid/patches/0003-*.patch
git apply --whitespace=nowarn ../features/blehid/patches/0004-*.patch
git apply --whitespace=nowarn ../features/blehid/patches/0005-*.patch
git apply --whitespace=nowarn ../features/blehid/patches/0006-*.patch
```

## JS 应用

权威副本在 `features/blehid/app/`（`app.js`、`app.json`）。
构建前复制到 `haas-js/hardware/chip/haas1000/prebuild/data/data/jsamp/`，再打包 littlefs：

```powershell
& "haas-js\hardware\chip\haas1000\release\auto_build_tool\mklittlefs.exe" -c "haas-js\hardware\chip\haas1000\prebuild\data" -d 5 -b 4096 -p 1198 -s 4907008 "haas-js\hardware\chip\haas1000\prebuild\littlefs.bin"
```

## 构建

```powershell
cd haas-js\solutions\amp_demo
& 'C:\ProgramData\aos\miniconda3\python.exe' 'C:\ProgramData\aos\miniconda3\Scripts\scons' --board=haaseduk1
```

产物：`haas-js\solutions\amp_demo\out\amp_demo@haaseduk1.bin`（约 1.67 MB）与 `.elf`。
工具链：`D:\arm-none-eabi-tc`（ARM GNU 15.2，arm-none-eabi）。

## 烧录

- 串口 COM4 @ 1500000；重启窗口发 `w` 进 2ndboot CLI。
- RTOS 镜像烧到**当前运行分区的 backup**（A=`0x2a000`=172032，B=`0x5ba000`=598064；十进制输入时首字符会被吞，用前导 1 补偿，如 `11172032`）。
- littlefs 烧到共享分区 `0xB32000`=11739136（同上用 `1111739136`）。
- `[4] Switch AB Boot` 切换启动分区，`[3] Show AB Boot` 查看，`[2] System Reboot` 重启。

## 维护约定

- SDK 改动定稿后重新导出补丁并更新本文件；fork 分支 `feature/blehid` 为权威归属，补丁快照供顶层仓库审查。
- JS 应用一律以 `features/blehid/app/` 为权威副本，不直接长期编辑 `prebuild/data/data/jsamp/`。
