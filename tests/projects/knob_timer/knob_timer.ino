// Knob timer. Turn the knob to choose 1 to 60 minutes. Press the button to start.
// Board: Arduino Uno. It needs no extra library.
#include <Wire.h>

const byte KNOB_1 = 2;   // the left leg at the back of the knob
const byte KNOB_2 = 3;   // the right leg at the back of the knob
const byte BUZZER = 8;   // to the transistor, through the 1 k resistor
const byte LIGHT  = 9;   // to the red LED, through the 220 ohm resistor
const byte BUTTON = A0;  // to ground while you press the button

const int PER_CLICK = 2;               // change this to 4 if the number changes by 2 at every click

const unsigned long BEEP_FOR = 60000;  // the sound stops by itself after one minute
const unsigned long HOLD_FOR = 1000;   // hold the button down this long to cancel

enum State { SETTING, RUNNING, PAUSED, FINISHED } state = SETTING;
int minutes = 25;                 // what you chose with the knob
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

// ---- The knob. Its two legs touch ground one after the other. The order shows the direction.
volatile int steps = 0, clicks = 0;    // clicks to the right are more, clicks to the left are less
volatile byte legs = 3;                // 3 means that no leg touches ground. The knob rests there.

void knobMoved() {                     // runs by itself each time a leg changes
  static const signed char MOVE[16] = { 0, -1, 1, 0,  1, 0, 0, -1,  -1, 0, 0, 1,  0, 1, -1, 0 };
  byte now = digitalRead(KNOB_2) << 1 | digitalRead(KNOB_1);
  steps += MOVE[legs << 2 | now];      // metal contacts bounce, but forward and back cancel out
  legs = now;
  if (now == 3 || (PER_CLICK == 2 && now == 0)) {
    if (steps >= PER_CLICK / 2) clicks++;
    if (steps <= -PER_CLICK / 2) clicks--;
    steps = 0;
  }
}

int readKnob() {                       // the clicks since the last time
  noInterrupts();
  int n = clicks;
  clicks = 0;
  interrupts();
  return n;
}

// ---- The button. 1 comes at once when you press, 2 when you have held it for a second.
byte readButton() {
  static bool was = true, held = true;   // a button that is down at the start does not count
  static unsigned long since = 0;
  bool down = digitalRead(BUTTON) == LOW;
  unsigned long now = millis();
  if (down != was) {
    if (now - since < 30) return 0;  // metal contacts bounce for a moment
    was = down; since = now;
    if (down) { held = false; return 1; }
    return 0;
  }
  if (down && !held && now - since >= HOLD_FOR) { held = true; return 2; }
  return 0;
}

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(KNOB_1, INPUT_PULLUP);
  pinMode(KNOB_2, INPUT_PULLUP);
  legs = digitalRead(KNOB_2) << 1 | digitalRead(KNOB_1);
  attachInterrupt(digitalPinToInterrupt(KNOB_1), knobMoved, CHANGE);
  attachInterrupt(digitalPinToInterrupt(KNOB_2), knobMoved, CHANGE);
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
  int turned = readKnob();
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
  if (state == SETTING && digitalRead(BUTTON) == HIGH) minutes = constrain(minutes + turned, 1, 60);  // a turn while you press does not count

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
