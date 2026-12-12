# Round LCD Wristwatch review

**Keep USB unplugged, the battery disconnected and the switch off.** This is a review of a plan. The saved program tests two colors and a button. It does not tell time. All eight project checks were open when I read the project. No hardware was tested.

## What matches

I compared the six wires with [Seeed's standard XIAO ESP32-S3 pin table](https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/), [Espressif's board definitions](https://github.com/espressif/arduino-esp32/blob/master/variants/XIAO_ESP32S3/pins_arduino.h) and the saved program. GPIO is the chip's pin number. The D label is the name on the board.

| Board | GPIO in program | Other end | Job |
| --- | ---: | --- | --- |
| D10 | 9 | Screen SDA | Send display data |
| D8 | 7 | Screen SCL | Send clock pulses |
| D3 | 4 | Screen CS | Select the screen |
| D1 | 2 | Screen DC | Select data or command |
| D0 | 1 | Screen RST | Reset the screen |
| D4 | 5 | Button | Read a press |

The order of the five display arguments matches the [Adafruit library](https://github.com/adafruit/Adafruit_GC9A01A/blob/master/Adafruit_GC9A01A.h). This program uses SPI, a way to send data with a separate clock wire. It uses the button input's [internal pull-up](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/gpio.html). This holds the input high until the button connects it to ground. The program waits for a stable change for 30 milliseconds. It starts blue and switches between green and blue on presses. I read the program but did not compile or run it on a board. The map calls this a wake button. The program has no sleep or wake function.

The [Seeed specification](https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=15) agrees on the standard board's dual-core processor, speed up to 240 MHz, 8 MB each of flash and extra memory, Wi-Fi and Bluetooth LE. **Check the case size.** Pinbin lists a width of 17.5 mm. Seeed gives 21 × 17.8 × 5.0 mm. Measure the actual board with its headers before buying a case.

The other four groups of wires in the map are as follows.

- The screen and button share board ground (GND). The screen supply goes from 3V3 to VCC. Seeed identifies 3V3 as an output.
- Battery negative goes to BAT−. Battery positive passes through the switch to BAT+. The switch breaks this path in both directions. It can stop charging too. It cannot turn off USB power. The two sides of the switch must stay separate on the breadboard.

## Power limits that matter

The [Seeed series data sheet](https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=43) gives different test results for each supply in Table 4-2. The 3.3 V output reached 1,000 mA on USB and 650 mA on battery power. Both totals include the board. The [getting started page](https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/) gives 700 mA. That single value in Pinbin cannot serve as the screen allowance on battery power. The saved 80 mA board load and 50 mA display load are unverified. Do not use them to predict battery life. Current at the battery and current at the 3.3 V output are different measurements.

The [Power-Xtra PX612537 sheet, Rev 003](https://birikimpilleri.net/documents/contract/017BDFE8-BE1F-04DD-D97BA49890AD550C.PDF) lists protection, 510 mAh nominal capacity (500 mAh minimum), 3.7 V nominal voltage and 4.2 V charge voltage. It lists 100 mA standard charge, 250 mA maximum continuous charge and 500 mA maximum continuous discharge. The last two limits have different jobs. The recorded pouch size agrees with the drawing at 6.1 × 25 × 37 mm, with a tolerance of 1 mm on each dimension. The battery protection circuit does not guarantee that the board stays in its working range.

- [Seeed Table 6-2](https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=68) gives a battery input range of 3.3 to 4.2 V. Power-Xtra lists 2.75 V as the discharge cutoff and 2.40 V for protection detection. Both are below 3.3 V. The plan needs a way to stop use before the board voltage falls too low. The test program has none.
- [Seeed Table 4-3](https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=46) lists 4.2 V and estimates about 100 mA. The [version 1.3 circuit drawing](https://files.seeedstudio.com/wiki/SeeedStudio-XIAO-ESP32S3/res/XIAO_ESP32S3_V1.3_SCH_260115.pdf#page=4) calculates 110 mA. The wiki also lists 50 mA for the standard board. These figures are below 250 mA. They do not prove a maximum for the board in hand. Confirm the revision, charger and polarity first. Seeed warns that the battery pads have no protection against reversed wires.
- The live source check reported a download size error for the Seeed data sheet. I read the PDF separately. A number marked “found” can come from another page. It does not prove which supply or board version the number describes.

## What still needs inspection

| Part | Evidence and open question |
| --- | --- |
| U1 and BT1 | Match the board revision and both battery pad marks to the maker's drawing. Check the actual pack label, connector and polarity. Plan a removable connection so the battery can stay separate during soldering and USB tests. |
| DISP1 | The [seller listing](https://www.robolinkmarket.com/gc9a01-128-inc-240x240-yuvarlak-ips-tft-lcd-ekran-modulu-pcb) describes a 240 × 240 GC9A01 display at 3.3 V. The [photo](https://robolinkmarket.tsoftcdn.com/gc9a01-128-inc-240x240-yuvarlak-ips-tft-lcd-ekran-modulu-pcb-robolink-market-21731-11-O.jpg) shows all seven labels. Obtain the exact module's maker data for signal voltage and peak current with the backlight on. Check the actual header and pin order. |
| SW1 | The [seller listing](https://www.robolinkmarket.com/surgulu-on-off-switch-ic-205) does not establish a safe current for this build. Verify the switch rating and which pair closes only in the intended ON position. COM and NO are map names. |
| BTN1 | No exact maker or model. The saved part still says to use diagonal legs. Ignore that shortcut. Check the loose button with a meter. Use a pair that connects only during a press. See [Fluke's switch test, Figure 4](https://media.fluke.com/72b063d9-22bd-44a7-a91b-b2c100f399c5_original%20file.pdf#page=17). Never use continuity mode on the battery. |
| BB1 | The [BB400 layout](https://www.busboard.com/BB400) applies only to that model. Check which holes and rail sections connect on the actual empty board. |
| HDR1, JMP1, JMP2 | The [header listing](https://www.robotistan.com/1x40-180-15mm) says 40 pins and 15 mm. Check spacing, fit, wire ends, quantity and ratings. The project requests one of each jumper type. One line in stock does not count the wires in the map. |
| TAPE1 | No exact tape specification. Insulation over solder joints does not provide a rigid case or keep a wire from pulling loose. |

## Order for a later bench test

1. Keep both sources disconnected and the switch off. Resolve the part questions first. Keep the battery away from soldering. Inspect for exposed wire and solder bridges.
2. Check ground connections first. Leave the battery out.
3. Check each signal and button wire against the actual labels.
4. Check the screen supply wire with power still off.
5. Check for shorts between power and ground. Resolve all warnings. Confirm the display limits before USB power. Do not use the first power test to discover an unknown voltage limit.
6. Only after these checks, test on USB alone with the battery physically separate. Disconnect USB before any changes. Stop if anything heats up or restarts. Battery operation and charging need separate checks of the limits above. Keep the prototype off your wrist. A rigid case must keep sharp pins, heat and pressure away from the pouch and skin.

## What Pinbin caught and missed

The local wiring check returned an unverified draft. The local guide stopped before power. These are useful warnings. The saved code matched six pins. Swapping the button and screen select numbers in a copy still matched all six. The new code check flags a possible output on a button wire. It cannot detect every swap between two outputs, read every library or confirm physical wiring. Review the code report separately from the wiring report.

The next useful app change is to store the battery working range and separate power budgets for USB and battery use. Each budget needs to say whether it includes the board. This takes more part data and source checks. It avoids giving a pass based on one number that applies only in another test.
