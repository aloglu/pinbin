// Night light. The light comes on by itself when the room gets dark.
// Press the button when the room is as dark as you want. From then on, the light comes on at that moment.
// Board: Arduino Uno. It needs no extra library.
#include <EEPROM.h>

const byte SENSOR = A0;  // between the light sensor and the 10 k resistor
const byte BUTTON = 4;   // to ground while you press the button
const byte LIGHT  = 9;   // to the LED, through the 220 ohm resistor. It needs a pin with ~

const int GAP = 60;                    // it must get this much brighter before the light goes off again
const unsigned long WAIT = 1500;       // a short shadow or a flash changes nothing
const unsigned long FADE = 6;          // milliseconds for each small change of the light

int limit = 300;                       // the light comes on below this number. 0 is dark, 1023 is bright
bool on = false;                       // what the light has to do
int glow = 0;                          // how bright the light is now, 0 to 255
unsigned long since = 0, faded = 0, pressed = 0;
bool was = false, done = false;

int brightness() {                     // the middle of 16 quick looks, so a lamp that flickers does not matter
  long sum = 0;
  for (byte i = 0; i < 16; i++) { sum += analogRead(SENSOR); delay(1); }
  return sum / 16;
}

void blink() {                         // two short blinks say: saved
  for (byte i = 0; i < 2; i++) { analogWrite(LIGHT, 255); delay(150); analogWrite(LIGHT, 0); delay(150); }
  glow = 0; on = false;
}

void save() {
  analogWrite(LIGHT, 0); delay(400);   // measure the room without our own light
  limit = constrain(brightness() + 15, 20, 1023 - GAP - 20);
  EEPROM.put(1, limit); EEPROM.update(0, 77);  // 77 says that a number is saved
  blink();
  since = millis();
}

void setup() {
  pinMode(LIGHT, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  if (EEPROM.read(0) == 77) { int v; EEPROM.get(1, v); if (v >= 20 && v <= 1023 - GAP - 20) limit = v; }
  since = millis();
}

void loop() {
  unsigned long now = millis();

  bool down = digitalRead(BUTTON) == LOW;       // the button must stay down for a moment, so one press counts once
  if (down != was) { was = down; pressed = now; done = false; }
  if (down && !done && now - pressed > 30) { done = true; save(); return; }

  int b = brightness();
  bool other = on ? b > limit + GAP : b < limit;  // is it time to change?
  if (!other) since = now;
  else if (now - since > WAIT) { on = !on; since = now; }

  if (now - faded >= FADE) {                    // go up or down slowly
    faded = now;
    if (on && glow < 255) glow = min(255, glow + 5);
    if (!on && glow > 0) glow = max(0, glow - 5);
    analogWrite(LIGHT, glow);
  }
}
