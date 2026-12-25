"""
مثال واحد فقط لقراءة بارامتر واحد عبر RS485 Modbus RTU من الكشف المرفوع من المهندس.
لا توجد أي أرقام Modbus ثابتة أو مخترعة في هذا الملف.
"""

import json


def read_one_parameter_from_uploaded_profile(profile_json_path: str, target_parameter_name: str, modbus_client):
    # قراءة ملف تعريف ماركة هذا الجهاز فقط (لا تقرأ البوابة ملفات ماركات أخرى)
    with open(profile_json_path, "r", encoding="utf-8") as f:
        brand_profile = json.load(f)

    param = next(
        (row for row in brand_profile.get("parameters", []) if row.get("parameter_name") == target_parameter_name),
        None,
    )
    if param is None:
        raise ValueError(f"البارامتر غير موجود في كشف الماركة المرفوع: {target_parameter_name}")

    # رقم الريجستر يأتي من كشف المهندس بعد التحقق على جهاز حقيقي
    register_address = int(param["modbus_register"])
    scaling = float(param.get("scaling") or 1)

    # إذا انقطع الاتصال بالسحابة يبقى الانفرتر شغالاً محلياً ولا يتوقف
    response = modbus_client.read_holding_registers(address=register_address, count=1)
    if response.isError():
        return None

    return response.registers[0] / scaling
