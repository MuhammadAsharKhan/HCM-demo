// The two invented companies behind the demo. Everything that differs between
// the regions lives here: people's names, money, the working week, holidays,
// payroll rules and the copy of announcements. The seed turns one profile into a
// complete sample database in the browser.
import { DEMO_REGION_COMPANIES } from "./demoMode.js";

const westNames = {
  firstNames: [
    "Eleanor", "James", "Priya", "Tom", "Grace", "Daniel", "Sophie", "Michael",
    "Amelia", "Jack", "Olivia", "Ben", "Charlotte", "Harry", "Isla", "Sam",
    "Freya", "Oliver", "Alice", "George", "Hannah", "Lewis", "Erin", "Nathan",
    "Ruby", "Callum", "Zoe", "Adam", "Lucy", "Ryan", "Megan", "Ethan",
    "Clara", "Josh", "Nina", "Sean", "Beth", "Marcus", "Katie", "Liam",
  ],
  lastNames: [
    "Whitfield", "Bennett", "Sharma", "Hughes", "Turner", "Clarke", "Morgan",
    "Foster", "Reid", "Palmer", "Doyle", "Grant", "Ellis", "Watson", "Baxter",
    "Nash", "Hart", "Coleman", "Frost", "Barker", "Lawson", "Marsh", "Pearce",
    "Hayes", "Brooks", "Dixon", "Webb", "Knight", "Osborne", "Chambers",
    "Reeves", "Barlow", "Holloway", "Sinclair", "Mercer", "Ashby", "Crawford",
    "Dalton", "Pritchard", "Sutton",
  ],
};

// A fictional Gulf cleaning and facilities workforce: Arab, South Asian,
// Filipino and African names, all invented. No name belongs to a real person.
const gulfNames = {
  firstNames: [
    "Ahmed", "Fatima", "Rashid", "Aisha", "Omar", "Mariam", "Khalid", "Noor",
    "Yousef", "Layla", "Tariq", "Salma", "Faisal", "Hana", "Ibrahim", "Rania",
    "Zaid", "Amira", "Hassan", "Farah", "Sami", "Reem", "Adel", "Yara",
    "Mahmoud", "Nadia", "Bilal", "Huda", "Waleed", "Sana", "Rami", "Jana",
    "Anas", "Maya", "Tamer", "Rasha", "Fadi", "Leen", "Jamal", "Arjun",
    "Priya", "Rohan", "Meera", "Jomar", "Maricel", "Rodel", "Grace", "Chinedu",
    "Amara", "Kwame", "Amina", "Sunita", "Deepak", "Nadia", "Emeka", "Ayisha",
  ],
  lastNames: [
    "Haddad", "Nassar", "Al-Sayed", "Mansour", "Darwish", "Khalil", "Aziz",
    "Barakat", "Saleh", "Rashid", "Hamdan", "Odeh", "Fares", "Sabbagh", "Najjar",
    "Amin", "Taha", "Younes", "Zayed", "Halabi", "Sultan", "Habib", "Qasem",
    "Shami", "Bakri", "Nader", "Rizk", "Zaher", "Abadi", "Jaber", "Maloof",
    "Nasser", "Kanaan", "Rahhal", "Sayegh", "Kaddoura", "Mourad", "Hijazi",
    "Sharma", "Patel", "Kumar", "Reyes", "Santos", "Dela Cruz", "Mensah",
    "Okafor", "Mwangi", "Diallo", "Chidiac",
  ],
};

export const DEMO_PROFILES = {
  west: {
    id: "west",
    label: "West (London)",
    domain: "aldgate-finch.demo",
    company: {
      name: DEMO_REGION_COMPANIES.west,
      slug: "aldgate-finch-demo",
      nationalIdLabel: "National Insurance number",
      country: "GB",
      // Both regions start in the demo's base currency. The region still sets
      // the company, people, weekend and the rest of the sample data.
      currency: "USD",
      currencyDisplay: "code",
      locale: "en-GB",
      dateFormatPreference: "dmy",
      timeFormat: "24h",
      timezone: "Europe/London",
      weekStartsOn: 1,
      fiscalYearStartMonth: 4,
      payDay: 25,
      weekendDays: [6, 0],
    },
    office: {
      lat: 51.5142,
      lng: -0.0782,
      addressLine1: (index) => `${10 + index} Fenchurch Avenue`,
      addressLine2: (index) => (index % 2 === 0 ? "Floor 3" : "Floor 5"),
      city: "London",
      postalCode: (index) => ["EC3M 5AD", "EC2M 4AA", "E1 7AA", "EC4R 2YA"][index % 4],
      address: (index) => `${10 + index} Fenchurch Avenue, London`,
      // 07700 900000 to 900999 is a reserved place: no real number.
      phone: (index) =>
        `+44 7700 900${String(100 + (index % 900))}`,
      nationalId: (index) =>
        `QQ ${String(10 + index).padStart(2, "0")} ${20 + index} ${30 + index} C`,
    },
    schedule: {
      name: "Standard week",
      description: "Monday to Friday, 09:00 to 17:00.",
    },
    holidayCalendar: { id: "cal-uk", name: "United Kingdom" },
    holidays: [
      { month: 1, day: 1, name: "New Year's Day" },
      { month: 4, day: 3, name: "Good Friday" },
      { month: 4, day: 6, name: "Easter Monday" },
      { month: 5, day: 4, name: "Early May bank holiday" },
      { month: 5, day: 25, name: "Spring bank holiday" },
      { month: 8, day: 31, name: "Summer bank holiday" },
      { month: 12, day: 25, name: "Christmas Day" },
      { month: 12, day: 28, name: "Boxing Day (substitute)" },
    ],
    names: westNames,
    sites: [
      { id: "site-head-office", name: "Head Office", city: "London", area: "Fenchurch Avenue", lat: 51.5142, lng: -0.0782, kind: "Office" },
      { id: "site-warehouse", name: "Warehouse", city: "London", area: "Beckton", lat: 51.5155, lng: 0.0551, kind: "Warehouse" },
      { id: "site-remote", name: "Remote Team", city: "Manchester", area: "Remote", lat: 53.4808, lng: -2.2426, kind: "Remote" },
    ],
    shifts: [
      { id: "shift-day", name: "Day", start: "09:00", end: "17:00", breakMinutes: 60, crossesMidnight: false },
    ],
    staffing: {
      sites: Array.from({ length: 40 }, (_, index) =>
        ["site-head-office", "site-warehouse", "site-remote"][index % 3]
      ),
      shifts: Array.from({ length: 40 }, (_, index) =>
        index < 8 ? "shift-day" : null
      ),
      newJoiners: [
        { index: 3, joinedDaysAgo: 14 },
        { index: 16, joinedDaysAgo: 22 },
      ],
    },
    adminName: "Eleanor Whitfield",
    salaries: {
      // USD-sized monthly salaries. Changing the company currency relabels
      // these amounts; it never converts them.
      "des-eng-lead": 9200,
      "des-eng": 6800,
      "des-qa": 5000,
      "des-hr": 4800,
      "des-recruiter": 4400,
      "des-accountant": 5200,
      "des-analyst": 5100,
      "des-ae": 5600,
      "des-ops": 4200,
      "des-procurement": 4400,
    },
    salaryVariance: 500,
    // The West company keeps its shorter EMP-01 style code.
    employeeCodeDigits: 2,
    payroll: {
      presetCode: "west-sample",
      presetName: "West sample rules (illustrative)",
      presets: [
        { code: "west-sample", name: "West sample rules (illustrative)" },
        { code: "west-flat", name: "Flat sample deduction" },
      ],
      // The two deduction lines below are invented for the demo. They are
      // labelled "illustrative only" everywhere they appear and are not a
      // calculation under any country's tax or pension rules.
      taxTables: [],
      employeePercentages: { hra: 0, medical: 0 },
      components: [
        {
          code: "basic",
          label: "Basic salary",
          kind: "earning",
          calculation: "percentOfBasic",
          rate: 100,
          salaryField: true,
          taxable: true,
          displayOrder: 1,
        },
        {
          code: "sample_tax",
          label: "Sample tax (illustrative only)",
          kind: "deduction",
          calculation: "percentOfGross",
          rate: 18,
          isTax: true,
          taxable: false,
          displayOrder: 10,
        },
        {
          code: "sample_pension",
          label: "Sample pension (illustrative only)",
          kind: "deduction",
          calculation: "percentOfBasic",
          rate: 5,
          taxable: false,
          displayOrder: 11,
        },
      ],
    },
    announcements: [
      {
        title: "Annual offsite: 3–4 December",
        body: "Two days in Brighton for the whole team. Travel and rooms are covered; please confirm attendance with People by 24 November.",
      },
      {
        title: "Payroll cut-off moves to the 20th this month",
        body: "Approved leave and corrections must be in by 20 November for this month's run.",
      },
      {
        title: "New leave policy for parental leave",
        body: "Parental leave is now ten working days for all parents, with an attachment required for the request.",
      },
      {
        title: "Welcome our three new joiners",
        body: "Say hello to the new engineers and the new operations officer who started this month.",
      },
      {
        title: "Security: phishing drill next week",
        body: "We will send a test email next Tuesday. Report anything suspicious with the report button instead of replying.",
      },
    ],
    notifications: [
      ["leave", "Leave request needs a decision", "Priya Sharma asked for annual leave.", "/leave/requests"],
      ["payroll", "Payroll finalized", "This month's payroll run is finalized.", "/payroll"],
      ["attendance", "Missing check-out", "Three people did not check out yesterday.", "/attendance"],
      ["announcement", "New announcement", "Annual offsite: 3–4 December", "/announcements"],
      ["meeting", "Meeting starts soon", "Weekly leadership sync starts in 15 minutes.", "/meetings"],
      ["leave", "Leave approved", "Your annual leave request was approved.", "/me/leave"],
    ],
    leaveReasons: [
      "Family trip",
      "Flu, doctor's note attached",
      "Flat move",
      "Annual leave — flights booked",
      "Extended leave visiting family",
      "Wedding in Edinburgh",
      "Migraine",
      "Short notice, sprint demo day",
      "Newborn",
      "Plans changed",
      "Long weekend",
      "Dental appointment",
      "School event",
      "Holiday",
    ],
    support: {
      email: "support@aldgate-finch.demo",
      phone: "+44 20 7946 0100",
      escalationContact: "Eleanor Whitfield",
      hoursStart: "09:00",
      hoursEnd: "17:30",
      workDays: [1, 2, 3, 4, 5],
      payrollWindowStartDay: 18,
      payrollWindowEndDay: 25,
    },
  },

  gulf: {
    id: "gulf",
    label: "Gulf (Dubai)",
    domain: "demo.test",
    company: {
      name: DEMO_REGION_COMPANIES.gulf,
      slug: "demo-facilities",
      nationalIdLabel: "Emirates ID",
      country: "AE",
      currency: "AED",
      currencyDisplay: "code",
      locale: "en-AE",
      dateFormatPreference: "dmy",
      timeFormat: "24h",
      timezone: "Asia/Dubai",
      weekStartsOn: 1,
      fiscalYearStartMonth: 1,
      payDay: 28,
      weekendDays: [0, 6],
    },
    office: {
      lat: 25.0805,
      lng: 55.1403,
      addressLine1: (index) => `${10 + index} Marina Walk`,
      addressLine2: (index) => (index % 2 === 0 ? "Tower B" : "Tower A"),
      city: "Dubai",
      postalCode: () => "00000",
      address: (index) => `${10 + index} Marina Walk, Dubai`,
      // +971 50 555 01xx is a reserved demo range: no real number.
      phone: (index) => `+971 50 555 01${String(index % 100).padStart(2, "0")}`,
      nationalId: (index) => `784-198${8 + (index % 3)}-${1000000 + index * 137}`,
    },
    schedule: {
      name: "Site week",
      description: "Monday to Friday, with morning, evening and night site shifts.",
    },
    holidayCalendar: { id: "cal-uae", name: "United Arab Emirates" },
    holidays: [
      { month: 1, day: 1, name: "New Year's Day" },
      { month: 3, day: 20, name: "Eid al-Fitr (observed)" },
      { month: 5, day: 27, name: "Eid al-Adha (observed)" },
      { month: 12, day: 2, name: "National Day" },
      { month: 12, day: 3, name: "National Day (second day)" },
    ],
    names: gulfNames,
    adminName: "Rana Haddad",
    salaries: {
      // Realistic AED monthly salaries for the fictional cleaning company: a
      // cleaner's basic is about 950 to 1,500 with a 25% housing allowance,
      // and a supervisor is about 3,000 to 6,000.
      "des-ops-manager": 6000,
      "des-site-supervisor": 4200,
      "des-supervisor": 3600,
      "des-office-admin": 3800,
      "des-hr-coord": 3400,
      "des-cleaner": 950,
      "des-driver": 2600,
      "des-technician": 3000,
    },
    // The site and shift structure, the workforce plan and the fictional
    // sites. The seed reads these, so the data and the screens agree.
    structure: {
      departments: [
        {
          id: "dept-cleaning",
          name: "Cleaning Operations",
          description: "Cleaning teams on every site.",
        },
        {
          id: "dept-transport",
          name: "Transport",
          description: "Drivers and vehicles.",
        },
        {
          id: "dept-maintenance",
          name: "Maintenance",
          description: "Technicians and building upkeep.",
        },
        {
          id: "dept-admin",
          name: "Administration",
          description: "Office, HR and site administration.",
        },
      ],
      designations: [
        { id: "des-ops-manager", name: "Operations Manager", departmentId: "dept-cleaning" },
        { id: "des-site-supervisor", name: "Site Supervisor", departmentId: "dept-cleaning" },
        { id: "des-supervisor", name: "Cleaning Supervisor", departmentId: "dept-cleaning" },
        { id: "des-cleaner", name: "Cleaner", departmentId: "dept-cleaning" },
        { id: "des-driver", name: "Driver", departmentId: "dept-transport" },
        { id: "des-technician", name: "Technician", departmentId: "dept-maintenance" },
        { id: "des-office-admin", name: "Office Administrator", departmentId: "dept-admin" },
        { id: "des-hr-coord", name: "HR Coordinator", departmentId: "dept-admin" },
      ],
    },
    sites: [
      { id: "site-tower", name: "Dubai Office Tower 1", city: "Dubai", area: "Business Bay", lat: 25.1875, lng: 55.262, kind: "Office tower" },
      { id: "site-compound", name: "Dubai Residential Compound", city: "Dubai", area: "Al Barsha", lat: 25.1088, lng: 55.2002, kind: "Residential compound" },
      { id: "site-warehouse", name: "Sharjah Warehouse", city: "Sharjah", area: "Industrial Area 12", lat: 25.3176, lng: 55.4033, kind: "Warehouse" },
      { id: "site-mall", name: "Ajman Shopping Mall", city: "Ajman", area: "Al Rashidiya", lat: 25.4052, lng: 55.5136, kind: "Shopping mall" },
      { id: "site-clinic", name: "Abu Dhabi Clinic", city: "Abu Dhabi", area: "Al Mushrif", lat: 24.4539, lng: 54.3773, kind: "Clinic" },
    ],
    shifts: [
      { id: "shift-morning", name: "Morning", start: "06:00", end: "14:00", breakMinutes: 60, crossesMidnight: false },
      { id: "shift-evening", name: "Evening", start: "14:00", end: "22:00", breakMinutes: 60, crossesMidnight: false },
      { id: "shift-night", name: "Night", start: "22:00", end: "06:00", breakMinutes: 60, crossesMidnight: true },
    ],
    // 45 people: 8 supervisors and office staff, 30 cleaners, 4 drivers and
    // 3 technicians. Index 8 is the employee demo login (a cleaner), and
    // index 7 is the HR login.
    staffing: {
      hrIndex: 7,
      employeeIndex: 8,
      positions: [
        "des-ops-manager",
        "des-site-supervisor", "des-site-supervisor", "des-site-supervisor",
        "des-supervisor", "des-supervisor",
        "des-office-admin", "des-hr-coord",
        ...Array.from({ length: 30 }, () => "des-cleaner"),
        ...Array.from({ length: 4 }, () => "des-driver"),
        ...Array.from({ length: 3 }, () => "des-technician"),
      ],
      sites: [
        "site-tower", "site-warehouse", "site-mall", "site-clinic", "site-tower",
        "site-compound", "site-tower", "site-tower",
        // The first cleaner (the employee demo login) works nights at the
        // mall; the rest rotate across the five sites.
        "site-mall",
        ...Array.from({ length: 29 }, (_, index) =>
          ["site-tower", "site-compound", "site-warehouse", "site-mall", "site-clinic"][index % 5]
        ),
        "site-compound", "site-tower", "site-warehouse", "site-mall",
        "site-tower", "site-clinic", "site-warehouse",
      ],
      shifts: [
        "shift-morning", "shift-morning", "shift-morning", "shift-morning", "shift-morning",
        "shift-morning", "shift-morning", "shift-morning",
        // Cleaners: the mall and the clinic cover nights and evenings.
        "shift-night", "shift-morning", "shift-morning", "shift-morning",
        "shift-night", "shift-morning", "shift-morning", "shift-morning",
        "shift-evening", "shift-morning", "shift-morning", "shift-morning",
        "shift-evening", "shift-morning", "shift-morning", "shift-night",
        "shift-night", "shift-morning", "shift-morning", "shift-morning",
        "shift-morning", "shift-morning", "shift-morning", "shift-morning",
        "shift-night", "shift-morning", "shift-morning", "shift-morning",
        "shift-morning", "shift-morning",
        // Drivers and technicians.
        "shift-morning", "shift-evening", "shift-morning", "shift-evening",
        "shift-morning", "shift-evening", "shift-morning",
      ],
      // The salary spread for each position, in AED.
      salaryBands: {
        "des-ops-manager": 600,
        "des-site-supervisor": 900,
        "des-supervisor": 700,
        "des-office-admin": 500,
        "des-hr-coord": 400,
        "des-cleaner": 550,
        "des-driver": 400,
        "des-technician": 500,
      },
      // A short contract and a 90-day probation for the three new joiners.
      newJoiners: [
        { index: 8, joinedDaysAgo: 12 },
        { index: 38, joinedDaysAgo: 19 },
        { index: 44, joinedDaysAgo: 26 },
        { index: 41, joinedDaysAgo: 6 },
      ],
    },
    salaryVariance: 1500,
    // EMP-0001 to EMP-0045, as the Gulf facilities company uses.
    employeeCodeDigits: 4,
    payroll: {
      presetCode: "gulf-sample",
      presetName: "Gulf sample rules (illustrative)",
      presets: [
        { code: "gulf-sample", name: "Gulf sample rules (illustrative)" },
        { code: "gulf-basic", name: "Basic only" },
      ],
      // No income tax in the Gulf sample. The only deductions come from
      // attendance and unpaid leave, which payroll reads from the demo data.
      taxTables: [],
      employeePercentages: { hra: 25, medical: 0 },
      components: [
        {
          code: "basic",
          label: "Basic salary",
          kind: "earning",
          calculation: "percentOfBasic",
          rate: 100,
          salaryField: true,
          taxable: true,
          displayOrder: 1,
        },
        {
          code: "hra",
          label: "Housing allowance",
          kind: "earning",
          calculation: "percentOfBasic",
          rate: 25,
          employeeField: "hraPercent",
          taxable: true,
          displayOrder: 2,
        },
        {
          code: "transport",
          label: "Transport allowance",
          kind: "earning",
          calculation: "percentOfBasic",
          rate: 10,
          taxable: true,
          displayOrder: 3,
        },
        {
          code: "other",
          label: "Other allowance",
          kind: "earning",
          calculation: "fixed",
          amount: 600,
          taxable: true,
          displayOrder: 4,
        },
      ],
    },
    announcements: [
      {
        title: "Site safety briefing on 10 December",
        body: "Every site team meets for a 30-minute briefing. Check the roster for the time and tell your supervisor if the shift clashes.",
      },
      {
        title: "Payroll cut-off moves to the 24th this month",
        body: "Because of the public holiday, approved leave and corrections must be in by 24 November for this month's run.",
      },
      {
        title: "New uniforms for every site",
        body: "Summer uniforms are available from each site office. Bring your Emirates ID so the hand-over can be recorded.",
      },
      {
        title: "Welcome our three new joiners",
        body: "Say hello to the new cleaner, driver and technician who start this month. Their onboarding is in the checklist.",
      },
      {
        title: "Night shift cover at the mall and the clinic",
        body: "Both sites now have a night shift. Speak to your supervisor before the next roster is published.",
      },
    ],
    notifications: [
      ["leave", "Leave request needs a decision", "Ahmed Haddad asked for annual leave.", "/leave/requests"],
      ["payroll", "Payroll finalized", "This month's payroll run is finalized.", "/payroll"],
      ["attendance", "Missing check-out", "Three people did not check out yesterday.", "/attendance"],
      ["announcement", "New announcement", "Annual offsite: 12–13 December", "/announcements"],
      ["meeting", "Meeting starts soon", "Weekly leadership sync starts in 15 minutes.", "/meetings"],
      ["leave", "Leave approved", "Your annual leave request was approved.", "/me/leave"],
    ],
    leaveReasons: [
      "Family trip",
      "Flu, doctor's note attached",
      "Apartment handover",
      "Annual leave — tickets booked",
      "Extended leave back home",
      "Wedding in Amman",
      "Migraine",
      "Short notice, sprint demo day",
      "Newborn",
      "Plans changed",
      "Long weekend",
      "Dental appointment",
      "School event",
      "Holiday",
    ],
    support: {
      email: "support@demo.test",
      phone: "+971 4 555 0100",
      escalationContact: "Rana Haddad",
      hoursStart: "09:00",
      hoursEnd: "18:00",
      workDays: [0, 1, 2, 3, 4],
      payrollWindowStartDay: 20,
      payrollWindowEndDay: 28,
    },
  },
};

export const demoProfile = (region) =>
  DEMO_PROFILES[region] ?? DEMO_PROFILES.west;
