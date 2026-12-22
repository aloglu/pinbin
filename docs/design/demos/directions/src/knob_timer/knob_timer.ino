// Knob timer. Turn the knob to choose 1 to 60 minutes. Press the button to start.
// Board: Arduino Uno. It needs no extra library.
#include <Wire.h>

const byte BUTTON = 2;   // to ground while you press it
const byte BUZZER = 8;   // to the transistor, through the 1 k resistor
const byte LIGHT  = 9;   // to the red LED, through the 220 ohm resistor
const byte KNOB   = A0;  // the middle leg of the knob

const unsigned long BEEP_FOR = 60000;  // the sound stops by itself after one minute
const unsigned long HOLD_FOR = 1000;   // hold the button this long to cancel

enum State { SETTING, RUNNING, PAUSED, FINISHED } state = SETTING;
int minutes = 0;                  // what the knob says
long left = 0;                    // milliseconds that are left
unsigned long last = 0;           // the time of the last count
unsigned long ended = 0;          // when the time was up

// ---- The screen. A small chip on its back turns two wires into the eight that it needs.
byte screen = 0;                  // its address, found at the start
char shown[2][17];                // what is on it now, so only changes are sent

void toScreen(byte b) { Wire.beginTransmission(screen); Wire.write(b | 8); Wire.endTransmission(); }  // 8 keeps the light on
void half(byte b) { toScreen(b | 4); delayMicroseconds(2); toScreen(b); delayMicroseconds(50); }
void sendByte(byte b, byte text) { half((b & 0xF0) | text); half((b << 4) | text); }

bool findScreen() {
  for (byte a = 0x20; a <= 0x3F; a++) {
    if (a == 0x28) a = 0x38;      // these chips use 0x20 to 0x27 or 0x38 to 0x3F
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) { screen = a; return true; }
  }
  return false;
}

void startScreen() {
  delay(50);
  half(0x30); delay(5); half(0x30); delay(1); half(0x30); half(0x20);  // use four data wires
  sendByte(0x28, 0); sendByte(0x0C, 0); sendByte(0x06, 0); sendByte(0x01, 0); delay(2);
  memset(shown, ' ', sizeof shown);
}

void line(byte row, const char *text) {
  bool here = false, ends = false;
  for (byte i = 0; i < 16; i++) {
    if (!text[i]) ends = true;
    char c = ends ? ' ' : text[i];
    if (c == shown[row][i]) { here = false; continue; }
    if (!here) sendByte(0x80 | (row ? 0x40 : 0) | i, 0);
    sendByte(c, 1); shown[row][i] = c; here = true;
  }
}

// ---- The knob. It must move clearly before the number changes, so the number does not flicker.
int readKnob() {
  static int steady = -100;
  long sum = 0;
  for (byte i = 0; i < 8; i++) sum += analogRead(KNOB);
  int now = sum / 8;
  if (abs(now - steady) > 6) steady = now;
  return constrain(1 + (long)steady * 60 / 1016, 1, 60);
}

// ---- The button. 1 is a short press, 2 is a long one.
byte readButton() {
  static bool was = false, held = false;
  static unsigned long since = 0;
  bool down = digitalRead(BUTTON) == LOW;
  unsigned long now = millis();
  if (down != was) {
    if (now - since < 30) return 0;  // metal contacts bounce for a moment
    was = down; since = now;
    if (down) { held = false; return 0; }
    return held ? 0 : 1;
  }
  if (down && !held && now - since >= HOLD_FOR) { held = true; return 2; }
  return 0;
}

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LIGHT, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  digitalWrite(BUZZER, LOW);
  Wire.begin();
  Wire.setWireTimeout(25000, true);
  while (!findScreen()) {          // three quick blinks: the screen does not answer
    for (byte i = 0; i < 3; i++) { digitalWrite(LIGHT, HIGH); delay(120); digitalWrite(LIGHT, LOW); delay(120); }
    delay(700);
  }
  startScreen();
}

void loop() {
  unsigned long now = millis();
  byte press = readButton();
  int knob = readKnob();
  char top[17], low[17];

  if (state == RUNNING) {
    left -= now - last;
    if (left <= 0) { left = 0; state = FINISHED; ended = now; press = 0; }
  }
  last = now;

  if (press == 2 && state != SETTING) state = SETTING;
  else if (press == 1) {
    if (state == SETTING) { left = minutes * 60000L; state = RUNNING; }
    else if (state == RUNNING) state = PAUSED;
    else if (state == PAUSED) state = RUNNING;
    else state = SETTING;
  }
  if (state == SETTING) minutes = knob;

  long s = (left + 999) / 1000;    // round up, so 0:00 shows only at the end
  if (state == SETTING) {
    snprintf(top, sizeof top, "Set: %d min", minutes);
    strcpy(low, "Press to start");
  } else if (state == FINISHED) {
    strcpy(top, "Time is up!");
    strcpy(low, "Press to stop");
  } else {
    snprintf(top, sizeof top, "%s %ld:%02ld", state == PAUSED ? "Paused" : "Left", s / 60, s % 60);
    strcpy(low, state == PAUSED ? "Press to go on" : "Press to pause");
  }
  line(0, top);
  line(1, low);

  unsigned long since = now - ended;
  bool on = state == FINISHED && since % 1000 < 500;
  digitalWrite(LIGHT, on || state == PAUSED);
  digitalWrite(BUZZER, on && since < BEEP_FOR);
}
