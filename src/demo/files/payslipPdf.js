// The demo payslip: a real, openable PDF built in the browser from the mock
// data. English documents use the built-in PDF font; Arabic documents embed
// Amiri (SIL Open Font License) and shape every line, so the letters join and
// read right to left. Every page carries a DEMO watermark and a footer that
// says the file is sample data.
import { moneyDisplay } from "../money.js";
import { writePdf, pdfBlob, PAGE } from "./pdf.js";

const MARGIN = 48;
const CONTENT = PAGE.width - MARGIN * 2;

const AR = {
  "Basic salary": "الراتب الأساسي",
  "Housing allowance": "بدل السكن",
  "Transport allowance": "بدل النقل",
  "Other allowance": "بدل آخر",
  Overtime: "ساعات إضافية",
  Bonus: "مكافأة",
  Absence: "غياب",
  "Unpaid leave": "إجازة غير مدفوعة",
  "Half days": "أنصاف أيام",
  "Late arrivals": "تأخيرات",
  "Not employed for the full month": "لم يكمل الشهر",
  "Sample tax (illustrative only)": "ضريبة تجريبية (للعرض فقط)",
  "Sample pension (illustrative only)": "معاش تجريبي (للعرض فقط)",
  "Absent, unpaid leave and half days": "الغياب والإجازة غير المدفوعة وأنصاف الأيام",
  Payslip: "قسيمة راتب",
  Earnings: "الاستحقاقات",
  Deductions: "الاستقطاعات",
  "Net pay": "صافي الراتب",
  Days: "الأيام",
  "Working days": "أيام العمل",
  "Eligible days": "الأيام المستحقة",
  Absent: "أيام الغياب",
  Unpaid: "غير مدفوعة",
  Half: "أنصاف أيام",
  Late: "تأخير",
  Gross: "الإجمالي",
  "Total deductions": "إجمالي الاستقطاعات",
  Month: "الشهر",
  "Pay date": "تاريخ الدفع",
  Department: "القسم",
  Employee: "الموظف",
  "Sample data": "بيانات نموذجية",
  "DEMO - SAMPLE DATA": "نسخة تجريبية - بيانات نموذجية",
  "Generated in the browser from fictional data. Not a payroll record and of no legal or tax effect.":
    "أُنشئت في المتصفح من بيانات خيالية. ليست سجلاً للرواتب ولا تترتب عليها أي آثار قانونية أو ضريبية.",
  "Deduction lines marked illustrative only are invented for this demo and do not follow any tax, pension or labour rule.":
    "الاستقطاعات المعلّمة بأنها للعرض فقط مختلقة لهذا العرض ولا تتبع أي قانون ضريبي أو تقاعدي أو عمالي.",
  "Page 1 of 1": "صفحة 1 من 1",
  None: "لا يوجد",
};

const L = (text, arabic) => (arabic ? AR[text] ?? text : text);

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const monthLabel = (month) => {
  const [year, number] = String(month).split("-").map(Number);
  return `${MONTHS[number - 1] ?? number} ${year}`;
};

export const payslipFileName = ({ region, payslip }) =>
  `demo-${region}-payslip-${payslip.snapshot?.employeeCode ?? payslip.employeeId}-${payslip.month}.pdf`;

const amount = (value, currency) =>
  `${String(currency).toUpperCase()} ${moneyDisplay(value, currency)}`;

// A row with the label on the reading edge and the amount on the other one.
const row = ({ y, label, value, arabic, strong = false, size = 10, color }) => {
  const operations = [];
  const labelColor = color ?? (strong ? [0.1, 0.12, 0.16] : [0.28, 0.31, 0.36]);
  if (arabic) {
    operations.push({
      type: "text",
      x: PAGE.width - MARGIN,
      y,
      size,
      text: label,
      align: "right",
      color: labelColor,
    });
    operations.push({
      type: "text",
      x: MARGIN,
      y,
      size,
      text: value,
      align: "left",
      color: labelColor,
    });
  } else {
    operations.push({
      type: "text",
      x: MARGIN,
      y,
      size,
      text: label,
      align: "left",
      color: labelColor,
    });
    operations.push({
      type: "text",
      x: PAGE.width - MARGIN,
      y,
      size,
      text: value,
      align: "right",
      color: labelColor,
    });
  }
  return operations;
};

export const buildPayslipPdf = ({
  payslip,
  company = {},
  region = "",
  language = "en",
  subtitle = "",
}) => {
  const arabic = language === "ar";
  const currency = payslip.currency || company.currency || "GBP";
  const operations = [];

  // Watermark first so every other mark sits on top of it.
  operations.push({
    type: "watermark",
    text: arabic ? "DEMO - SAMPLE DATA" : "DEMO - SAMPLE DATA",
    size: 40,
  });
  operations.push({
    type: "watermark",
    text: arabic ? "بيانات نموذجية" : "Sample data",
    size: 26,
    color: [0.8, 0.8, 0.83],
    offsetY: 52,
  });
  return finish({
    operations,
    arabic,
    payslip,
    company,
    currency,
    region,
    subtitle,
  });
};

// The watermark helper draws both lines at the same place; give the second one
// its own y by wrapping it as a rotated text operation inside the same matrix.
const finish = ({ operations, arabic, payslip, company, currency, region, subtitle }) => {
  const date = (value) => (value ? String(value).slice(0, 10) : "-");
  const snapshot = payslip.snapshot ?? {};
  const lines = payslip.lines ?? [];
  const earnings = lines.filter((line) => line.section === "earning");
  const deductions = lines.filter((line) => line.section === "deduction");
  const totalDeductions =
    Number(payslip.deductions ?? 0) + Number(payslip.tax ?? 0);

  const left = (text, y, size, color, align = "left", extra = {}) => ({
    type: "text",
    x: align === "right" ? PAGE.width - MARGIN : align === "center" ? PAGE.width / 2 : MARGIN,
    y,
    size,
    text,
    align,
    color,
    ...extra,
  });

  let y = 64;
  operations.push(left(String(company.name ?? ""), y, 13, [0.1, 0.12, 0.16]));
  operations.push(
    left(subtitle || [company.city, company.country].filter(Boolean).join(", "), y + 15, 9, [
      0.45, 0.48, 0.53,
    ])
  );
  operations.push(
    left(L("Payslip", arabic), y, 20, [0.12, 0.16, 0.4], "right")
  );
  operations.push(
    left(
      `${L("Month", arabic)}: ${monthLabel(payslip.month)}`,
      y + 16,
      9,
      [0.45, 0.48, 0.53],
      "right"
    )
  );

  // The sample-data badge, so the file itself never looks official.
  operations.push({
    type: "rect",
    x: arabic ? MARGIN : PAGE.width - MARGIN - 96,
    y: y + 26,
    width: 96,
    height: 18,
    color: [0.94, 0.95, 0.99],
  });
  operations.push({
    type: "text",
    x: arabic ? MARGIN + 48 : PAGE.width - MARGIN - 48,
    y: y + 39,
    size: 8,
    text: L("Sample data", arabic),
    align: "center",
    color: [0.2, 0.27, 0.6],
  });

  y += 56;
  operations.push({ type: "line", x1: MARGIN, y1: y, x2: PAGE.width - MARGIN, y2: y });
  y += 22;

  operations.push(left(snapshot.employeeName ?? "", y, 12, [0.1, 0.12, 0.16]));
  const meta = [
    `${L("Employee", arabic)}: ${snapshot.employeeCode ?? "-"}`,
    `${L("Department", arabic)}: ${snapshot.department ?? "-"}`,
    `${L("Pay date", arabic)}: ${date(payslip.payDate)}`,
  ];
  meta.forEach((text, index) => {
    operations.push(left(text, y + 14 + index * 12, 9, [0.45, 0.48, 0.53]));
  });

  y += 64;
  operations.push({ type: "line", x1: MARGIN, y1: y, x2: PAGE.width - MARGIN, y2: y });
  y += 22;

  operations.push(left(L("Earnings", arabic), y, 11, [0.12, 0.16, 0.4]));
  y += 18;
  for (const line of earnings) {
    operations.push(
      ...row({
        y,
        label: L(line.label || line.code, arabic),
        value: amount(line.amount, currency),
        arabic,
      })
    );
    y += 16;
  }
  operations.push(
    ...row({
      y,
      label: L("Gross", arabic),
      value: amount(payslip.gross, currency),
      arabic,
      strong: true,
    })
  );
  y += 22;
  operations.push({ type: "line", x1: MARGIN, y1: y, x2: PAGE.width - MARGIN, y2: y });
  y += 20;

  operations.push(left(L("Deductions", arabic), y, 11, [0.12, 0.16, 0.4]));
  y += 18;
  if (deductions.length === 0) {
    operations.push(left(L("None", arabic), y, 10, [0.45, 0.48, 0.53]));
    y += 16;
  }
  for (const line of deductions) {
    operations.push(
      ...row({
        y,
        label: L(line.label || line.code, arabic),
        value: amount(line.amount, currency),
        arabic,
      })
    );
    y += 16;
  }
  operations.push(
    ...row({
      y,
      label: L("Total deductions", arabic),
      value: amount(totalDeductions, currency),
      arabic,
      strong: true,
    })
  );

  y += 26;
  operations.push({
    type: "rect",
    x: MARGIN,
    y,
    width: CONTENT,
    height: 46,
    color: [0.93, 0.95, 1],
  });
  operations.push(
    left(L("Net pay", arabic), y + 17, 9, [0.35, 0.39, 0.47], arabic ? "right" : "left")
  );
  operations.push(
    left(
      amount(payslip.netPay, currency),
      y + 34,
      15,
      [0.1, 0.16, 0.45],
      arabic ? "left" : "right"
    )
  );

  y += 74;
  operations.push(left(L("Days", arabic), y, 11, [0.12, 0.16, 0.4]));
  y += 18;
  const days = [
    [L("Working days", arabic), String(payslip.workingDays ?? 0)],
    [L("Eligible days", arabic), String(payslip.eligibleDays ?? 0)],
    [L("Absent", arabic), String(payslip.absentDays ?? 0)],
    [L("Unpaid", arabic), String(payslip.unpaidDays ?? 0)],
    [L("Half", arabic), String(payslip.halfDays ?? 0)],
    [L("Late", arabic), String(payslip.lateDays ?? 0)],
  ];
  const column = Math.ceil(days.length / 2);
  days.forEach(([label, value], index) => {
    const columnIndex = Math.floor(index / column);
    const rowIndex = index % column;
    const x = MARGIN + columnIndex * (CONTENT / 2);
    const text = `${label}: ${value}`;
    operations.push({
      type: "text",
      x: arabic ? x + CONTENT / 2 - 8 : x,
      y: y + rowIndex * 14,
      size: 9,
      text,
      align: arabic ? "right" : "left",
      color: [0.3, 0.33, 0.38],
    });
  });

  y += column * 14 + 24;
  operations.push({ type: "line", x1: MARGIN, y1: y, x2: PAGE.width - MARGIN, y2: y });
  y += 16;
  const footer =
    "DEMO - SAMPLE DATA. Generated in the browser from fictional data. Not a payroll record and of no legal or tax effect.";
  operations.push({
    type: "text",
    x: arabic ? PAGE.width - MARGIN : MARGIN,
    y,
    size: 8,
    text: arabic ? AR[footer] : footer,
    align: arabic ? "right" : "left",
    color: [0.45, 0.48, 0.53],
  });
  if (region === "west") {
    const illustrative =
      "Deduction lines marked illustrative only are invented for this demo and do not follow any tax, pension or labour rule.";
    operations.push({
      type: "text",
      x: arabic ? PAGE.width - MARGIN : MARGIN,
      y: y + 12,
      size: 8,
      text: arabic ? AR[illustrative] : illustrative,
      align: arabic ? "right" : "left",
      color: [0.45, 0.48, 0.53],
    });
  }
  operations.push({
    type: "text",
    x: PAGE.width - MARGIN,
    y: y + 30,
    size: 8,
    text: L("Page 1 of 1", arabic),
    align: "right",
    color: [0.55, 0.58, 0.62],
  });

  const bytes = writePdf({ pages: [{ operations }], arabic });
  return {
    blob: pdfBlob(bytes),
    filename: payslipFileName({ region, payslip }),
    bytes,
  };
};


