// Where the facts in the checks and the steps come from: a name, an address, and what it is. Part records of the real Pinbin bring their own.
export const SRC = {
  uno: ['Arduino Uno pins', 'https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf', 'Arduino’s own document. Your board is a copy of this one'],
  chip: ['ATmega328PB sheet, page 387', 'https://ww1.microchip.com/downloads/en/DeviceDoc/40001906C.pdf', 'The chip maker’s document'],
  pcf: ['PCF8574 sheet', 'https://www.ti.com/lit/ds/symlink/pcf8574.pdf', 'One maker’s document for the chip on the back'],
  lcd: ['16×2 screen sheet', 'https://www.sparkfun.com/datasheets/LCD/GDM1602K.pdf', 'Another maker’s screen of the same size'],
  p2n: ['P2N2222A sheet', 'https://www.onsemi.com/pdf/datasheet/p2n2222a-d.pdf', 'One maker’s document. Yours can differ'],
  ksp: ['KSP2222A sheet', 'https://www.onsemi.com/download/data-sheet/pdf/ksp2222a-d.pdf', 'The same kind of part with its legs the other way around'],
  buz: ['Page for a similar buzzer', 'https://www.lcsc.com/product-detail/C781860.html', 'A shop page, not a sheet for yours'],
  led: ['5 mm LED sheet from Artekit', 'https://www.artekit.eu/resources/led_5mm/doc/5mm%20leds%20all%20color+UV%20LEDs.pdf', 'One maker’s document. Your LED can differ'],
  ldr: ['GL5528 sheet', 'https://cdn.sparkfun.com/datasheets/Sensors/LightImaging/SEN-09088.pdf', 'A maker’s sheet for a sensor of the same size. Yours can differ'],
  cap: ['Vishay K series sheet', 'https://www.vishay.com/docs/45171/kseries.pdf', 'Maker’s document'],
  ec11: ['Drawing of this kind of knob', 'https://atta.szlcsc.com/upload/public/pdf/source/20180509/C219777_FD38F9C1C2348B22D67080DC6771B024.pdf', 'It is from the maker Alps. Your knob has the same shape, but it can differ a little'],
  knob: ['Shop page of your blue knobs', 'https://www.direnc.net/rotary-encoder-switchli', 'Its picture shows the same five legs'],
  test: ['Your meter test of 13 December 2026', '', 'It counts for the button that you tested'],
  desk: ['Your test of 22 December 2026', '', 'You pressed the black knob on the breadboard'],
  photo: ['Your photos of 22 December 2026', '', 'They show your own copy'],
  kad: ['Your Kadran V2 guide', '', 'Pinbin has not checked this again with the makers'],
  xiao: ['XIAO ESP32-S3 page', 'https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/', 'The maker’s page'],
  gc: ['Screen program parts by Adafruit', 'https://github.com/adafruit/Adafruit_GC9A01A', 'The makers of the program part that talks to the screen'],
};
// The sources of a part, as keys of SRC. The demos write the keys in the part. A record of the real Pinbin holds the sources themselves.
export const srcKeys = o => (o.p.src || []).map((s, i) => typeof s == 'string' ? s : (SRC[`${o.part}/${i}`] = [s.name, s.url || '', s.say || ''], s.url ? `${o.part}/${i}` : 'photo')).filter(k => k != 'photo');
