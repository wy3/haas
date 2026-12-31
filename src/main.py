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
