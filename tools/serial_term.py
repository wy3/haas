#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
HaaS EDU K1 串口终端
用法: python serial_term.py [COM口] [波特率]
默认: COM4 1500000
输入 :exit 退出
"""
import sys
import serial
import serial.tools.list_ports

PORT = sys.argv[1] if len(sys.argv) > 1 else 'COM4'
BAUD = int(sys.argv[2]) if len(sys.argv) > 2 else 1500000


def main():
    ports = list(serial.tools.list_ports.comports())
    if PORT not in [p.device for p in ports]:
        print('未检测到 %s，可用端口:' % PORT)
        for p in ports:
            print('  %s  %s' % (p.device, p.description))
        sys.exit(1)

    ser = serial.Serial(PORT, BAUD, timeout=0.05)
    print('串口已打开: %s @ %d (输入 :exit 退出)' % (PORT, BAUD))
    print('=' * 40)

    import threading

    def reader():
        while True:
            try:
                data = ser.read(ser.in_waiting or 1)
                if data:
                    sys.stdout.write(data.decode('utf-8', errors='replace'))
                    sys.stdout.flush()
            except Exception:
                break

    t = threading.Thread(target=reader, daemon=True)
    t.start()

    try:
        while True:
            line = input()
            if line.strip() == ':exit':
                break
            ser.write((line + '\r\n').encode('utf-8'))
    except KeyboardInterrupt:
        pass
    finally:
        ser.close()
        print('串口已关闭')


if __name__ == '__main__':
    main()
