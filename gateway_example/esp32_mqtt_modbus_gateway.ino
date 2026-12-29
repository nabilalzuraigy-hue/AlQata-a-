/*
 * =============================================================================
 *  القطاع للطاقة الشمسية — بوابة ESP32 الذكية (MQTT + Modbus RTU / RS485)
 * =============================================================================
 *  المكتبات المطلوبة في Arduino IDE / PlatformIO:
 *    - WiFi (مضمنة مع ESP32 Core)
 *    - PubSubClient  (Nick O'Leary) -> ملاحظة: نرفع حجم Buffer إلى 4096 بايت
 *    - ModbusMaster  (Doc Walker)
 *    - ArduinoJson   (v6/v7)
 *    - Preferences   (مضمنة مع ESP32 لحفظ الإعدادات في NVS)
 *
 *  ملاحظة سلامة مهمة:
 *    لا يحتوي هذا الكود على أي عناوين Modbus ثابتة أو مخترعة لأي ماركة.
 *    كل العناوين (slave_id + Register_Address) تصل ديناميكياً من السيرفر على:
 *      pumps/{gateway_id}/config
 *    وتُحفظ في ذاكرة ESP32 الدائمة (NVS / Preferences) حتى لا تضيع عند انقطاع الكهرباء.
 *
 *  المواضيع القياسية (MQTT Topics):
 *    - يستمع لـ: pumps/{gateway_id}/config  (تهيئة الانفرترات والعناوين - Retained)
 *    - يستمع لـ: pumps/{gateway_id}/cmd     (أوامر الكتابة الفورية FC 06)
 *    - ينشر إلى: pumps/{gateway_id}/data    (القراءات الخام المجمعة بصيغة JSON)
 *    - ينشر إلى: pumps/{gateway_id}/ack     (تأكيد تنفيذ أوامر الكتابة)
 *    - ينشر إلى: pumps/{gateway_id}/status  (online / Last Will offline - Retained)
 * =============================================================================
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ModbusMaster.h>
#include <ArduinoJson.h>
#include <Preferences.h>

// ===================== 1. إعدادات الشبكة والبوابة (عدّلها قبل الرفع) =====================
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

const char* MQTT_HOST     = "YOUR_MQTT_BROKER_HOST";
const uint16_t MQTT_PORT  = 1883; // أو 8883 عند استخدام WiFiClientSecure / TLS
const char* MQTT_USER     = "";   // اختياري حسب إعداد Mosquitto / EMQX
const char* MQTT_PASS     = "";   // اختياري

const char* GATEWAY_ID    = "GW-4G-001"; // معرّف البوابة الفريد في الموقع

// ===================== 2. أطراف التوصيل RS485 (MAX485 / SP485) =====================
#define RS485_RX_PIN    16   // متصل بـ RO
#define RS485_TX_PIN    17   // متصل بـ DI
#define RS485_DERE_PIN   4   // متصل بـ DE و RE معاً
#define RS485_BAUD    9600   // 9600 8N1 (الافتراضي لأغلب الانفرترات)

// ===================== 3. حدود الذاكرة والزمن =====================
#define MAX_INVERTERS       32   // دعم slave_id من 1 إلى 32
#define MAX_REGS_PER_INV    24   // أقصى عدد عناوين قراءة لكل انفرتر
#define POLL_GAP_MS        500   // فاصل 500 مللي ثانية بين كل انفرتر وآخر لتجنب تصادم RS485
#define CYCLE_PAUSE_MS    2000   // استراحة قبل بدء دورة المسح التالية
#define MQTT_BUF_SIZE     4096

struct RegisterDef {
  uint16_t addr;
  uint8_t  fc; // 3 للقراءة فقط (03)
};

struct InverterConfig {
  uint8_t     slaveId;
  uint8_t     regCount;
  RegisterDef regs[MAX_REGS_PER_INV];
};

// ===================== المتغيرات العامة =====================
WiFiClient   wifiClient;
PubSubClient mqtt(wifiClient);
ModbusMaster node;
Preferences  prefs;

InverterConfig inverters[MAX_INVERTERS];
uint8_t inverterCount = 0;

char topicConfig[96];
char topicCmd[96];
char topicData[96];
char topicAck[96];
char topicStatus[96];

unsigned long lastPollStepMs = 0;
unsigned long lastReconnectMs = 0;
uint8_t currentPollIdx = 0;
bool waitingCyclePause = false;

// مصفوفة تجميع القراءات لدورة المسح الحالية قبل الإرسال المجمّع
JsonDocument batchDoc;
JsonArray batchInverters;

// ===================== التحكم باتجاه خط RS485 (Half-Duplex) =====================
void rs485PreTransmission() {
  digitalWrite(RS485_DERE_PIN, HIGH); // تفعيل الإرسال (TX)
  delayMicroseconds(50);
}

void rs485PostTransmission() {
  Serial2.flush();
  delayMicroseconds(50);
  digitalWrite(RS485_DERE_PIN, LOW);  // العودة للاستقبال (RX)
}

// ===================== حفظ واسترجاع التهيئة في NVS (Preferences) =====================
void saveConfigToNVS(const char* rawJson) {
  prefs.begin("alqatta_cfg", false);
  prefs.putString("cfg_json", rawJson);
  prefs.end();
  Serial.println("[NVS] تم حفظ إعدادات الانفرترات في الذاكرة الدائمة.");
}

bool applyConfigJson(const char* jsonStr, bool persist) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, jsonStr);
  if (err) {
    Serial.print("[CONFIG] خطأ تحليل JSON: ");
    Serial.println(err.c_str());
    return false;
  }

  JsonArray arr = doc["inverters"].as<JsonArray>();
  if (arr.isNull()) {
    Serial.println("[CONFIG] الحقل inverters غير موجود.");
    return false;
  }

  uint8_t newCount = 0;
  for (JsonObject inv : arr) {
    if (newCount >= MAX_INVERTERS) break;
    int sid = inv["slave_id"] | 0;
    if (sid < 1 || sid > 32) continue;

    InverterConfig& cfg = inverters[newCount];
    cfg.slaveId = (uint8_t)sid;
    cfg.regCount = 0;

    JsonArray regArr = inv["registers"].as<JsonArray>();
    for (JsonObject r : regArr) {
      if (cfg.regCount >= MAX_REGS_PER_INV) break;
      const char* fcStr = r["fc"] | "03";
      uint8_t fcVal = (strcmp(fcStr, "06") == 0) ? 6 : 3;
      // نقرأ دورياً السجلات ذات الوظيفة 03 فقط (القابلة للعرض والمراقبة)
      if (fcVal != 3) continue;
      cfg.regs[cfg.regCount].addr = (uint16_t)(r["addr"] | 0);
      cfg.regs[cfg.regCount].fc   = 3;
      cfg.regCount++;
    }

    if (cfg.regCount > 0) {
      newCount++;
    }
  }

  inverterCount = newCount;
  currentPollIdx = 0;
  waitingCyclePause = false;
  batchDoc.clear();
  batchDoc["gateway_id"] = GATEWAY_ID;
  batchInverters = batchDoc["inverters"].to<JsonArray>();

  Serial.printf("[CONFIG] تم تحميل %u انفرتر جاهز للمسح الدوري.\n", inverterCount);

  if (persist) {
    saveConfigToNVS(jsonStr);
  }
  return true;
}

void loadConfigFromNVS() {
  prefs.begin("alqatta_cfg", true);
  String saved = prefs.getString("cfg_json", "");
  prefs.end();
  if (saved.length() > 0) {
    Serial.println("[NVS] استعادة الإعدادات المحفوظة بعد إعادة التشغيل...");
    applyConfigJson(saved.c_str(), false);
  } else {
    Serial.println("[NVS] لا توجد إعدادات محفوظة — بانتظار رسالة config من السيرفر.");
  }
}

// ===================== نشر ACK بعد تنفيذ أمر الكتابة =====================
void publishAck(const char* cmdId, uint8_t slaveId, bool ok, uint16_t addr, uint16_t rawVal, const char* errMsg) {
  JsonDocument ackDoc;
  ackDoc["cmd_id"]     = cmdId;
  ackDoc["gateway_id"] = GATEWAY_ID;
  ackDoc["slave_id"]   = slaveId;
  ackDoc["ok"]         = ok;
  ackDoc["addr"]       = addr;
  ackDoc["raw_value"]  = rawVal;
  if (!ok && errMsg && strlen(errMsg) > 0) {
    ackDoc["error"] = errMsg;
  }

  char out[384];
  size_t n = serializeJson(ackDoc, out, sizeof(out));
  mqtt.publish(topicAck, (const uint8_t*)out, n, false);
}

// ===================== تنفيذ أوامر الكتابة الفورية (FC 06) =====================
void handleCommandJson(const char* jsonStr) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, jsonStr);
  if (err) {
    Serial.println("[CMD] JSON غير صالح.");
    return;
  }

  const char* cmdId = doc["cmd_id"] | "";
  int sid           = doc["slave_id"] | 0;
  uint16_t addr     = (uint16_t)(doc["addr"] | 0);
  uint16_t rawVal   = (uint16_t)(doc["raw_value"] | 0);
  const char* fcStr = doc["fc"] | "06";

  if (sid < 1 || sid > 32 || strcmp(fcStr, "06") != 0) {
    publishAck(cmdId, (uint8_t)sid, false, addr, rawVal, "slave_id or fc invalid");
    return;
  }

  // إيقاف المسح للحظة لضمان عدم تصادم RS485 مع أمر الكتابة الفوري
  node.begin((uint8_t)sid, Serial2);
  uint8_t result = node.writeSingleRegister(addr, rawVal);

  if (result == node.ku8MBSuccess) {
    Serial.printf("[CMD] نجحت الكتابة -> slave=%d addr=0x%04X raw=%u\n", sid, addr, rawVal);
    publishAck(cmdId, (uint8_t)sid, true, addr, rawVal, "");
  } else {
    char errBuf[48];
    snprintf(errBuf, sizeof(errBuf), "Modbus err 0x%02X", result);
    Serial.printf("[CMD] فشل الكتابة (%s) -> slave=%d addr=0x%04X\n", errBuf, sid, addr);
    publishAck(cmdId, (uint8_t)sid, false, addr, rawVal, errBuf);
  }

  // فاصل قصير لتأمين استقرار خط RS485 بعد الكتابة
  lastPollStepMs = millis();
}

// ===================== استقبال رسائل MQTT =====================
void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  static char msgBuf[MQTT_BUF_SIZE];
  size_t copyLen = (length < MQTT_BUF_SIZE - 1) ? length : MQTT_BUF_SIZE - 1;
  memcpy(msgBuf, payload, copyLen);
  msgBuf[copyLen] = '\0';

  if (strcmp(topic, topicConfig) == 0) {
    Serial.println("[MQTT] وصلت رسالة تهيئة config جديدة.");
    applyConfigJson(msgBuf, true);
  } else if (strcmp(topic, topicCmd) == 0) {
    Serial.println("[MQTT] وصل أمر تحكم cmd فوري.");
    handleCommandJson(msgBuf);
  }
}

// ===================== الاتصال بـ WiFi و MQTT مع Last Will (LWT) =====================
void ensureWifiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[WiFi] جارٍ الاتصال");
  unsigned long startMs = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startMs < 15000) {
    delay(400);
    Serial.print(".");
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " متصل!" : " فشل مؤقت (يعمل محلياً).");
}

void ensureMqttConnected() {
  if (mqtt.connected()) return;
  if (millis() - lastReconnectMs < 5000) return;
  lastReconnectMs = millis();

  if (WiFi.status() != WL_CONNECTED) {
    ensureWifiConnected();
    if (WiFi.status() != WL_CONNECTED) return;
  }

  char clientId[64];
  snprintf(clientId, sizeof(clientId), "alqatta-%s-%04X", GATEWAY_ID, (unsigned int)random(0xFFFF));

  // إعداد رسالة الوصية الأخيرة (Last Will and Testament - LWT):
  // ينشر الوسيط "offline" تلقائياً إذا انقطعت البوابة فجأة.
  const char* lwtPayload = "{\"online\":false,\"status\":\"offline\"}";
  bool connected = false;
  if (strlen(MQTT_USER) > 0) {
    connected = mqtt.connect(clientId, MQTT_USER, MQTT_PASS, topicStatus, 1, true, lwtPayload);
  } else {
    connected = mqtt.connect(clientId, topicStatus, 1, true, lwtPayload);
  }

  if (connected) {
    Serial.println("[MQTT] تم الاتصال بالوسيط بنجاح.");
    mqtt.publish(topicStatus, "{\"online\":true,\"status\":\"online\"}", true);
    mqtt.subscribe(topicConfig, 1);
    mqtt.subscribe(topicCmd, 1);
  } else {
    Serial.printf("[MQTT] فشل الاتصال (state=%d). إعادة المحاولة بعد 5 ثوانٍ.\n", mqtt.state());
  }
}

// ===================== المسح الدوري غير الحاجب (500ms بين كل انفرتر) =====================
void pollNextInverter() {
  if (inverterCount == 0) return;

  unsigned long now = millis();
  if (waitingCyclePause) {
    if (now - lastPollStepMs < CYCLE_PAUSE_MS) return;
    waitingCyclePause = false;
    currentPollIdx = 0;
    batchDoc.clear();
    batchDoc["gateway_id"] = GATEWAY_ID;
    batchInverters = batchDoc["inverters"].to<JsonArray>();
  }

  if (now - lastPollStepMs < POLL_GAP_MS) return;
  lastPollStepMs = now;

  InverterConfig& cfg = inverters[currentPollIdx];
  node.begin(cfg.slaveId, Serial2);

  JsonObject invObj = batchInverters.add<JsonObject>();
  invObj["slave_id"] = cfg.slaveId;
  JsonObject regsObj = invObj["regs"].to<JsonObject>();

  uint8_t successCount = 0;
  uint8_t lastErr = 0;

  for (uint8_t i = 0; i < cfg.regCount; i++) {
    uint16_t addr = cfg.regs[i].addr;
    uint8_t res = node.readHoldingRegisters(addr, 1);
    if (res == node.ku8MBSuccess) {
      char key[8];
      snprintf(key, sizeof(key), "%u", addr);
      regsObj[key] = node.getResponseBuffer(0);
      successCount++;
    } else {
      lastErr = res;
    }
    // فاصل قصير جداً بين السجلات لنفس الانفرتر لاستقرار الخط
    delay(20);
  }

  invObj["ok"] = (successCount > 0);
  if (successCount == 0) {
    char errBuf[32];
    snprintf(errBuf, sizeof(errBuf), "Modbus err 0x%02X", lastErr);
    invObj["error"] = errBuf;
  }

  currentPollIdx++;

  // عند اكتمال مسح جميع الانفرترات، ننشر القراءات الخام مجمعة في رسالة JSON واحدة
  if (currentPollIdx >= inverterCount) {
    batchDoc["ts"] = millis();
    if (mqtt.connected()) {
      static char outBuf[MQTT_BUF_SIZE];
      size_t n = serializeJson(batchDoc, outBuf, sizeof(outBuf));
      mqtt.publish(topicData, (const uint8_t*)outBuf, n, false);
    }
    waitingCyclePause = true;
  }
}

// ===================== setup & loop =====================
void setup() {
  Serial.begin(115200);
  delay(200);

  snprintf(topicConfig, sizeof(topicConfig), "pumps/%s/config", GATEWAY_ID);
  snprintf(topicCmd,    sizeof(topicCmd),    "pumps/%s/cmd",    GATEWAY_ID);
  snprintf(topicData,   sizeof(topicData),   "pumps/%s/data",   GATEWAY_ID);
  snprintf(topicAck,    sizeof(topicAck),    "pumps/%s/ack",    GATEWAY_ID);
  snprintf(topicStatus, sizeof(topicStatus), "pumps/%s/status", GATEWAY_ID);

  // تهيئة RS485
  pinMode(RS485_DERE_PIN, OUTPUT);
  digitalWrite(RS485_DERE_PIN, LOW);
  Serial2.begin(RS485_BAUD, SERIAL_8N1, RS485_RX_PIN, RS485_TX_PIN);
  node.preTransmission(rs485PreTransmission);
  node.postTransmission(rs485PostTransmission);

  // استرجاع الإعدادات من ذاكرة NVS أولاً حتى تعمل البوابة حتى عند انقطاع الإنترنت
  loadConfigFromNVS();

  // إعداد MQTT
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(MQTT_BUF_SIZE);
  mqtt.setCallback(onMqttMessage);

  ensureWifiConnected();
}

void loop() {
  ensureMqttConnected();
  mqtt.loop();
  pollNextInverter();
}
