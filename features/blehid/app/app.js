import * as bt_host from 'bt_host'
import * as gpio from 'gpio'

var DEVICE_NAME = 'HaaS-HID-KBD'

// Standard boot keyboard report descriptor (8-byte input report)
var REPORT_MAP = [
    0x05, 0x01, 0x09, 0x06, 0xA1, 0x01,
    0x05, 0x07, 0x19, 0xE0, 0x29, 0xE7,
    0x15, 0x00, 0x25, 0x01, 0x75, 0x01, 0x95, 0x08, 0x81, 0x02,
    0x95, 0x01, 0x75, 0x08, 0x81, 0x01,
    0x95, 0x05, 0x75, 0x01, 0x05, 0x08, 0x19, 0x01, 0x29, 0x05, 0x91, 0x02,
    0x95, 0x01, 0x75, 0x03, 0x91, 0x01,
    0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65, 0x05, 0x07, 0x19, 0x00, 0x29, 0x65, 0x81, 0x00,
    0xC0
]

// Adv: Flags + 16-bit Service UUID 0x1812 (HID)
var ADV_DATA = '02010603031218'
// Scan response: Appearance = HID Keyboard (0x03C1)
var SCAN_RSP_DATA = '0319c103'

var KEY_A = [0, 0, 0x04, 0, 0, 0, 0, 0]
var KEY_NONE = [0, 0, 0, 0, 0, 0, 0, 0]

globalThis.kb = bt_host.open({
    deviceName: DEVICE_NAME,
    conn_num_max: 1,
    success: function () {
        console.log('kbd: bt host init success')
    },
    failed: function () {
        console.log('kbd: bt host init failed')
    }
})

function startAdv() {
    kb.start_adv({
        type: 0,
        adv_data: ADV_DATA,
        scan_rsp_data: SCAN_RSP_DATA,
        interval_min: 160,
        interval_max: 320,
        channel_map: 7,
        success: function () {
            console.log('kbd: start adv success')
        },
        failed: function () {
            console.log('kbd: start adv failed')
        }
    })
}

function sendKeyOnce() {
    kb.hid_send_key(KEY_A)
    setTimeout(function () {
        kb.hid_send_key(KEY_NONE)
    }, 30)
}

var r = kb.hid_init()
console.log('kbd: hid_init ret=' + r)
r = kb.hid_set_report_map(REPORT_MAP)
console.log('kbd: hid_set_report_map ret=' + r)

startAdv()

var LED1 = gpio.open({
    id: 'L1',
    success: function () {
        console.log('kbd: LED1 gpio open success')
    },
    fail: function () {
        console.log('kbd: LED1 gpio open failed')
    }
})

var KEY1 = gpio.open({
    id: 'KEY1',
    success: function () {
        console.log('kbd: KEY1 gpio open success')
    },
    fail: function () {
        console.log('kbd: KEY1 gpio open failed')
    }
})

KEY1.onIRQ({
    cb: function () {
        console.log('kbd: KEY1 pressed')
        sendKeyOnce()
    }
})

kb.on('connect', function (conn_handle) {
    console.log('kbd: connected, handle=' + conn_handle)
    LED1.writeValue(1)
    // 主动发起安全请求：主机无 LTK 则触发配对，有 LTK 则直接加密
    kb.security(2)
})

kb.on('disconnect', function (conn_handle) {
    console.log('kbd: disconnected')
    LED1.writeValue(0)
    // 标准 bond 模式：断开不清 bond，保留 LTK 供重连加密；
    // 清 bond 仅通过显式 kb.clearBond()（长按配对键或 REPL）触发
    setTimeout(function () {
        kb.adv_flag = false
        startAdv()
    }, 200)
})