/* EN / PM Checklist - Horizontal Mill.pdf (14 pages).
   One form per functional location. The float switches on pages 7 and 9
   continue HOM-011 and HOM-012. The last two rows of ITTE011001 are blank. */
const pmHorizontalMill = (() => {
  const contacts = [
    ["ตรวจสอบหน้าสัมผัสทางไฟฟ้า", "สะอาด ไม่มีสิ่งอุดตัน"],
    ["ตรวจสอบหน้าสัมผัสเซนเซอร์", "สะอาด ไม่มีสิ่งอุดตัน"],
    ["ตรวจสอบความแน่นของขั้วสายสัญญาณ", "ไม่หลวมคลอน"]
  ];
  const switchChecks = (kind, unit) => [
    ...contacts,
    [`ตรวจสอบค่า Setpoint เดิมของ ${kind} Switch`, "จดบันทึก Setpoint ที่อ่านได้"],
    [`ปรับ Setpoint = 0 ${unit} และ Start เครื่องจักร`, "เครื่องจักรไม่ทำงาน"],
    ["คืน Setpoint เดิมและ Start เครื่อง", "เครื่องจักรทำงาน"]
  ];
  const pressure = switchChecks("Pressure", "bar");
  const temperature = switchChecks("Temp", "degC");
  const thermocouple = [
    ...contacts,
    ["เดินเครื่องจักรและดูค่า Temperature ผ่าน Meter", "แสดงค่าอุณหภูมิห้อง"]
  ];
  const float = [
    contacts[1],
    ["ขยับลูกลอยไป-กลับจนสุดขอบเขตการเคลื่อนที่", "เคลื่อนที่ได้ตามแกน ไม่ติดขัด"],
    ["ขยับลูกลอยไปด้านล่างสุดตำแหน่งใน Low Low", "มีเสียงการกดของสวิทช์"],
    contacts[2],
    ["ตรวจสอบความแน่นของข้อต่อของเซ็นเซอร์", "ไม่หลวมคลอน"],
    ["เดินเครื่องจักรและขยับลูกลอยไปยังตำแหน่ง LL", "เครื่องจักรไม่ทำงาน"]
  ];
  function section(eq, desc, rows) {
    return {eq, desc, tasks: rows.map(([n,s], i) => ({i:i+1, n, s, p:"6M"}))};
  }
  const pressureSwitch = (eq, desc = "Pressure Indicator/Switch") => section(eq, desc, pressure);
  const tempSwitch = eq => section(eq, "Temperature Indicator/Switch", temperature);
  const floatSwitch = () => section("*Float Swi", "Float Level Switch", float);

  // Keep the full location as the result key, independent of sidebar labels.
  // The original section order determines S1, S2, ... in the V51 form model.
  const forms = new Map();
  function mill(code, description, ...sections) {
    const location = "T-M-01-02-" + code;
    forms.set(location, {id:location, code, location, description, sections});
  }
  mill("HOM-001", "ENG02001/BHM20-1 Horizontal Mill (SOS)",
    pressureSwitch("*Pressure"), tempSwitch("*Temp Swit"), floatSwitch());
  mill("HOM-007", "ENG05006/BHM50-1 Horizontal Mill (081)",
    pressureSwitch("IPGI011021"), tempSwitch("ITGI011013"), floatSwitch());
  mill("HOM-008", "ENG05008/BHM50-2 Horizontal Mill (040)",
    pressureSwitch("IPGI011023"), tempSwitch("*Temp Swit"), floatSwitch());
  mill("HOM-009", "ENG05009/BHM50-3 Horizontal Mill (030)",
    pressureSwitch("IPGI011024"), tempSwitch("ITGI011015"),
    section("ITTE011001", "Temp Thermocouple E.", thermocouple));
  mill("HOM-010", "ENG05007/BHM50-4 Horizontal Mill (555)",
    pressureSwitch("IPGI011025", "Pressure Gauge/Switch"), tempSwitch("ITGI011016"), floatSwitch());
  mill("HOM-011", "ENG05010/BHM50-5 Horizontal Mill (RPP)",
    pressureSwitch("IPGI011026"), tempSwitch("ITGI011017"), tempSwitch("ITGI011018"),
    tempSwitch("ITGI011019"), floatSwitch());
  mill("HOM-012", "ENG05004/BHM50-9 Horizontal Mill (888)",
    pressureSwitch("IPGI011027"), tempSwitch("ITGI011020"), tempSwitch("ITGI011021"),
    tempSwitch("ITGI011022"), floatSwitch());
  mill("HOM-013", "ENG05005/BHM50-7 Horizontal Mill (080)",
    pressureSwitch("IPGI011028"), tempSwitch("ITGI011023"), tempSwitch("ITGI011024"),
    tempSwitch("ITGI011025"));
  mill("HOM-014", "ENG05015/BHM50-15 Horizontal Mill (AFL)",
    pressureSwitch("IPGI011029"), tempSwitch("ITGI011026"), floatSwitch());
  mill("HOM-015", "ENG05011/BHM50-6 H.Mill (062,075,761)",
    pressureSwitch("IPGI011030"), tempSwitch("ITGI011027"));
  mill("HOM-016", "ENG05001/BHM50-10 Horizontal Mill (000)",
    pressureSwitch("IPGI011031"), tempSwitch("ITGI011028"), floatSwitch());
  mill("HOM-017", "ENG05003/BHM50-11 Horizontal Mill (EEN)",
    pressureSwitch("*Pressure"), tempSwitch("*Temp Swit"), floatSwitch());

  // Use an existing department's actual ID (including its icons and sort order).
  const defaultDept = {id:"en", name:"EN"};
  function departmentFor(depts) {
    const normalize = d => d.name.toLowerCase().replace(/[\s()\-\/]+/g, "");
    return depts.find(d => normalize(d) === "en") ||
      depts.find(d => ["enamel", "enenamel", "enamelen"].includes(normalize(d))) || defaultDept;
  }
  return {forms, defaultDept, departmentFor, groupId:"horizontal_mill", groupName:"Horizontal Mill"};
})();
