# معمارية IIoT / SCADA وقاعدة البيانات وصيغ رسائل JSON القياسية

منصة **القطاع للطاقة الشمسية** — وحدة المهندس الفني للتحكم ومراقبة انفرترات مضخات المياه عبر `Modbus RTU (RS485)` + `ESP32` + `MQTT (Mosquitto / EMQX)` + `Node.js (WebSockets)`.

> **قاعدة السلامة الأساسية:** لا توجد أي أرقام سجل Modbus ثابتة أو مخترعة داخل السيرفر أو كود ESP32. كل العناوين ومعاملات التحويل تأتي حصراً من ملف Excel/CSV يرفعه المهندس بعد التحقق على جهاز حقيقي.

---

## 1. هيكلية قاعدة البيانات (Firestore + Runtime IIoT Registry)

### `brand_profiles/{profileId}`
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | `string` | المعرّف الفريد للملف |
| `brand` | `string` | الماركة (INVT, Veichi, Bedford, Frecon, SAJ, Jntech, WEG) |
| `model` | `string` | الموديل |
| `typeId` | `string` | نوع الجهاز (`pump_vfd`, `hybrid`, ...) |
| `commCard` | `object` | `{ status: 'builtin' \| 'separate' \| 'none', cardName, installed }` |
| `activeVersion` | `number \| null` | رقم النسخة المفعّلة |
| `versions` | `array` | إصدارات كشف الإكسل المرفوعة (تُدعم صيغة 9 أعمدة وصيغة 16 عموداً) |

### `devices/{deviceId}`
| الحقل | النوع | الوصف |
|---|---|---|
| `id` | `string` | المعرّف الفريد للجهاز |
| `projectId` | `string` | معرّف المشروع الفني |
| `siteName` | `string` | اسم الموقع |
| `brandProfileId` | `string` | مرتبط بـ `brand_profiles` |
| `gatewayId` | `string` | معرّف بوابة ESP32 في الموقع (مثال: `GW-4G-001`) |
| `slaveId` | `integer (1..32)` | عنوان الانفرتر على خط RS485 |
| `commCard` | `object` | حالة تركيب كرت الاتصال المنفصل (مثل `WEG`) |

### `fault_logs/{logId}`
سجل الأعطال والأوامر التشغيلية (`deviceId`, `projectId`, `timestamp`, `typeLabel`, `brandModel`, `faultCode`, `readingsSnapshot`).

---

## 2. صيغ ملفات Excel / CSV المدعومة

### الصيغة المختصرة (9 أعمدة)
`Brand, Model, Parameter_Name, Register_Address, Function_Code, Data_Type, Scale_Factor, Unit, Access`
- `Register_Address`: يقبل **Hex** (`0x2000` أو `2000H`) أو **Decimal** (`8192`).
- `Function_Code`: `03` (قراءة) أو `06` (كتابة).
- `Data_Type`: `Uint16` أو `Int16`.
- `Scale_Factor`: معامل القياس (مثال: `0.1` أو `0.01`).
  - عند القراءة: `القيمة الهندسية = SignedOrUnsigned(القيمة الخام) × Scale_Factor`
  - عند الكتابة: `القيمة الخام = round(القيمة المطلوبة ÷ Scale_Factor)`
- `Access`: `Read` أو `Write` أو `Read/Write`.

### الصيغة الكاملة (16 عموداً)
`brand, model, parameter_name, factory_name, unit, min_value, max_value, default_value, allowed_values, modbus_register, function_code, data_type, scaling, writable, verified_on_real_device, notes`

---

## 3. صيغ رسائل MQTT القياسية

### أ) السيرفر → البوابة: تهيئة العناوين (`pumps/{gateway_id}/config` — Retained)
```json
{
  "gateway_id": "GW-4G-001",
  "poll_interval_ms": 500,
  "updated_at": "2026-12-29T12:00:00.000Z",
  "inverters": [
    {
      "device_id": "dev_pump_1",
      "slave_id": 1,
      "brand": "INVT",
      "model": "GD100-PV",
      "registers": [
        { "name": "التردد", "addr": 0, "fc": "03", "dt": "UINT16", "scale": 0.01, "unit": "Hz", "writable": false }
      ]
    }
  ]
}
```
> ملاحظة: قيمة `addr` في المثال أعلاه صفرية للتوضيح الشكلي فقط — العنوان الحقيقي يُسحب من ملف الإكسل المعتمد.

### ب) البوابة → السيرفر: القراءات الخام المجمّعة (`pumps/{gateway_id}/data`)
```json
{
  "gateway_id": "GW-4G-001",
  "ts": 124560,
  "inverters": [
    {
      "slave_id": 1,
      "ok": true,
      "regs": { "0": 4500 }
    }
  ]
}
```

### ج) السيرفر → البوابة: أمر كتابة فوري (`pumps/{gateway_id}/cmd`)
```json
{
  "cmd_id": "cmd_a1b2c3d4e5f6",
  "gateway_id": "GW-4G-001",
  "slave_id": 1,
  "device_id": "dev_pump_1",
  "param": "ضبط التردد",
  "fc": "06",
  "addr": 0,
  "raw_value": 4500,
  "eng_value": 45,
  "unit": "Hz",
  "ts": "2026-12-29T12:01:00.000Z"
}
```

### د) البوابة → السيرفر: تأكيد التنفيذ (`pumps/{gateway_id}/ack`)
```json
{
  "cmd_id": "cmd_a1b2c3d4e5f6",
  "gateway_id": "GW-4G-001",
  "slave_id": 1,
  "ok": true,
  "addr": 0,
  "raw_value": 4500
}
```

### هـ) حالة البوابة عبر MQTT Last Will (`pumps/{gateway_id}/status` — Retained)
- عند الاتصال: `{"online":true,"status":"online"}`
- عند الانقطاع المفاجئ (LWT): `{"online":false,"status":"offline"}`

---

## 4. تشغيل وسيط MQTT والربط بالسيرفر
1. ثبّت وسيط `Mosquitto` أو `EMQX`.
2. أضف المتغيرات التالية في إعدادات البيئة (راجع `.env.example`):
   - `MQTT_BROKER_URL=mqtt://your-broker-host:1883`
   - `MQTT_USERNAME=...`
   - `MQTT_PASSWORD=...`
   - `IIOT_API_TOKEN=...` (اختياري لحماية نقاط الكتابة)
3. حدّث بيانات WiFi و MQTT و `GATEWAY_ID` داخل `gateway_example/esp32_mqtt_modbus_gateway.ino` وارفع الكود إلى ESP32.
