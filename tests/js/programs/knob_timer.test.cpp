// Runs the program on a computer, with a pretend knob, button, clock and screen.
// geometry.test.mjs builds and runs it. body.inc is the program with 32-bit numbers, as on the board.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
typedef uint8_t byte;
#define HIGH 1
#define LOW 0
#define INPUT_PULLUP 2
#define OUTPUT 1
#define A0 14
#define CHANGE 1
#define digitalPinToInterrupt(p) ((p) - 2)
typedef signed char schar;
#define constrain(x, a, b) ((x) < (a) ? (a) : (x) > (b) ? (b) : (x))
static double us = 0; static int legA = 1, legB = 1, down = 0, pins[20], modes[20], address = 0x27; static int blinks = 0;
unsigned long millis() { return (uint32_t)(us / 1000); }
struct Stop {}; static double limit = 1e18;
void delay(unsigned long m) { us += m * 1000.0; if (us > limit) throw Stop(); }
void delayMicroseconds(unsigned n) { us += n; }
void pinMode(int p, int m) { modes[p] = m; }
void digitalWrite(int p, int v) { if (modes[p] != OUTPUT) { printf("FAIL pin %d is not an output\n", p); exit(1); } if (p == 9 && v && !pins[9]) blinks++; pins[p] = v; }
static void need(int p) { if (modes[p] != INPUT_PULLUP) { printf("FAIL pin %d floats\n", p); exit(1); } }
int digitalRead(int p) { if (p == 14) { need(p); return down ? LOW : HIGH; } if (p == 2 || p == 3) { need(p); return p == 3 ? legA : legB; } return pins[p]; }
static void (*onLeg[2])() = {}; static int off = 0;
void attachInterrupt(int n, void (*f)(), int) { onLeg[n] = f; }
void noInterrupts() { off = 1; } void interrupts() { off = 0; }
// A screen chip in four-wire mode, behind a PCF8574 with the usual wiring: RS 1, RW 2, E 4, light 8, data 16 to 128
struct Glass { char ram[128]; int at = 0, nib = -1, four = 0; bool light = false; byte was = 0;
  void bus(byte b) { light = b & 8; if ((was & 4) && !(b & 4)) edge(was); was = b; }
  void edge(byte b) { int d = b >> 4, rs = b & 1; if (!four) { if (d == 2) four = 1; return; } if (nib < 0) { nib = d; return; } int v = nib << 4 | d; nib = -1; if (rs) { ram[at & 127] = v; at++; } else if (v & 128) at = v & 127; else if (v == 1) { memset(ram, ' ', 128); at = 0; } }
  std::string row(int r) { std::string s(ram + (r ? 64 : 0), 16); while (!s.empty() && s.back() == ' ') s.pop_back(); return s; } } glass;
struct W { int to = 0; byte v = 0; bool any = false; void begin() {} void setWireTimeout(long, bool) {} void beginTransmission(int a) { to = a; any = false; } void write(int b) { v = b; any = true; } int endTransmission() { us += any ? 200 : 110; if (to != address) return 2; if (any) glass.bus(v); return 0; } } Wire;
#include <algorithm>
using std::abs;
#include "body.inc"
static int bad = 0; static void is(const char *n, bool ok) { printf("%s %s   [%s | %s]\n", ok ? "ok  " : "FAIL", n, glass.row(0).c_str(), glass.row(1).c_str()); bad += !ok; }
static void run(double seconds) { double end = us + seconds * 1e6; while (us < end) { loop(); us += 200; } }
static void press(double s = .15) { down = 1; run(.01); down = 0; run(.005); down = 1; run(s); down = 0; run(.1); } // with one bounce
// The knob at A = pin 3, B = pin 2. To the right, A touches ground first (Alps EC11 drawing). bounce: each contact opens and closes a few times.
static void leg(int which, int v, int bounce) { int &l = which ? legA : legB; for (int i = 0; i < 2 * bounce + 1; i++) { l = i % 2 ? !v : v; onLeg[which](); us += 150; } }
static void turn(int n, int bounce = 0) { for (int i = 0; i < abs(n); i++) { int a = n > 0; leg(a, 0, bounce); run(.002); leg(!a, 0, bounce); run(.002); leg(a, 1, bounce); run(.002); leg(!a, 1, bounce); run(.004); } run(.02); }
int main(int n, char **v) {
  if (n > 1 && !strcmp(v[1], "half")) { // the program with PER_CLICK = 2, and a knob that rests at every second change
    setup(); run(.1); auto half = [](int d) { int v = legA == 1 ? 0 : 1; leg(d > 0, v, 2); run(.002); leg(d < 0, v, 2); run(.004); }; for (int i = 0; i < 5; i++) half(1); run(.02); is("half: five clicks to the right", minutes == 30); for (int i = 0; i < 8; i++) half(-1); run(.02); is("half: eight clicks to the left", minutes == 22);
    for (int i = 0; i < 10; i++) half(1); run(.02); is("half: ten clicks are ten minutes", minutes == 32);
    down = 1; run(.02); is("starts at once when pressed", state == RUNNING); run(.5); down = 0; run(.1); is("letting go changes nothing", state == RUNNING);
    down = 1; run(.02); is("pauses at once", state == PAUSED); run(1.1); is("holding it cancels", state == SETTING && minutes == 32); half(1); is("the knob waits while it is down", minutes == 32); down = 0; run(.1); is("letting go after a hold changes nothing", state == SETTING);
    press(1.3); is("holding from the start screen ends at the start screen", state == SETTING); press(); run(1); is("a short press runs", state == RUNNING); press(); press(); is("pause and go on", state == RUNNING); left = 1; run(.1); is("finished", state == FINISHED); press(); is("press stops it", state == SETTING); return bad; }
  if (n > 1 && !strcmp(v[1], "stuck")) { down = 1; setup(); run(3); is("a button that is stuck at the start starts nothing", state == SETTING); down = 0; run(.1); is("still nothing when it lets go", state == SETTING); press(); is("then it works", state == RUNNING); return bad; }
  if (n > 1) { address = 0; limit = 5e6; try { setup(); } catch (Stop &) {} is("no screen: the light blinks, the buzzer is quiet", blinks >= 6 && !pins[8]); return bad; }
  address = 0x3F; is("finds the other address", findScreen() && screen == 0x3F); address = 0x27;
  setup(); if (HELLO) is("two blinks when the program starts, then dark", blinks == 2 && !pins[9]); is("finds 0x27", screen == 0x27); run(.1); is("light behind the screen is on", glass.light);
  is("starts at 25 minutes", glass.row(0) == "Set: 25 min" && glass.row(1) == "Press to start");
  turn(1); is("one click to the right is one minute more", glass.row(0) == "Set: 26 min"); turn(-2); is("two clicks to the left are two less", glass.row(0) == "Set: 24 min");
  turn(-80); is("stops at 1 minute", glass.row(0) == "Set: 1 min"); turn(1); is("and goes up from there at once", minutes == 2); turn(80); is("stops at 60 minutes", glass.row(0) == "Set: 60 min"); turn(-59);
  { bool every = true; for (int i = 2; i <= 60; i++) { turn(1, 3); every &= minutes == i; } is("bouncing contacts do not add or lose a click", every); }
  { for (int i = 0; i < 40; i++) leg(i % 2, 0, 0), leg(i % 2, 1, 0); run(.01); is("a knob that only shakes changes nothing", minutes == 60); } turn(-58);
  down = 1; run(.05); turn(5); down = 0; run(.1); is("a turn while it is pressed does not count", minutes == 2); if (state != SETTING) press(1.3);
  is("a small number", minutes == 2 && state == SETTING); press(); is("starts", glass.row(0).rfind("Left 2:00", 0) == 0 || glass.row(0) == "Left 1:59"); turn(20); is("the knob does nothing while it runs", minutes == 2 && state == RUNNING && left > 118000);
  run(30); press(); std::string p = glass.row(0); is("pauses, with the light on", p == "Paused 1:30" && pins[9]); run(300); turn(9); is("stays paused", glass.row(0) == p);
  press(); double t0 = us; is("goes on", state == RUNNING && !pins[9]); while (state == RUNNING && us - t0 < 200e6) run(.01); double took = (us - t0) / 1e6; printf("     the rest took %.1f s\n", took); is("ends on time", took > 88 && took < 90.5 && glass.row(0) == "Time is up!");
  int on = 0, all = 0, both = 0; for (int i = 0; i < 4000; i++) { run(.001); on += pins[8]; both += pins[8] == pins[9]; all++; } is("beeps half of the time, together with the light", on > all * .4 && on < all * .6 && both == all);
  run(60); on = 0; int li = 0; for (int i = 0; i < 3000; i++) { run(.001); on += pins[8]; li += pins[9]; } is("the sound stops after a minute, the light goes on", on == 0 && li > 1000); press(); is("press to stop", glass.row(1) == "Press to start" && !pins[8] && !pins[9]);
  press(); press(1.3); is("a long press cancels", state == SETTING && glass.row(0) == "Set: 2 min"); run(5); is("letting go does not start it", state == SETTING);
  is("turns from before do not come back", minutes == 2); turn(70); press(); t0 = us; while (state == RUNNING && us - t0 < 4000e6) run(.05); took = (us - t0) / 1e6; printf("     60 minutes took %.1f s\n", took); is("60 minutes is 60 minutes", took > 3598 && took < 3602); press(); 
  us = 4294967295.0 * 1000 - 30e6; run(.1); turn(-70); press(); t0 = us; while (state == RUNNING && us - t0 < 200e6) run(.01); took = (us - t0) / 1e6; is("still right when the clock starts again after 49 days", took > 58 && took < 61);
  printf(bad ? "%d failed\n" : "all passed\n", bad); return bad;
}
