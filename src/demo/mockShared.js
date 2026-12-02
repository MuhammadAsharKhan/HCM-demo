// Everything the demo mock needs to answer a request: reading the stored data,
// shaping responses the way the serializers on the server do, and the friendly
// "this is the demo version" answer for features only the full product has.
import { getDemoDb, getDemoSession, saveDemoDb, setDemoSession } from "./store.js";
import { unavailableMessage } from "./unavailable.js";

export const DEMO_UNSUPPORTED_CODE = "DEMO_UNSUPPORTED";

class DemoHttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.body = { success: false, message, ...extra };
  }
}

export const badRequest = (message, errors) =>
  new DemoHttpError(400, message, errors ? { errors } : {});
export const unauthorized = () =>
  new DemoHttpError(401, "The demo session ended. Sign in again.");
export const forbidden = (message = "This demo role does not have permission for that.") =>
  new DemoHttpError(403, message);
export const notFound = (message = "That record is not in the demo data.") =>
  new DemoHttpError(404, message);
export const conflict = (message) => new DemoHttpError(409, message);

// The one answer for email, file upload, PDF, camera and AI features. Each
// route names its feature, so the sentence says what the full product does
// there; it is already in the page's language and never reads like a crash.
export const notAvailable = (feature = "") => {
  throw new DemoHttpError(400, unavailableMessage(feature), {
    code: DEMO_UNSUPPORTED_CODE,
    feature,
  });
};

export const clone = (value) =>
  typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

export const ok = (data) => ({ success: true, data: clone(data) });

export const nowIso = () => new Date().toISOString();
export const todayIso = () => new Date().toISOString().slice(0, 10);

export const pad = (value) => String(value).padStart(2, "0");
export const monthOf = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;

export const addDays = (date, days) => {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

export const startOfDayUtc = (date) =>
  new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

export const atMinutes = (date, minutes) => {
  const next = new Date(date.getTime());
  next.setUTCHours(0, 0, 0, 0);
  next.setUTCMinutes(minutes);
  return next.toISOString();
};

export const paginate = (items, params = {}) => {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(200, Number(params.limit) || 20));
  const total = items.length;
  return {
    slice: items.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

export const db = () => getDemoDb();
export const save = () => saveDemoDb();
export const session = () => getDemoSession();
export const signInRole = (role) => setDemoSession(role);

export const userById = (id) => db().users.find((user) => user.id === id);
export const employeeById = (id) => db().employees.find((item) => item.id === id);
export const employeeByUserId = (userId) => {
  const user = userById(userId);
  return user?.employeeId ? employeeById(user.employeeId) : null;
};

export const viewer = () => {
  const stored = session();
  const user = stored?.role
    ? db().users.find((item) => item.role === stored.role)
    : null;
  return user || null;
};

export const requireUser = () => {
  const user = viewer();
  if (!user) throw unauthorized();
  return user;
};

export const requireRole = (roles) => {
  const user = requireUser();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
};

export const departmentName = (departmentId) =>
  db().departments.find((item) => item.id === departmentId)?.name ?? "";

export const designationName = (designationId) =>
  db().designations.find((item) => item.id === designationId)?.name ?? "";

export const leaveTypeByCode = (code) =>
  db().leaveTypes.find((item) => item.code === code) ?? null;

export const employeeLabel = (employee) =>
  employee ? { name: employee.name } : null;

// Mirrors server/src/serializers/employee.js so the demo pages get the same
// shapes (and the same role-based omissions) as the real API.
const nationalIdFor = (employee, mask) => {
  const value = String(employee.nationalId ?? "").trim();
  if (!value) return "";
  if (!mask) return value;
  const visible = value.length > 4 ? value.slice(-4) : "";
  return `••••${visible ? ` ${visible}` : ""}`;
};

export const serializeEmployeeForRole = (role, employee, viewerId, options = {}) => {
  const site = db().sites?.find((item) => item.id === employee.siteId) ?? null;
  const base = {
    id: employee.id,
    code: employee.code,
    name: employee.name,
    department: employee.department,
    designation: employee.designation,
    siteId: employee.siteId ?? null,
    site: site?.name ?? "",
    joinDate: employee.joinDate,
    exitDate: employee.exitDate ?? null,
    status: employee.status,
    erasedAt: null,
    timezone: employee.timezone ?? null,
    workScheduleId: employee.workScheduleId ?? null,
    holidayCalendarId: employee.holidayCalendarId ?? null,
    createdAt: employee.createdAt,
    updatedAt: employee.updatedAt ?? employee.createdAt,
    email: employee.email,
    phone: employee.phone ?? "",
    address: employee.address ?? "",
    addressLine1: employee.addressLine1 ?? "",
    addressLine2: employee.addressLine2 ?? "",
    region: employee.region ?? "",
    postalCode: employee.postalCode ?? "",
    gender: employee.gender ?? null,
    dateOfBirth: employee.dateOfBirth ?? null,
  };

  const withNationalId = {
    ...base,
    nationalId: nationalIdFor(employee, options.maskNationalId === true),
  };

  if (role === "employee") return base;
  if (role === "hr") {
    const isOwn = viewerId && viewerId === employee.id;
    return isOwn
      ? withNationalId
      : {
          ...withNationalId,
          basicSalary: Number(employee.basicSalary ?? 0),
          hraPercent: Number(employee.hraPercent ?? 0),
          medicalPercent: Number(employee.medicalPercent ?? 0),
        };
  }
  if (role === "admin" && options.includeSalary) {
    return {
      ...withNationalId,
      basicSalary: Number(employee.basicSalary ?? 0),
      hraPercent: Number(employee.hraPercent ?? 0),
      medicalPercent: Number(employee.medicalPercent ?? 0),
    };
  }
  if (role === "admin") return withNationalId;
  return { id: employee.id, name: employee.name, department: employee.department };
};

export const activeEmployees = () =>
  db().employees.filter((employee) => employee.status === "active");
