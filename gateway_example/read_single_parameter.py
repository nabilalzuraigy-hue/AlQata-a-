"""
مثال واحد فقط لقراءة بارامتر واحد عبر RS485 Modbus RTU من الكشف المرفوع من المهندس.
لا توجد أي أرقام Modbus ثابتة أو مخترعة في هذا الملف.

تحديث المعادلة لتطابق المعيار الموحّد:
  - القراءة: القيمة الهندسية = SignedOrUnsigned(القيمة الخام) * Scale_Factor
  - الكتابة: القيمة الخام = round(القيمة المستهدفة / Scale_Factor)
"""

import json


def parse_register_address(raw_addr) -> int:
    text = str(raw_addr).strip()
    if text.lower().startswith("0x"):
        return int(text[2:], 16)
    if text.lower().endswith("h"):
        return int(text[:-1], 16)
    return int(text, 10)


def decode_raw_value(raw_value: int, data_type: str, scale_factor: float) -> float:
    u16 = raw_value & 0xFFFF
    if str(data_type).strip().upper() in ("INT16", "S16", "SIGNED16") and u16 > 32767:
        signed_val = u16 - 65536
    else:
        signed_val = u16
    return round(signed_val * scale_factor, 6)


def read_one_parameter_from_uploaded_profile(profile_json_path: str, target_parameter_name: str, modbus_client):
    # قراءة ملف تعريف ماركة هذا الجهاز فقط (لا تقرأ البوابة ملفات ماركات أخرى)
    with open(profile_json_path, "r", encoding="utf-8") as f:
        brand_profile = json.load(f)

    param = next(
        (
            row
            for row in brand_profile.get("parameters", [])
            if (row.get("parameter_name") or row.get("Parameter_Name")) == target_parameter_name
        ),
        None,
    )
    if param is None:
        raise ValueError(f"البارامتر غير موجود في كشف الماركة المرفوع: {target_parameter_name}")

    # رقم الريجستر يأتي من كشف المهندس بعد التحقق على جهاز حقيقي (Hex أو Decimal)
    register_address = parse_register_address(param.get("modbus_register") or param.get("Register_Address"))
    scale_factor = float(param.get("scaling") or param.get("Scale_Factor") or 1)
    data_type = param.get("data_type") or param.get("Data_Type") or "UINT16"

    # إذا انقطع الاتصال بالسحابة يبقى الانفرتر شغالاً محلياً ولا يتوقف
    response = modbus_client.read_holding_registers(address=register_address, count=1)
    if response.isError():
        return None

    return decode_raw_value(response.registers[0], data_type, scale_factor)
