// Runs the night light program with a pretend clock, room, button and memory. body.inc is the program with the number sizes of the board.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <algorithm>
typedef uint8_t byte;
#define HIGH 1
#define LOW 0
#define INPUT_PULLUP 2
#define OUTPUT 1
enum { A0 = 14, A1, A2, A3, A4, A5 };
#define constrain(x, a, b) ((x) < (a) ? (a) : (x) > (b) ? (b) : (x))
static int16_t min(int16_t a, int16_t b) { return a < b ? a : b; } static int16_t max(int16_t a, int16_t b) { return a > b ? a : b; }
static double ms = 0; static int room = 800, spill = 0, down = 0, modes[20], light = 0, turns = 0, noise = 0; static byte mem[1024];
static void fail(const char *t) { printf("FAIL %s\n", t); exit(1); }
unsigned long millis() { return (uint32_t)ms; } void delay(unsigned long m) { ms += m; }
void pinMode(int p, int m) { modes[p] = m; }
int analogRead(int p) { if (p != P_SENSOR || p < 14) fail("wrong pin for the sensor"); ms += .1; noise = (noise * 13 + 7) % 21; return constrain(room + spill * light / 255 + noise - 10, 0, 1023); }
int digitalRead(int p) { if (p != P_BUTTON || modes[p] != INPUT_PULLUP) fail("the button pin has nothing to rest on"); return down ? LOW : HIGH; }
void analogWrite(int p, int v) { if (p != P_LIGHT || modes[p] != OUTPUT) fail("wrong pin for the light"); if (p != 3 && p != 5 && p != 6 && p != 9 && p != 10 && p != 11) fail("this pin cannot dim"); if (v < 0 || v > 255) fail("too bright"); if ((v > 0) != (light > 0)) turns++; light = v; }
static int hello = 0; void digitalWrite(int p, int v) { if (p != P_LIGHT || modes[p] != OUTPUT) fail("wrong pin for the light test"); if (v && !light) hello++; light = v ? 255 : 0; }
struct Memory { byte read(int i) { return mem[i]; } void update(int i, byte v) { mem[i] = v; } template <class T> void put(int i, const T &v) { memcpy(mem + i, &v, sizeof v); } template <class T> void get(int i, T &v) { memcpy(&v, mem + i, sizeof v); } } EEPROM;
#include "body.inc"
static int bad = 0; static void is(const char *n, bool ok) { printf("%s %s   [room %d, light %d, limit %d]\n", ok ? "ok  " : "FAIL", n, room, light, (int)limit); bad += !ok; }
static void run(double s) { double end = ms + s * 1000; while (ms < end) { ::loop(); ms += .2; } }
static void press(double s) { down = 1; run(s); down = 0; run(.2); }
static void boot() { on = false; glow = 0; light = 0; limit = 300; since = faded = pressed = 0; was = done = false; ms = 0; memset(modes, 0, sizeof modes); setup(); }
int main() {
  memset(mem, 255, sizeof mem); boot(); if (HELLO) is("two blinks when the program starts, then dark", hello == 2 && light == 0); run(5); is("bright room: off", light == 0);
  room = 100; run(1); is("a short shadow changes nothing", light == 0); room = 800; run(3); is("still off", light == 0);
  room = 100; run(6); is("dark: on", light == 255); room = 800; run(1); is("a short flash changes nothing", light == 255); run(6); is("bright again: off", light == 0);
  room = 500; run(5); is("half dark: off at the first limit", light == 0); press(.5); run(6); is("a press saves this moment", limit >= 495 && limit <= 530 && light == 255);
  int l = limit; boot(); is("it remembers without power", limit == l); room = 900; run(6); is("off", light == 0); room = 400; run(6); is("on at the new limit", light == 255);
  room = 480; spill = 40; run(5); turns = 0; run(60); is("its own light does not make it blink", turns == 0 && light == 255); spill = 0;
  room = 1023; run(6); press(5); is("one long press saves once", limit <= 943); room = 0; press(.5); is("a press in the dark keeps a usable limit", limit >= 20); room = 0; run(6); is("dark: on", light == 255);
  memset(mem, 0, sizeof mem); mem[0] = 77; mem[1] = 255; mem[2] = 127; boot(); is("a broken saved number is ignored", limit == 300);
  room = 100; ms = 4294967295.0 - 3000; since = faded = (uint32_t)ms; run(8); is("the clock starts again after 50 days", light == 255);
  return bad ? 1 : 0;
}
