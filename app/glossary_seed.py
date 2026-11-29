"""Comprehensive beginner electronics glossary written strictly in ASD-STE100 (Simplified Technical English)."""
from __future__ import annotations

GLOSSARY_CATEGORIES: list[str] = [
    "Electricity & Power",
    "Circuit Basics",
    "Components & Parts",
    "Signals & Protocols",
    "Soldering & Bench",
]

GLOSSARY_SEED: list[dict[str, str]] = [
    # --- Electricity & Power ---
    {
        "id": "voltage",
        "term": "Voltage (V)",
        "category": "Electricity & Power",
        "summary": "Electrical pressure that pushes electric current through a circuit, measured in volts (V).",
        "rule_of_thumb": "Match the supply voltage to the part rating. Too much voltage damages chips immediately.",
        "keywords": "voltage,3.3v,5v,9v,vcc,vin,volts",
    },
    {
        "id": "current",
        "term": "Current (A / mA)",
        "category": "Electricity & Power",
        "summary": "The flow rate of electric charge through a wire or component, measured in amperes (A) or milliamps (mA).",
        "rule_of_thumb": "Do not power motors or relays directly from a microcontroller GPIO pin. Use a driver board or external supply.",
        "keywords": "current,ma,10a,amp,brown out,motor,uln2003,relay",
    },
    {
        "id": "resistance",
        "term": "Resistance (Ω)",
        "category": "Electricity & Power",
        "summary": "Opposition to electric current flow, measured in ohms (Ω), kilo-ohms (kΩ), or mega-ohms (MΩ).",
        "rule_of_thumb": "Check unknown loose resistors with your multimeter in Ω mode before you place them in a circuit.",
        "keywords": "resistance,ohm,ω,resistor,220ω,1kω,10kω,potentiometer",
    },
    {
        "id": "ohms-law",
        "term": "Ohm's Law (V = I × R)",
        "category": "Electricity & Power",
        "summary": "The core rule linking voltage (V), current (I), and resistance (R): Voltage equals Current times Resistance.",
        "rule_of_thumb": "To pick an LED resistor, divide the extra voltage (supply minus LED voltage) by the LED current from its datasheet. The LED resistor calculator on the Bench does this for you.",
        "keywords": "ohm,resistor,led,voltage,current",
    },
    {
        "id": "power-watts",
        "term": "Power (W)",
        "category": "Electricity & Power",
        "summary": "The rate of electrical energy use or heat output, measured in watts (W). Power equals Voltage times Current.",
        "rule_of_thumb": "Power in a resistor = voltage across it × current through it. Use a resistor rated for at least twice that power. Standard 1/4 W resistors suit most small signal and LED circuits.",
        "keywords": "watt,1/4w,100w,power,heater,mq-2,fnirsi",
    },
    {
        "id": "dc-vs-ac",
        "term": "DC vs AC",
        "category": "Electricity & Power",
        "summary": "Direct Current (DC) flows in one direction (batteries, USB, microcontrollers). Alternating Current (AC) reverses direction (wall outlets).",
        "rule_of_thumb": "Stick to low-voltage DC (3.3V to 12V) while you learn. Keep mains AC away from open breadboards.",
        "keywords": "dc,ac,mains,battery,usb,relay",
    },
    {
        "id": "polarity",
        "term": "Polarity (+ / −)",
        "category": "Electricity & Power",
        "summary": "The required direction of current flow for a part. Polarized parts (LEDs, ICs, sensors) work in only one orientation.",
        "rule_of_thumb": "Check VCC (+) and GND (−) twice before you apply power. Reversed power can destroy many parts, for example sensors such as the LM35.",
        "keywords": "polarity,polarized,non-polarized,vcc,gnd,led,lm35,oled",
    },
    {
        "id": "ground",
        "term": "Common Ground (GND)",
        "category": "Electricity & Power",
        "summary": "The 0V reference point for a circuit. All connected boards and power supplies must share one common GND wire.",
        "rule_of_thumb": "Connect GND between your microcontroller and external motor or sensor power supplies first.",
        "keywords": "gnd,ground,battery,uln2003,relay,cathode",
    },
    {
        "id": "short-circuit",
        "term": "Short Circuit",
        "category": "Electricity & Power",
        "summary": "An unintended low-resistance path directly between power (+) and ground (−) that causes sudden high current and heat.",
        "rule_of_thumb": "Straddle DIP chips across the breadboard center trench so opposing pins do not short together.",
        "keywords": "short,dip,breadboard,tactile,switch,solder bridge",
    },
    {
        "id": "forward-voltage",
        "term": "Forward Voltage (Vf)",
        "category": "Electricity & Power",
        "summary": "The voltage across an LED when it is on. Typical values: red, yellow and green about 1.6–2.4 V; blue and white about 2.8–4.0 V. Your LED's datasheet gives the exact value.",
        "rule_of_thumb": "Use a smaller resistor for blue/white LEDs than for red LEDs at the same supply voltage.",
        "keywords": "forward voltage,led,blue,white,red,yellow,diode",
    },
    {
        "id": "usb-c-pd",
        "term": "USB-C PD (Power Delivery)",
        "category": "Electricity & Power",
        "summary": "A USB-C charging standard in which the charger and the device agree on a higher voltage (the standard steps are 9 V, 15 V and 20 V) for high-power devices such as smart soldering irons.",
        "rule_of_thumb": "Use a PD charger that supplies the voltage and power your device needs. Above 3 A (more than 60 W), the USB-C cable must be E-marked; check the device's page for its exact needs.",
        "keywords": "usb-c,pd,fnirsi,hs-02a,100w",
    },
    # --- Circuit Basics ---
    {
        "id": "pull-up-resistor",
        "term": "Pull-Up Resistor",
        "category": "Circuit Basics",
        "summary": "A resistor (usually 10kΩ) between a signal pin and VCC that keeps the pin steady HIGH when no switch pulls it LOW.",
        "rule_of_thumb": "For push buttons, turn on the pin's internal pull-up in code (INPUT_PULLUP in Arduino, Pin.PULL_UP in MicroPython). Some pins have no internal pull-up: check the board pinout, and add a 10 kΩ resistor if needed.",
        "keywords": "pull-up,pullup,input_pullup,dht11,sw-520d,joystick,10kω",
    },
    {
        "id": "floating-pin",
        "term": "Floating Pin",
        "category": "Circuit Basics",
        "summary": "An unconnected digital input pin that picks up electrical noise and flips randomly between HIGH and LOW.",
        "rule_of_thumb": "Never leave an active input pin floating. Enable INPUT_PULLUP or add a 10kΩ pull-up or pull-down resistor.",
        "keywords": "floating,pull-up,pull-down,input_pullup,button,switch",
    },
    {
        "id": "voltage-divider",
        "term": "Voltage Divider",
        "category": "Circuit Basics",
        "summary": "Two resistors connected in series that step a higher voltage down to a lower, safer voltage.",
        "rule_of_thumb": "Use a 1kΩ and 2kΩ resistor pair to step a 5V HC-SR04 Echo signal down to 3.3V.",
        "keywords": "voltage divider,echo,hc-sr04,ldr,potentiometer",
    },
    {
        "id": "current-limiting-resistor",
        "term": "Current-Limiting Resistor",
        "category": "Circuit Basics",
        "summary": "A resistor placed in series with an LED or display segment to stop excess current from burning out the diode.",
        "rule_of_thumb": "Always put a resistor in series with a bare LED. The value depends on the supply voltage and the LED: work it out with the LED resistor calculator on the Bench.",
        "keywords": "current-limiting,220ω,led,5611ah,5641ah,dot matrix",
    },
    {
        "id": "common-cathode",
        "term": "Common Cathode",
        "category": "Circuit Basics",
        "summary": "An LED display layout where all negative (cathode) legs connect together to GND, and each segment lights when driven HIGH.",
        "rule_of_thumb": "Connect the common cathode pin to GND. Drive each segment pin HIGH through a resistor.",
        "keywords": "common cathode,cathode,5611ah,5641ah,7-segment",
    },
    {
        "id": "anode-vs-cathode",
        "term": "Anode vs Cathode",
        "category": "Circuit Basics",
        "summary": "The two terminals of a diode or LED. The anode is positive (+, longer leg) and the cathode is negative (−, shorter leg near the flat edge).",
        "rule_of_thumb": "Look for the flat rim on the plastic base of a 5mm LED to find the negative cathode even if the legs are trimmed.",
        "keywords": "anode,cathode,led,flat rim,longer leg,ltr-323db",
    },
    {
        "id": "multiplexing",
        "term": "Multiplexing",
        "category": "Circuit Basics",
        "summary": "Rapidly switching rows, columns, or digits on and off one at a time so many LEDs share fewer microcontroller pins.",
        "rule_of_thumb": "Refresh the whole display at least 60 times per second. 100 times per second or more looks steadier, also when you move your eyes.",
        "keywords": "multiplexing,5641ah,dot matrix,8x8,keypad,4x4",
    },
    {
        "id": "debouncing",
        "term": "Switch Debouncing",
        "category": "Circuit Basics",
        "summary": "Filtering out rapid mechanical contact bounces (a few milliseconds) so one button press registers only once in code.",
        "rule_of_thumb": "Most buttons bounce for a few milliseconds, but some bounce much longer. Ignore changes for about 20 ms after a press; if one press still counts twice, make the wait longer.",
        "keywords": "button,switch,tactile,sw-520d,keypad,joystick",
    },
    {
        "id": "continuity",
        "term": "Continuity",
        "category": "Circuit Basics",
        "summary": "A multimeter test that beeps when electricity flows freely between two points, confirming a solid wire or solder joint.",
        "rule_of_thumb": "Turn off circuit power before you test continuity or resistance.",
        "keywords": "continuity,multimeter,ut33d,beep mode",
    },
    {
        "id": "analog-vs-digital",
        "term": "Analog vs Digital",
        "category": "Circuit Basics",
        "summary": "Digital pins read only ON (HIGH) or OFF (LOW). Analog pins measure a continuous voltage range, such as light level or knob angle.",
        "rule_of_thumb": "Connect potentiometers, LDRs, LM35, and joysticks to analog input pins (A0 / ADC).",
        "keywords": "analog,adc,lm35,ldr,potentiometer,mq-2,hw-038,joystick",
    },
    # --- Components & Parts ---
    {
        "id": "microcontroller",
        "term": "Microcontroller (MCU)",
        "category": "Components & Parts",
        "summary": "A small single-chip computer (like ATmega328P, ESP32, or RP2350) that runs your code and controls pins directly.",
        "rule_of_thumb": "Use Arduino Uno for 5V learning, Pico 2 for MicroPython/PIO, and ESP32 when you need WiFi or Bluetooth.",
        "keywords": "microcontroller,esp32,pico,arduino,atmega328p,rp2350",
    },
    {
        "id": "resistor",
        "term": "Resistor",
        "category": "Components & Parts",
        "summary": "A passive two-leg part that limits current or divides voltage. Resistors have no polarity and work in either direction.",
        "rule_of_thumb": "Keep 220Ω, 1kΩ, and 10kΩ within reach — they cover most breadboard circuits.",
        "keywords": "resistor,220ω,1kω,10kω,metal film,axial",
    },
    {
        "id": "potentiometer",
        "term": "Potentiometer (Pot / Trimpot)",
        "category": "Components & Parts",
        "summary": "A three-pin variable resistor adjusted by a knob or small screwdriver to change voltage, brightness, or sensor threshold.",
        "rule_of_thumb": "Connect the two outer pins to VCC and GND, and read the changing voltage from the middle wiper pin.",
        "keywords": "potentiometer,trimpot,trimmer,b10k,contrast,sound sensor,mq-2,lcd",
    },
    {
        "id": "ldr",
        "term": "Photoresistor (LDR)",
        "category": "Components & Parts",
        "summary": "A Light Dependent Resistor whose resistance drops as ambient light gets brighter.",
        "rule_of_thumb": "Pair an LDR with a 10kΩ fixed resistor in a voltage divider to read brightness on an analog pin.",
        "keywords": "ldr,photoresistor,light dependent",
    },
    {
        "id": "photodiode",
        "term": "Photodiode / Photodetector",
        "category": "Components & Parts",
        "summary": "A light-sensitive diode (often dark-tinted like an LED) that reacts rapidly to infrared or visible light pulses.",
        "rule_of_thumb": "Keep dark-tinted photodetectors separated from regular 5mm LEDs so you do not mix them up.",
        "keywords": "photodetector,photodiode,ltr-323db,ir",
    },
    {
        "id": "capacitor",
        "term": "Capacitor",
        "category": "Components & Parts",
        "summary": "A component that stores small amounts of electric charge to smooth power supply ripples or filter signal noise.",
        "rule_of_thumb": "Check the marking before you connect a capacitor that has polarity. On an aluminium electrolytic capacitor (a can), the stripe marks the negative (−) leg. On a tantalum capacitor, the band marks the POSITIVE (+) leg. A capacitor connected the wrong way round can burst or burn.",
        "keywords": "capacitor,electrolytic,ceramic,sw-520d",
    },
    {
        "id": "diode",
        "term": "Diode",
        "category": "Components & Parts",
        "summary": "A two-leg component that lets electric current flow in only one direction, like a one-way valve.",
        "rule_of_thumb": "Find the silver or white band on the diode body. Current flows toward the banded cathode end.",
        "keywords": "diode,rectifier,flyback,1n4007,1n4148,cathode,anode",
    },
    {
        "id": "transistor",
        "term": "Transistor (BJT / MOSFET)",
        "category": "Components & Parts",
        "summary": "A three-leg electronic switch or amplifier that lets a tiny microcontroller signal control a larger current.",
        "rule_of_thumb": "Read the part code on the flat face and check its pinout (Base/Collector/Emitter or Gate/Drain/Source) before you wire it.",
        "keywords": "transistor,mosfet,bjt,npn,pnp,2n2222,bc547,to-92",
    },
    {
        "id": "voltage-regulator",
        "term": "Voltage Regulator",
        "category": "Components & Parts",
        "summary": "A chip that steps a higher, unstable input voltage (such as 9V) down to a steady 5V or 3.3V output.",
        "rule_of_thumb": "Each board allows a different input voltage on its VIN, VSYS or 5V pin. Find the range in your board's datasheet before you connect a supply. Too much voltage destroys the regulator or the board.",
        "keywords": "regulator,vin,barrel jack,ams1117,7805,9v,battery",
    },
    {
        "id": "schematic",
        "term": "Schematic Diagram",
        "category": "Circuit Basics",
        "summary": "A standardized map of a circuit that uses symbols and lines to show electrical connections, not physical layout.",
        "rule_of_thumb": "Trace power (+) and ground (GND) paths first when you read a new schematic.",
        "keywords": "schematic,diagram,circuit,pinout,wiring",
    },
    {
        "id": "to-92",
        "term": "TO-92 Package",
        "category": "Components & Parts",
        "summary": "A small black half-cylinder plastic housing with three thin legs, common on transistors and LM35 temperature sensors.",
        "rule_of_thumb": "Hold the flat face toward you and read the engraved part code under bright light before you wire it.",
        "keywords": "to-92,lm35,transistor",
    },
    {
        "id": "dip",
        "term": "DIP (Dual In-line Package)",
        "category": "Components & Parts",
        "summary": "A rectangular black chip with two parallel rows of straight pins made to plug directly into a breadboard or socket.",
        "rule_of_thumb": "Place every DIP chip across the center trench of the breadboard. Find the half-moon notch to locate Pin 1.",
        "keywords": "dip,dip-16,74hc595,shift register",
    },
    {
        "id": "smd",
        "term": "SMD (Surface-Mount Device)",
        "category": "Components & Parts",
        "summary": "Tiny flat components soldered directly onto the surface of a PCB instead of through drilled holes.",
        "rule_of_thumb": "Use tweezers and a fine or knife tip when you work near SMD parts.",
        "keywords": "smd,ch340,arduino uno,rgb",
    },
    {
        "id": "breadboard-rail",
        "term": "Breadboard Power Rail",
        "category": "Components & Parts",
        "summary": "The long red (+) and blue (−) columns along the sides of a breadboard that carry power to your circuit.",
        "rule_of_thumb": "Check the colored lines on 830-point breadboards. A gap in the middle means the rail is split in half.",
        "keywords": "breadboard,power rail,830-point,400-point,170-point",
    },
    {
        "id": "perfboard",
        "term": "Perfboard (Protoboard)",
        "category": "Components & Parts",
        "summary": "A rigid drilled board with individual copper solder pads used to turn a breadboard test into a permanent soldered circuit.",
        "rule_of_thumb": "Do not hold your hot iron on phenolic pads for too long, or the copper ring can lift off the board.",
        "keywords": "perfboard,phenolic,copper,solder board",
    },
    {
        "id": "pin-header",
        "term": "Pin Header (2.54mm)",
        "category": "Components & Parts",
        "summary": "A row of metal pins spaced 2.54mm (0.1 inch) apart that matches standard breadboard holes and jumper wires.",
        "rule_of_thumb": "Hold a breakaway strip over a desk or bag when you snap it so the cut section does not fly away.",
        "keywords": "pin header,2.54mm,male,female,castellated,pico 2",
    },
    {
        "id": "castellated-pads",
        "term": "Castellated Pads",
        "category": "Components & Parts",
        "summary": "Half-circle plated holes along a PCB edge that let you solder pin headers or mount the board flat onto another PCB.",
        "rule_of_thumb": "Solder straight male pin headers onto castellated boards (like Pico 2) to plug them into a breadboard.",
        "keywords": "castellated,pico 2,pin header",
    },
    {
        "id": "shift-register",
        "term": "Shift Register",
        "category": "Components & Parts",
        "summary": "An IC (like 74HC595N) that expands 3 microcontroller pins into 8 extra digital outputs by shifting bits in serially.",
        "rule_of_thumb": "Use a shift register to drive 7-segment displays or LED rows when you run low on GPIO pins.",
        "keywords": "shift register,74hc595",
    },
    {
        "id": "active-vs-passive-buzzer",
        "term": "Active vs Passive Buzzer",
        "category": "Components & Parts",
        "summary": "An active buzzer plays one fixed tone on steady DC power. A passive buzzer needs a PWM square wave to play notes.",
        "rule_of_thumb": "Check the bottom: a sealed black base is usually active; an exposed green PCB underneath is usually passive.",
        "keywords": "buzzer,active buzzer,passive buzzer,piezo",
    },
    {
        "id": "servo-vs-stepper",
        "term": "Servo vs Stepper Motor",
        "category": "Components & Parts",
        "summary": "A hobby servo moves to a set angle (about 0 to 180 degrees on many models) and holds it. A stepper motor turns in small, countable steps and can keep turning.",
        "rule_of_thumb": "Never drive a motor directly from GPIO pins. Use the driver type that the motor's datasheet names: for example a ULN2003 board for the unipolar 28BYJ-48 motor. Bipolar stepper motors need a different driver.",
        "keywords": "servo,stepper,sg-90,28byj-48,uln2003",
    },
    {
        "id": "relay",
        "term": "Relay",
        "category": "Components & Parts",
        "summary": "An electrically controlled mechanical switch that lets a low-power 5V signal switch a higher-power circuit on or off.",
        "rule_of_thumb": "Stick to low-voltage DC loads (5V–12V) until you are trained in mains AC isolation.",
        "keywords": "relay,hw-482,no,com,nc",
    },
    {
        "id": "ultrasonic",
        "term": "Ultrasonic Sensor",
        "category": "Components & Parts",
        "summary": "A distance sensor that sends a high-frequency sound pulse (Trig) and times the returning echo (Echo) to calculate range.",
        "rule_of_thumb": "The classic HC-SR04 needs 5 V and sends a 5 V Echo signal: use a voltage divider on Echo before you connect it to a 3.3 V board. Some newer versions run at 3.3 V; check your module's page.",
        "keywords": "ultrasonic,hc-sr04,sonar,echo,trig",
    },
    {
        "id": "rfid-nfc",
        "term": "RFID / NFC (13.56MHz)",
        "category": "Components & Parts",
        "summary": "Short-range wireless technology that reads and writes data on passive cards or keyfobs using a coil antenna.",
        "rule_of_thumb": "Power an RC522 module from 3.3 V. Its chip works from 2.5 V to 3.6 V, so 5 V on VCC is above its range and can damage it.",
        "keywords": "rfid,nfc,rc522,13.56mhz,keyfob",
    },
    {
        "id": "rtc",
        "term": "Real-Time Clock (RTC)",
        "category": "Components & Parts",
        "summary": "A timekeeping module with a coin-cell backup battery that tracks date and time while the main board is powered off.",
        "rule_of_thumb": "Check if your RTC board has a charging circuit before you insert a non-rechargeable CR2032 battery.",
        "keywords": "rtc,real-time clock,cr2032,ds3231,coin-cell",
    },
    {
        "id": "oled-vs-lcd",
        "term": "OLED vs Character LCD",
        "category": "Components & Parts",
        "summary": "OLED pixels emit their own light for crisp graphics and high contrast. Character LCDs use a backlight and fixed text cells.",
        "rule_of_thumb": "If a 16x2 LCD lights up blank, slowly turn the blue contrast screw on the back I2C backpack.",
        "keywords": "oled,lcd,ssd1306,1602,16x2,contrast",
    },
    # --- Signals & Protocols ---
    {
        "id": "i2c",
        "term": "I2C",
        "category": "Signals & Protocols",
        "summary": "A two-wire bus (SDA for data, SCL for clock) that connects multiple sensors or displays to one microcontroller.",
        "rule_of_thumb": "Connect SDA to SDA and SCL to SCL. Run an I2C scanner sketch to confirm the hex address (such as 0x3C or 0x27).",
        "keywords": "i2c,sda,scl,0x3c,0x27,0x3f,ssd1306,1602",
    },
    {
        "id": "spi",
        "term": "SPI",
        "category": "Signals & Protocols",
        "summary": "A fast four-wire bus (MOSI, MISO, SCK, CS) for displays, SD cards, and RFID readers.",
        "rule_of_thumb": "Give each SPI device its own CS (Chip Select) pin. Share MOSI, MISO, and SCK across devices.",
        "keywords": "spi,mosi,miso,sck,rc522,rfid",
    },
    {
        "id": "pwm",
        "term": "PWM",
        "category": "Signals & Protocols",
        "summary": "Pulse Width Modulation switches a digital pin on and off rapidly to control LED brightness, servo angles, or tones.",
        "rule_of_thumb": "Connect servos, RGB LEDs, and passive buzzers to PWM-capable pins.",
        "keywords": "pwm,servo,sg-90,rgb,tone()",
    },
    {
        "id": "gpio",
        "term": "GPIO",
        "category": "Signals & Protocols",
        "summary": "General-Purpose Input/Output pins on a microcontroller that read digital signals or send control voltages.",
        "rule_of_thumb": "Check the board logic voltage (3.3V or 5V) before you connect external signals to a GPIO pin.",
        "keywords": "gpio,microcontroller,esp32,pico,arduino",
    },
    {
        "id": "uart",
        "term": "UART / Serial",
        "category": "Signals & Protocols",
        "summary": "A two-wire serial link (TX to transmit, RX to receive) used for USB programming, debug output, and wireless modules.",
        "rule_of_thumb": "Connect the sending pin (TX) of one board to the receiving pin (RX) of the other, and match the baud rate on both sides. Some modules print their labels from the other board's side: check each module's page.",
        "keywords": "uart,serial,ch340,tx,rx,baud,usb",
    },
    {
        "id": "logic-level",
        "term": "Logic Level (3.3V vs 5V)",
        "category": "Signals & Protocols",
        "summary": "The voltage that represents a digital HIGH signal. Arduino Uno uses 5V; ESP32 and Raspberry Pi Pico 2 use 3.3V.",
        "rule_of_thumb": "Do not connect a 5V output pin directly to a 3.3V input pin. Use a voltage divider or level shifter.",
        "keywords": "3.3v,5v logic,level shifter,esp32,pico,rc522",
    },
    {
        "id": "infrared-38khz",
        "term": "Infrared (38kHz IR)",
        "category": "Signals & Protocols",
        "summary": "Invisible light pulsed at 38,000 times per second so TV and mini remotes work reliably under indoor room lighting.",
        "rule_of_thumb": "Point the remote at the black dome of the VS1838B receiver and remove any plastic battery-saver tab.",
        "keywords": "infrared,38khz,vs1838b,ir remote",
    },
    # --- Soldering & Bench ---
    {
        "id": "tinning",
        "term": "Tip Tinning",
        "category": "Soldering & Bench",
        "summary": "Melting a thin coat of fresh solder onto a hot soldering iron tip to improve heat transfer and stop oxidation.",
        "rule_of_thumb": "Coat the tip with fresh solder before you turn off your soldering iron.",
        "keywords": "tinning,soldering,fnirsi,hs-02a,hs02a-ku,brass",
    },
    {
        "id": "flux",
        "term": "Soldering Flux",
        "category": "Soldering & Bench",
        "summary": "A chemical paste or rosin core that removes metal oxide layers so molten solder flows smoothly onto copper pads.",
        "rule_of_thumb": "Use paste flux sparingly on PCBs and wipe off leftover residue with isopropyl alcohol.",
        "keywords": "flux,lötfett,rosin,solder wire,kurtel",
    },
    {
        "id": "desoldering-wick",
        "term": "Desoldering Wick (Braid)",
        "category": "Soldering & Bench",
        "summary": "Fine braided copper ribbon that pulls molten solder off a joint through capillary action.",
        "rule_of_thumb": "Hold the plastic reel, not the bare copper braid. Copper heats up fast and burns fingers.",
        "keywords": "wick,desolder,zd-180,solder sucker,xytronic",
    },
    {
        "id": "cold-solder-joint",
        "term": "Cold Solder Joint",
        "category": "Soldering & Bench",
        "summary": "A dull, cracked, or blobby joint caused by low heat or moving the wire while the solder cools.",
        "rule_of_thumb": "Heat both the pad and the leg together, then feed solder until the joint looks shiny and cone-shaped.",
        "keywords": "solder,perfboard,60/40,soldering iron",
    },
    {
        "id": "leaded-solder",
        "term": "60/40 Leaded Solder",
        "category": "Soldering & Bench",
        "summary": "An alloy of 60% tin and 40% lead that melts cleanly around 183–190°C and makes shiny joints easy for beginners.",
        "rule_of_thumb": "Use the iron temperature on your solder's label; many people start around 320–350 °C for leaded solder. Work in a ventilated area, do not eat while you solder, and wash your hands after soldering.",
        "keywords": "60/40,sn60pb40,kurtel,lead,solder wire",
    },
    {
        "id": "multimeter-safety",
        "term": "Multimeter Probe Jacks",
        "category": "Soldering & Bench",
        "summary": "The black probe goes into COM. The red probe goes into the jack for what you measure: the jack marked V (and Ω) for voltage and resistance, or the jack marked mA or A for current. Read the labels on your meter.",
        "rule_of_thumb": "Move the red probe back to the V jack as soon as you finish measuring current. If you measure voltage with the red probe in a current jack, the meter makes a short circuit. This can blow the fuse, damage the meter or the circuit, and on some meters the high-current jack has no fuse.",
        "keywords": "multimeter,ut33d,10a,probe,continuity",
    },
    {
        "id": "kapton-tape",
        "term": "Kapton (Polyimide) Tape",
        "category": "Soldering & Bench",
        "summary": "Translucent amber heat-resistant tape that holds parts in place during soldering and insulates bare contacts.",
        "rule_of_thumb": "Use Kapton tape to mask nearby components or secure wires before soldering.",
        "keywords": "kapton,polyimide,tape",
    },
]

# Optional diagram, Bench tool, and related-term links for starter glossary terms.
# Terms that Pinbin's own warnings and checks use (added so every warning can link to a plain explanation).
GLOSSARY_SEED += [
    {
        "id": "lipo-battery",
        "term": "Lithium Polymer Battery (Li-Po)",
        "category": "Electricity & Power",
        "summary": "A rechargeable battery in a soft pouch. One cell is about 3.7 V nominal: about 4.2 V when full and about 3.0 V when empty.",
        "rule_of_thumb": "Charge it only with a Li-Po charger, at a current that its datasheet allows. Never puncture, bend or short-circuit it. If it swells, gets hot or smells, stop using it.",
        "keywords": "li-po,lipo,lithium,battery,pouch,3.7v",
    },
    {
        "id": "battery-protection",
        "term": "Battery Protection Circuit (PCM)",
        "category": "Electricity & Power",
        "summary": "A small circuit on or next to a Li-Po cell. It disconnects the cell if it is over-charged, discharged too far, or short-circuited.",
        "rule_of_thumb": "Check the product page: a 'protected' cell has one. An unprotected cell needs a charger or board that gives this protection.",
        "keywords": "pcm,bms,protection,protected,li-po",
    },
    {
        "id": "charge-rate",
        "term": "Charge Rate (C-rate)",
        "category": "Electricity & Power",
        "summary": "The charge current compared with the battery capacity. For a 500 mAh battery, 1C is 500 mA and 0.5C is 250 mA.",
        "rule_of_thumb": "Use the maximum charge current from the battery's datasheet. Many small cells allow 1C or less. Do not guess.",
        "keywords": "c-rate,1c,charge current,charging",
    },
    {
        "id": "battery-capacity",
        "term": "Battery Capacity (mAh)",
        "category": "Electricity & Power",
        "summary": "How much charge a battery holds, in milliamp-hours. In theory, 500 mAh can supply 50 mA for 10 hours.",
        "rule_of_thumb": "The real running time is shorter: battery age, cold, and the voltage at which your board stops all reduce it.",
        "keywords": "mah,capacity,battery life,runtime",
    },
    {
        "id": "power-path",
        "term": "Power Path (USB / Battery Switching)",
        "category": "Electricity & Power",
        "summary": "A circuit that chooses between USB power and battery power, so a board can run and charge its battery at the same time.",
        "rule_of_thumb": "Check the board's datasheet. If the board has no power path, do not connect USB and the battery at the same time unless its official page says that this is safe.",
        "keywords": "power path,usb,battery,switching,charging",
    },
    {
        "id": "strapping-pin",
        "term": "Strapping Pin",
        "category": "Signals & Protocols",
        "summary": "A pin that the chip reads at power-on to choose how to start, for example normal running or code-upload mode.",
        "rule_of_thumb": "If you can, do not use strapping pins for buttons or sensors. If you use one, make sure the connected part does not hold it at the wrong level at power-on. The board pinout marks these pins.",
        "keywords": "strapping,boot,gpio0,gpio2,gpio8,gpio9,power-on",
    },
    {
        "id": "deep-sleep",
        "term": "Deep Sleep",
        "category": "Circuit Basics",
        "summary": "A low-power mode in which most of the chip turns off to save battery. Only some pins can wake the chip.",
        "rule_of_thumb": "Find the wake pins in the board pinout, and measure the real sleep current with a multimeter.",
        "keywords": "deep sleep,wake,low power,sleep current",
    },
    {
        "id": "i2c-address",
        "term": "I2C Address",
        "category": "Signals & Protocols",
        "summary": "A number, such as 0x3C, that identifies each device on an I2C bus. Two devices on the same bus must not use the same address.",
        "rule_of_thumb": "Find the address in the module's datasheet, or run an I2C scanner sketch. Some modules can change the address with a jumper or an address pin.",
        "keywords": "i2c address,0x3c,0x68,0x27,scanner",
    },
    {
        "id": "breadboard",
        "term": "Breadboard",
        "category": "Soldering & Bench",
        "summary": "A board with holes for building circuits without solder. Inside, metal strips join each group of 5 holes in a column; the middle gap separates the two halves.",
        "rule_of_thumb": "Put a chip across the middle gap so that its two rows of pins are not joined. Use the Breadboard guide on the Bench to see which holes connect.",
        "keywords": "breadboard,solderless,holes,strips,rail",
    },
    {
        "id": "jumper-wire",
        "term": "Jumper Wire",
        "category": "Soldering & Bench",
        "summary": "A wire with a pin (male) or a socket (female) at each end, for connecting breadboard holes and module pins.",
        "rule_of_thumb": "Check both ends before you plug it in. A loose jumper wire is a common cause of a circuit that does not work.",
        "keywords": "jumper,dupont,wire,male,female",
    },
    {
        "id": "multimeter",
        "term": "Multimeter",
        "category": "Soldering & Bench",
        "summary": "A meter that measures voltage, current and resistance. Many also beep for a connection (continuity) and test diodes.",
        "rule_of_thumb": "Before each measurement, check the dial position and the socket of the red lead. Use the Multimeter dial guide on the Bench.",
        "keywords": "multimeter,meter,dmm,voltage,current,resistance",
    },
    {
        "id": "soldering-iron",
        "term": "Soldering Iron",
        "category": "Soldering & Bench",
        "summary": "A tool with a hot metal tip that melts solder to join wires and pins.",
        "rule_of_thumb": "The tip is hot enough to burn skin and start a fire. Always put the iron in its stand, wear eye protection, work in a ventilated place, and unplug the iron when you finish.",
        "keywords": "soldering iron,solder,tip,burn,safety",
    },
    {
        "id": "silkscreen",
        "term": "Silkscreen",
        "category": "Circuit Basics",
        "summary": "The printed labels on a circuit board, such as pin names and part outlines.",
        "rule_of_thumb": "Trust the labels printed on your own board more than a picture from the internet: versions of a module can differ.",
        "keywords": "silkscreen,labels,pin names,printed",
    },
    {
        "id": "ufl-connector",
        "term": "U.FL Antenna Connector",
        "category": "Components & Parts",
        "summary": "A very small snap-on connector for an external Wi-Fi or Bluetooth antenna.",
        "rule_of_thumb": "Press it straight down to connect it, and lift it straight up to remove it. It is made for only a small number of connections and breaks easily.",
        "keywords": "u.fl,ufl,ipex,antenna,wifi,bluetooth",
    },
    # --- Terms that explain Pinbin's part types, hazards and pin types (see app/glossary_concepts.py) ---
    {
        "id": "addressable-led",
        "term": "Addressable LED",
        "category": "Components & Parts",
        "summary": "An LED with a small control chip inside it. One data wire sets the colour and brightness of each LED in a chain.",
        "rule_of_thumb": "Connect GND first. Read the datasheet for the supply voltage and the data signal level. A long strip can draw high current, so check the maximum current before you choose a power supply.",
        "keywords": "addressable,ws2812,ws2812b,sk6812,neopixel,led strip",
    },
    {
        "id": "switch",
        "term": "Switch",
        "category": "Components & Parts",
        "summary": "A part that opens or closes a circuit when you move it. A switch stays in its new position. A push button goes back when you release it.",
        "rule_of_thumb": "Check the current rating of a switch before you put it in a power wire. Use the continuity mode of a multimeter to find which legs connect in each position.",
        "keywords": "switch,slide switch,toggle,spdt,spst,on/off",
    },
    {
        "id": "motor-driver",
        "term": "Motor Driver",
        "category": "Components & Parts",
        "summary": "A circuit that lets a small signal from a microcontroller control a motor. The motor gets its current from its own supply, through the driver.",
        "rule_of_thumb": "Never connect a motor directly to a microcontroller pin. The pin cannot supply the current that a motor needs. Connect the GND of the motor supply to the GND of the microcontroller.",
        "keywords": "motor driver,h-bridge,l298n,drv8833,tb6612,uln2003",
    },
    {
        "id": "flyback-diode",
        "term": "Flyback Diode",
        "category": "Components & Parts",
        "summary": "A diode across a coil, for example in a motor or a relay. When the current stops, the coil makes a high voltage spike. The diode gives the spike a safe path.",
        "rule_of_thumb": "Connect the diode the reverse way: the stripe (cathode) goes to the + side of the coil. Many relay modules and motor drivers already have this diode. Read the module datasheet to make sure.",
        "keywords": "flyback,snubber,freewheel,coil,relay,motor,inductive",
    },
    {
        "id": "coin-cell",
        "term": "Coin Cell",
        "category": "Electricity & Power",
        "summary": "A small, flat battery, for example a CR2032. Most coin cells are not rechargeable.",
        "rule_of_thumb": "Never charge a coin cell that is not rechargeable: it can leak, get hot or burst. Some clock (RTC) modules have a circuit that charges the coin cell, so check the module before you put a cell in it. Keep coin cells away from children: a swallowed cell causes serious injury.",
        "keywords": "coin cell,button cell,cr2032,cr1220,lir2032,backup battery",
    },
    {
        "id": "burn-hazard",
        "term": "Hot Parts",
        "category": "Soldering & Bench",
        "summary": "Some parts get hot when they work, for example regulators, motor drivers, resistors that carry high current, and soldering irons.",
        "rule_of_thumb": "Do not touch a part that can get hot until it is cool. If a part gets too hot to touch during normal use, disconnect power and check the wiring and the current. Keep hot parts away from wires and plastic.",
        "keywords": "heat,hot,burn,temperature,heatsink",
    },
    {
        "id": "enable-pin",
        "term": "Enable and Reset Pins",
        "category": "Signals & Protocols",
        "summary": "Control pins that turn a chip or a board on or off, or start it again. Common labels are EN, RST and CE.",
        "rule_of_thumb": "Read the datasheet: it tells you if the part turns on when the pin is HIGH or when it is LOW. Do not leave the pin unconnected unless the board has its own pull-up resistor.",
        "keywords": "enable,en,reset,rst,ce,chip enable",
    },
]


GLOSSARY_META: dict[str, dict[str, object]] = {
    "voltage": {"related_ids": ["current", "resistance", "logic-level"], "bench_tool": "ohm", "figure_key": "ohm"},
    "current": {"related_ids": ["voltage", "resistance", "power-watts"], "bench_tool": "ohm", "figure_key": "ohm"},
    "resistance": {"related_ids": ["voltage", "current", "resistor"], "bench_tool": "ohm", "figure_key": "ohm"},
    "ohms-law": {"related_ids": ["voltage", "current", "resistance"], "bench_tool": "ohm", "figure_key": "ohm"},
    "ground": {"related_ids": ["voltage", "short-circuit"], "bench_tool": "", "figure_key": ""},
    "voltage-regulator": {"related_ids": ["voltage", "power-watts"], "bench_tool": "", "figure_key": ""},
    "voltage-divider": {"related_ids": ["resistor", "logic-level", "ultrasonic"], "bench_tool": "div", "figure_key": "divider"},
    "pull-up-resistor": {"related_ids": ["gpio", "floating-pin", "resistor"], "bench_tool": "", "figure_key": "pullup"},
    "floating-pin": {"related_ids": ["pull-up-resistor", "gpio"], "bench_tool": "", "figure_key": "pullup"},
    "short-circuit": {"related_ids": ["current", "ground"], "bench_tool": "dmm", "figure_key": ""},
    "polarity": {"related_ids": ["diode", "anode-vs-cathode", "forward-voltage"], "bench_tool": "", "figure_key": "diode"},
    "resistor": {"related_ids": ["resistance", "voltage-divider", "current-limiting-resistor"], "bench_tool": "res", "figure_key": ""},
    "current-limiting-resistor": {"related_ids": ["resistor", "forward-voltage", "anode-vs-cathode"], "bench_tool": "led", "figure_key": "led"},
    "diode": {"related_ids": ["polarity", "anode-vs-cathode"], "bench_tool": "", "figure_key": "diode"},
    "anode-vs-cathode": {"related_ids": ["diode", "polarity", "forward-voltage"], "bench_tool": "led", "figure_key": "led"},
    "forward-voltage": {"related_ids": ["current-limiting-resistor", "anode-vs-cathode"], "bench_tool": "led", "figure_key": "led"},
    "breadboard-rail": {"related_ids": ["ground", "short-circuit"], "bench_tool": "bb", "figure_key": ""},
    "continuity": {"related_ids": ["multimeter-safety", "short-circuit"], "bench_tool": "dmm", "figure_key": ""},
    "multimeter-safety": {"related_ids": ["continuity", "current", "voltage"], "bench_tool": "dmm", "figure_key": ""},
    "gpio": {"related_ids": ["logic-level", "pull-up-resistor", "pwm"], "bench_tool": "esp32", "figure_key": ""},
    "logic-level": {"related_ids": ["voltage-divider", "gpio", "microcontroller"], "bench_tool": "div", "figure_key": "divider"},
    "i2c": {"related_ids": ["spi", "oled-vs-lcd", "rtc"], "bench_tool": "", "figure_key": "i2c"},
    "spi": {"related_ids": ["i2c", "rfid-nfc"], "bench_tool": "", "figure_key": ""},
    "pwm": {"related_ids": ["gpio", "servo-vs-stepper", "active-vs-passive-buzzer"], "bench_tool": "", "figure_key": ""},
}


GLOSSARY_META.update(
    {
        "lipo-battery": {"related_ids": ["battery-protection", "charge-rate", "battery-capacity"], "bench_tool": "batt", "figure_key": ""},
        "battery-protection": {"related_ids": ["lipo-battery", "short-circuit"], "bench_tool": "", "figure_key": ""},
        "charge-rate": {"related_ids": ["lipo-battery", "battery-capacity"], "bench_tool": "", "figure_key": ""},
        "battery-capacity": {"related_ids": ["lipo-battery", "charge-rate"], "bench_tool": "batt", "figure_key": ""},
        "power-path": {"related_ids": ["lipo-battery", "usb-c-pd"], "bench_tool": "", "figure_key": ""},
        "strapping-pin": {"related_ids": ["gpio", "pull-up-resistor"], "bench_tool": "", "figure_key": ""},
        "deep-sleep": {"related_ids": ["gpio", "battery-capacity"], "bench_tool": "dmm", "figure_key": ""},
        "i2c-address": {"related_ids": ["i2c"], "bench_tool": "", "figure_key": ""},
        "breadboard": {"related_ids": ["breadboard-rail", "jumper-wire"], "bench_tool": "bb", "figure_key": ""},
        "jumper-wire": {"related_ids": ["breadboard"], "bench_tool": "bb", "figure_key": ""},
        "multimeter": {"related_ids": ["multimeter-safety", "continuity"], "bench_tool": "dmm", "figure_key": ""},
        "soldering-iron": {"related_ids": ["tinning", "leaded-solder", "flux"], "bench_tool": "", "figure_key": ""},
        "silkscreen": {"related_ids": ["gpio"], "bench_tool": "", "figure_key": ""},
        "ufl-connector": {"related_ids": [], "bench_tool": "", "figure_key": ""},
        "addressable-led": {"related_ids": ["logic-level", "current"], "bench_tool": "", "figure_key": ""},
        "switch": {"related_ids": ["continuity", "current"], "bench_tool": "", "figure_key": ""},
        "motor-driver": {"related_ids": ["flyback-diode", "servo-vs-stepper", "ground"], "bench_tool": "", "figure_key": ""},
        "flyback-diode": {"related_ids": ["diode", "relay", "motor-driver"], "bench_tool": "", "figure_key": "diode"},
        "coin-cell": {"related_ids": ["rtc", "battery-capacity"], "bench_tool": "", "figure_key": ""},
        "burn-hazard": {"related_ids": ["soldering-iron", "voltage-regulator", "power-watts"], "bench_tool": "", "figure_key": ""},
        "enable-pin": {"related_ids": ["pull-up-resistor", "floating-pin", "gpio"], "bench_tool": "", "figure_key": ""},
    }
)

# Corrections to starter text shipped by older versions. At start-up, a stored term field is replaced
# ONLY when it still equals the old shipped text, so edits by the user or the assistant are never overwritten.
GLOSSARY_CORRECTIONS: dict[str, dict[str, list[str]]] = {
    "capacitor": {
        "rule_of_thumb": [
            "Check the stripe on cylindrical electrolytic capacitors — the striped side is negative (−).",
            "Check the marking before you connect a capacitor that has polarity. On an aluminium electrolytic capacitor (a can), the stripe marks the negative (−) leg. On a tantalum capacitor, the band marks the POSITIVE (+) leg. A capacitor connected the wrong way round can burst or burn."
        ]
    },
    "voltage-regulator": {
        "rule_of_thumb": [
            "Feed 7V–12V into a board VIN pin or barrel jack so its onboard regulator supplies clean 5V.",
            "Each board allows a different input voltage on its VIN, VSYS or 5V pin. Find the range in your board's datasheet before you connect a supply. Too much voltage destroys the regulator or the board."
        ]
    },
    "current-limiting-resistor": {
        "rule_of_thumb": [
            "Always put a 220Ω to 1kΩ resistor in series with every bare LED.",
            "Always put a resistor in series with a bare LED. The value depends on the supply voltage and the LED: work it out with the LED resistor calculator on the Bench."
        ]
    },
    "multimeter-safety": {
        "summary": [
            "Black probe plugs into COM. Red probe plugs into VΩmA for voltage and resistance, or 10A only for high-current tests.",
            "The black probe goes into COM. The red probe goes into the jack for what you measure: the jack marked V (and Ω) for voltage and resistance, or the jack marked mA or A for current. Read the labels on your meter."
        ],
        "rule_of_thumb": [
            "Move the red probe back out of the 10A jack immediately after measuring current to avoid blowing the fuse.",
            "Move the red probe back to the V jack as soon as you finish measuring current. If you measure voltage with the red probe in a current jack, the meter makes a short circuit. This can blow the fuse, damage the meter or the circuit, and on some meters the high-current jack has no fuse."
        ]
    },
    "servo-vs-stepper": {
        "rule_of_thumb": [
            "Never drive a stepper motor directly from GPIO pins. Always connect it through a driver board like ULN2003.",
            "Never drive a motor directly from GPIO pins. Use the driver type that the motor's datasheet names: for example a ULN2003 board for the unipolar 28BYJ-48 motor. Bipolar stepper motors need a different driver."
        ],
        "summary": [
            "A micro servo moves to a set angle (0 to 180 degrees) and holds position. A stepper rotates continuously in countable steps.",
            "A hobby servo moves to a set angle (about 0 to 180 degrees on many models) and holds it. A stepper motor turns in small, countable steps and can keep turning."
        ]
    },
    "usb-c-pd": {
        "rule_of_thumb": [
            "Use a PD-capable charger and E-marked USB-C cable to reach full heating power on a PD soldering iron.",
            "Use a PD charger that supplies the voltage and power your device needs. Above 3 A (more than 60 W), the USB-C cable must be E-marked; check the device's page for its exact needs."
        ],
        "summary": [
            "A smart USB charging standard that negotiates higher voltages (9V, 12V, 20V) for high-power tools like smart soldering irons.",
            "A USB-C charging standard in which the charger and the device agree on a higher voltage (the standard steps are 9 V, 15 V and 20 V) for high-power devices such as smart soldering irons."
        ]
    },
    "forward-voltage": {
        "summary": [
            "The minimum voltage an LED needs to light up. Red and yellow LEDs need ~2.0V; blue and white LEDs need ~3.0V–3.2V.",
            "The voltage across an LED when it is on. Typical values: red, yellow and green about 1.6–2.4 V; blue and white about 2.8–4.0 V. Your LED's datasheet gives the exact value."
        ]
    },
    "uart": {
        "rule_of_thumb": [
            "Cross the wires: connect TX on one board to RX on the other. Match the baud rate on both sides.",
            "Connect the sending pin (TX) of one board to the receiving pin (RX) of the other, and match the baud rate on both sides. Some modules print their labels from the other board's side: check each module's page."
        ]
    },
    "leaded-solder": {
        "rule_of_thumb": [
            "Set your iron to 320–350°C, work in a ventilated area, and wash your hands after soldering.",
            "Use the iron temperature on your solder's label; many people start around 320–350 °C for leaded solder. Work in a ventilated area, do not eat while you solder, and wash your hands after soldering."
        ]
    },
    "ohms-law": {
        "rule_of_thumb": [
            "To pick an LED resistor, divide the extra voltage by the target current (around 0.015A).",
            "To pick an LED resistor, divide the extra voltage (supply minus LED voltage) by the LED current from its datasheet. The LED resistor calculator on the Bench does this for you."
        ]
    },
    "polarity": {
        "rule_of_thumb": [
            "Check VCC (+) and GND (−) pins twice before you apply power. Reverse polarity heats up and destroys sensors like LM35.",
            "Check VCC (+) and GND (−) twice before you apply power. Reversed power can destroy many parts, for example sensors such as the LM35."
        ]
    },
    "power-watts": {
        "rule_of_thumb": [
            "Standard 1/4W resistors handle small signal and LED circuits. Use higher-wattage parts for heaters or heavy loads.",
            "Power in a resistor = voltage across it × current through it. Use a resistor rated for at least twice that power. Standard 1/4 W resistors suit most small signal and LED circuits."
        ]
    },
    "pull-up-resistor": {
        "rule_of_thumb": [
            "Use INPUT_PULLUP in code for push buttons and tilt switches to prevent random floating readings.",
            "For push buttons, turn on the pin's internal pull-up in code (INPUT_PULLUP in Arduino, Pin.PULL_UP in MicroPython). Some pins have no internal pull-up: check the board pinout, and add a 10 kΩ resistor if needed."
        ]
    },
    "rfid-nfc": {
        "rule_of_thumb": [
            "Power RC522 modules with 3.3V only. Connecting 5V to VCC damages the chip permanently.",
            "Power an RC522 module from 3.3 V. Its chip works from 2.5 V to 3.6 V, so 5 V on VCC is above its range and can damage it."
        ]
    },
    "ultrasonic": {
        "rule_of_thumb": [
            "Use a voltage divider on the 5V Echo pin before you connect HC-SR04 to a 3.3V board.",
            "The classic HC-SR04 needs 5 V and sends a 5 V Echo signal: use a voltage divider on Echo before you connect it to a 3.3 V board. Some newer versions run at 3.3 V; check your module's page."
        ]
    },
    "debouncing": {
        "rule_of_thumb": [
            "Wait 20 to 50 milliseconds after a button state change before you read the next press.",
            "Most buttons bounce for a few milliseconds, but some bounce much longer. Ignore changes for about 20 ms after a press; if one press still counts twice, make the wait longer."
        ]
    },
    "multiplexing": {
        "rule_of_thumb": [
            "Refresh multiplexed displays fast (above 60 Hz) so the human eye sees a steady image with no flicker.",
            "Refresh the whole display at least 60 times per second. 100 times per second or more looks steadier, also when you move your eyes."
        ]
    }
}
