// Wi-Fi remote for an Amcor air conditioner (works with most other brands too).
//
// An ESP32 joins your home Wi-Fi, serves the remote app at http://amcor.local
// and sends the AC's infrared commands through an IR LED.
//
// Board:      ESP32 Dev Module (Arduino IDE, "esp32" by Espressif)
// Libraries:  IRremoteESP8266 (by David Conran / crankyoldgit), WiFiManager (by tzapu)
//
// The app page lives in ../../web/index.html. After changing it, run
// `python3 tools/build_web.py` to regenerate web_index.h.

#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFiManager.h>
#include <IRremoteESP8266.h>
#include <IRsend.h>
#include <IRrecv.h>
#include <IRac.h>
#include <IRutils.h>

#include "config.h"
#include "web_index.h"
#include "web_icon.h"

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

// What the AC should be doing. Saved to flash so it survives a power cut.
bool acPower = false;
String acMode = "cool";   // cool | heat | dry | fan | auto
int acTemp = 24;
String acFan = "auto";    // auto | low | medium | high
bool acSwing = false;
bool acTurbo = false;
bool acSleep = false;
bool acLight = true;

decode_type_t acProtocol = decode_type_t::AMCOR;
int16_t acModel = 1;      // Some protocols have several remote models; 1 is the common one.

// Off timer, in RAM only.
unsigned long offTimerAt = 0;  // millis() when the AC turns off, 0 = no timer

// Protocol detection from the original remote.
bool learning = false;
unsigned long learnUntil = 0;
String learnResult = "";       // "", "ok", "unsupported", "timeout"
String learnProtocol = "";

bool lastSendOk = true;

IRac ac(IR_LED_PIN);
#if IR_RECV_PIN >= 0
IRrecv irrecv(IR_RECV_PIN, 1024, 50, true);
decode_results irResults;
#endif

WebServer server(80);
Preferences prefs;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

stdAc::opmode_t toOpMode(const String &m) {
  if (m == "heat") return stdAc::opmode_t::kHeat;
  if (m == "dry") return stdAc::opmode_t::kDry;
  if (m == "fan") return stdAc::opmode_t::kFan;
  if (m == "auto") return stdAc::opmode_t::kAuto;
  return stdAc::opmode_t::kCool;
}

String fromOpMode(stdAc::opmode_t m) {
  switch (m) {
    case stdAc::opmode_t::kHeat: return "heat";
    case stdAc::opmode_t::kDry: return "dry";
    case stdAc::opmode_t::kFan: return "fan";
    case stdAc::opmode_t::kAuto: return "auto";
    default: return "cool";
  }
}

stdAc::fanspeed_t toFan(const String &f) {
  if (f == "low") return stdAc::fanspeed_t::kLow;
  if (f == "medium") return stdAc::fanspeed_t::kMedium;
  if (f == "high") return stdAc::fanspeed_t::kHigh;
  return stdAc::fanspeed_t::kAuto;
}

String fromFan(stdAc::fanspeed_t f) {
  switch (f) {
    case stdAc::fanspeed_t::kMin:
    case stdAc::fanspeed_t::kLow: return "low";
    case stdAc::fanspeed_t::kMedium: return "medium";
    case stdAc::fanspeed_t::kHigh:
    case stdAc::fanspeed_t::kMax: return "high";
    case stdAc::fanspeed_t::kAuto: return "auto";
    default: return "medium";
  }
}

bool validMode(const String &m) {
  return m == "cool" || m == "heat" || m == "dry" || m == "fan" || m == "auto";
}

bool validFan(const String &f) {
  return f == "auto" || f == "low" || f == "medium" || f == "high";
}

bool argTrue(const String &name) {
  String v = server.arg(name);
  v.toLowerCase();
  return v == "1" || v == "true" || v == "on" || v == "yes";
}

String jsonBool(bool b) { return b ? "true" : "false"; }

String jsonStr(const String &s) {
  String out = "\"";
  for (size_t i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '"' || c == '\\') out += '\\';
    out += c;
  }
  return out + "\"";
}

// ---------------------------------------------------------------------------
// Flash storage
// ---------------------------------------------------------------------------

void saveState() {
  prefs.putBool("power", acPower);
  prefs.putString("mode", acMode);
  prefs.putInt("temp", acTemp);
  prefs.putString("fan", acFan);
  prefs.putBool("swing", acSwing);
  prefs.putBool("turbo", acTurbo);
  prefs.putBool("sleep", acSleep);
  prefs.putBool("light", acLight);
}

void saveProtocol() {
  prefs.putString("proto", typeToString(acProtocol));
  prefs.putShort("model", acModel);
}

void loadState() {
  acPower = prefs.getBool("power", false);
  acMode = prefs.getString("mode", "cool");
  if (!validMode(acMode)) acMode = "cool";
  acTemp = constrain(prefs.getInt("temp", 24), MIN_TEMP, MAX_TEMP);
  acFan = prefs.getString("fan", "auto");
  if (!validFan(acFan)) acFan = "auto";
  acSwing = prefs.getBool("swing", false);
  acTurbo = prefs.getBool("turbo", false);
  acSleep = prefs.getBool("sleep", false);
  acLight = prefs.getBool("light", true);

  String proto = prefs.getString("proto", DEFAULT_PROTOCOL);
  decode_type_t p = strToDecodeType(proto.c_str());
  if (!IRac::isProtocolSupported(p)) p = strToDecodeType(DEFAULT_PROTOCOL);
  if (!IRac::isProtocolSupported(p)) p = decode_type_t::AMCOR;
  acProtocol = p;
  acModel = prefs.getShort("model", 1);
}

// ---------------------------------------------------------------------------
// Infrared
// ---------------------------------------------------------------------------

bool sendIr() {
  ac.next.protocol = acProtocol;
  ac.next.model = acModel;
  ac.next.power = acPower;
  ac.next.mode = toOpMode(acMode);
  ac.next.celsius = true;
  ac.next.degrees = acTemp;
  ac.next.fanspeed = toFan(acFan);
  ac.next.swingv = acSwing ? stdAc::swingv_t::kAuto : stdAc::swingv_t::kOff;
  ac.next.swingh = stdAc::swingh_t::kOff;
  ac.next.turbo = acTurbo;
  ac.next.sleep = acSleep ? 0 : -1;
  ac.next.light = acLight;
  ac.next.quiet = false;
  ac.next.econo = false;
  ac.next.filter = false;
  ac.next.clean = false;
  ac.next.beep = false;
  ac.next.clock = -1;

  lastSendOk = ac.sendAc();
  Serial.printf("IR %s: power=%d mode=%s temp=%d fan=%s -> %s\n",
                typeToString(acProtocol).c_str(), acPower, acMode.c_str(), acTemp,
                acFan.c_str(), lastSendOk ? "sent" : "protocol not supported");
  return lastSendOk;
}

// Copy what the original remote just sent into our state, so the app shows it.
bool adoptRemoteState(const decode_results &r) {
  stdAc::state_t s;
  if (!IRAcUtils::decodeToState(&r, &s)) return false;
  acPower = s.power;
  if (s.power) {
    acMode = fromOpMode(s.mode);
    if (s.degrees >= MIN_TEMP && s.degrees <= MAX_TEMP) acTemp = (int)s.degrees;
    acFan = fromFan(s.fanspeed);
    acSwing = s.swingv != stdAc::swingv_t::kOff;
    acTurbo = s.turbo;
    acSleep = s.sleep >= 0;
    acLight = s.light;
  }
  ac.next = s;      // keep IRac in step, so its next message is relative to this one
  ac.markAsSent();
  saveState();
  return true;
}

void handleIrInput() {
#if IR_RECV_PIN >= 0
  if (!irrecv.decode(&irResults)) return;
  decode_type_t p = irResults.decode_type;

  if (learning) {
    learnProtocol = typeToString(p);
    if (p != decode_type_t::UNKNOWN && IRac::isProtocolSupported(p)) {
      stdAc::state_t s;
      acProtocol = p;
      if (IRAcUtils::decodeToState(&irResults, &s)) acModel = s.model;
      saveProtocol();
      adoptRemoteState(irResults);
      learnResult = "ok";
      learning = false;
      Serial.printf("Detected protocol %s (model %d)\n", learnProtocol.c_str(), acModel);
    } else if (p != decode_type_t::UNKNOWN) {
      learnResult = "unsupported";
      learning = false;
    }
    // UNKNOWN is usually noise: keep listening.
  } else if (p == acProtocol) {
    // Someone used the original remote: follow it.
    adoptRemoteState(irResults);
  }
  irrecv.resume();
#endif
}

// ---------------------------------------------------------------------------
// HTTP API
// ---------------------------------------------------------------------------

String stateJson() {
  long timerMin = 0;
  if (offTimerAt) {
    long ms = (long)(offTimerAt - millis());
    timerMin = ms > 0 ? (ms + 59999) / 60000 : 0;
  }
  String j = "{";
  j += "\"power\":" + jsonBool(acPower);
  j += ",\"mode\":" + jsonStr(acMode);
  j += ",\"temp\":" + String(acTemp);
  j += ",\"fan\":" + jsonStr(acFan);
  j += ",\"swing\":" + jsonBool(acSwing);
  j += ",\"turbo\":" + jsonBool(acTurbo);
  j += ",\"sleep\":" + jsonBool(acSleep);
  j += ",\"light\":" + jsonBool(acLight);
  j += ",\"timer\":" + String(timerMin);
  j += ",\"protocol\":" + jsonStr(typeToString(acProtocol));
  j += ",\"model\":" + String(acModel);
  j += ",\"sent\":" + jsonBool(lastSendOk);
  j += ",\"minTemp\":" + String(MIN_TEMP);
  j += ",\"maxTemp\":" + String(MAX_TEMP);
  j += ",\"hasReceiver\":" + jsonBool(IR_RECV_PIN >= 0);
  j += ",\"ip\":" + jsonStr(WiFi.localIP().toString());
  j += ",\"version\":" + jsonStr(FIRMWARE_VERSION);
  j += "}";
  return j;
}

void sendJsonCode(int code, const String &body) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, "application/json", body);
}

void sendJson(const String &body) { sendJsonCode(200, body); }

void sendState() { sendJson(stateJson()); }

// /api/set?power=1&mode=cool&temp=24&fan=auto&swing=0&turbo=0&sleep=0&light=1
// Every field is optional. power also takes "toggle" (handy for Siri Shortcuts).
void handleSet() {
  if (server.hasArg("power")) {
    String p = server.arg("power");
    p.toLowerCase();
    acPower = (p == "toggle") ? !acPower : argTrue("power");
  }
  if (server.hasArg("mode")) {
    String m = server.arg("mode");
    m.toLowerCase();
    if (validMode(m)) acMode = m;
  }
  if (server.hasArg("temp")) {
    String t = server.arg("temp");
    int v = t.toInt();
    if (t.startsWith("+") || t.startsWith("-")) v = acTemp + v;
    if (v != 0) acTemp = constrain(v, MIN_TEMP, MAX_TEMP);
  }
  if (server.hasArg("fan")) {
    String f = server.arg("fan");
    f.toLowerCase();
    if (validFan(f)) acFan = f;
  }
  if (server.hasArg("swing")) acSwing = argTrue("swing");
  if (server.hasArg("turbo")) acTurbo = argTrue("turbo");
  if (server.hasArg("sleep")) acSleep = argTrue("sleep");
  if (server.hasArg("light")) acLight = argTrue("light");

  if (!acPower) offTimerAt = 0;
  sendIr();
  saveState();
  sendState();
}

void handleResend() {
  sendIr();
  sendState();
}

// /api/timer?minutes=60   (0 cancels)
void handleTimer() {
  long m = server.arg("minutes").toInt();
  if (m > 0 && m <= 24 * 60) {
    offTimerAt = millis() + (unsigned long)m * 60000UL;
    if (offTimerAt == 0) offTimerAt = 1;
  } else {
    offTimerAt = 0;
  }
  sendState();
}

void handleProtocols() {
  String j = "{\"protocols\":[";
  bool first = true;
  for (int i = 0; i <= kLastDecodeType; i++) {
    decode_type_t p = (decode_type_t)i;
    if (!IRac::isProtocolSupported(p)) continue;
    if (!first) j += ",";
    j += jsonStr(typeToString(p));
    first = false;
  }
  j += "]}";
  sendJson(j);
}

// /api/protocol?name=ELECTRA_AC&model=1&test=1
void handleProtocol() {
  decode_type_t p = strToDecodeType(server.arg("name").c_str());
  if (!IRac::isProtocolSupported(p)) {
    sendJsonCode(400, "{\"error\":\"unsupported protocol\"}");
    return;
  }
  acProtocol = p;
  acModel = server.hasArg("model") ? server.arg("model").toInt() : 1;
  saveProtocol();
  if (argTrue("test")) {
    // A test only makes sense with the AC on: that is what makes it beep.
    acPower = true;
    sendIr();
    saveState();
  }
  sendState();
}

void handleLearnStart() {
#if IR_RECV_PIN >= 0
  learning = true;
  learnUntil = millis() + 20000;
  learnResult = "";
  learnProtocol = "";
  irrecv.resume();
  sendJson("{\"listening\":true}");
#else
  sendJsonCode(400, "{\"error\":\"no IR receiver connected\"}");
#endif
}

void handleLearnStatus() {
  String j = "{\"listening\":" + jsonBool(learning);
  j += ",\"result\":" + jsonStr(learnResult);
  j += ",\"protocol\":" + jsonStr(learnProtocol);
  j += ",\"state\":" + stateJson();
  j += "}";
  sendJson(j);
}

void handleIndex() {
  server.sendHeader("Cache-Control", "no-cache");
  server.send_P(200, "text/html; charset=utf-8", INDEX_HTML);
}

void handleIcon() {
  server.sendHeader("Cache-Control", "max-age=604800");
  server.send_P(200, "image/png", (PGM_P)ICON_PNG, ICON_PNG_LEN);
}

void handleManifest() {
  server.send(200, "application/manifest+json",
              "{\"name\":\"שלט מזגן\",\"short_name\":\"מזגן\",\"start_url\":\"/\","
              "\"display\":\"standalone\",\"background_color\":\"#0d1117\","
              "\"theme_color\":\"#0d1117\",\"dir\":\"rtl\",\"lang\":\"he\","
              "\"icons\":[{\"src\":\"/icon.png\",\"sizes\":\"180x180\",\"type\":\"image/png\"}]}");
}

void setupServer() {
  server.on("/", HTTP_GET, handleIndex);
  server.on("/index.html", HTTP_GET, handleIndex);
  server.on("/icon.png", HTTP_GET, handleIcon);
  server.on("/apple-touch-icon.png", HTTP_GET, handleIcon);
  server.on("/manifest.json", HTTP_GET, handleManifest);
  server.on("/api/state", HTTP_GET, sendState);
  server.on("/api/set", HTTP_ANY, handleSet);
  server.on("/api/send", HTTP_ANY, handleResend);
  server.on("/api/timer", HTTP_ANY, handleTimer);
  server.on("/api/protocols", HTTP_GET, handleProtocols);
  server.on("/api/protocol", HTTP_ANY, handleProtocol);
  server.on("/api/learn/start", HTTP_ANY, handleLearnStart);
  server.on("/api/learn/status", HTTP_GET, handleLearnStatus);
  server.onNotFound([]() {
    if (server.method() == HTTP_OPTIONS) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204);
      return;
    }
    server.send(404, "text/plain", "Not found");
  });
  server.begin();
}

// ---------------------------------------------------------------------------
// Setup & loop
// ---------------------------------------------------------------------------

void setupWifi() {
  WiFi.mode(WIFI_STA);
  WiFiManager wm;

  // Holding BOOT for 3 seconds at power-on forgets the saved Wi-Fi.
  pinMode(WIFI_RESET_PIN, INPUT_PULLUP);
  if (digitalRead(WIFI_RESET_PIN) == LOW) {
    delay(3000);
    if (digitalRead(WIFI_RESET_PIN) == LOW) {
      Serial.println("Forgetting saved Wi-Fi");
      wm.resetSettings();
    }
  }

  // First start: the ESP32 opens the "Amcor-Remote-Setup" network.
  // Join it from the iPhone, a page opens, pick your home Wi-Fi and type its password.
  wm.setConfigPortalTimeout(600);
  if (!wm.autoConnect(SETUP_AP_NAME)) {
    Serial.println("No Wi-Fi, restarting");
    ESP.restart();
  }
  WiFi.setSleep(false);  // answer the app quickly
  Serial.print("Connected, IP: ");
  Serial.println(WiFi.localIP());

  if (MDNS.begin(DEVICE_NAME)) {
    MDNS.addService("http", "tcp", 80);
    Serial.printf("Open http://%s.local\n", DEVICE_NAME);
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nAC remote " FIRMWARE_VERSION);

  prefs.begin("ac", false);
  loadState();

#if IR_RECV_PIN >= 0
  irrecv.setUnknownThreshold(12);
  irrecv.enableIRIn();
#endif

  setupWifi();
  setupServer();
}

void loop() {
  server.handleClient();
  handleIrInput();

  if (learning && (long)(millis() - learnUntil) >= 0) {
    learning = false;
    if (learnResult == "") learnResult = "timeout";
  }

  if (offTimerAt && (long)(millis() - offTimerAt) >= 0) {
    offTimerAt = 0;
    acPower = false;
    sendIr();
    saveState();
  }

  // Reconnect if the router restarted.
  static unsigned long lastWifiCheck = 0;
  if (millis() - lastWifiCheck > 10000) {
    lastWifiCheck = millis();
    if (WiFi.status() != WL_CONNECTED) WiFi.reconnect();
  }
  delay(2);
}
