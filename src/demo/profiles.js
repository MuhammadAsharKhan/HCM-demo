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

const gulfNames = {
  firstNames: [
    "Layla", "Omar", "Noor", "Yousef", "Mariam", "Khalid", "Salma", "Tariq",
    "Hana", "Faisal", "Rania", "Ibrahim", "Dana", "Zaid", "Amira", "Hassan",
    "Farah", "Sami", "Aisha", "Nabil", "Reem", "Karim", "Lina", "Adel",
    "Yara", "Mahmoud", "Nadia", "Bilal", "Huda", "Waleed", "Sana", "Rami",
    "Jana", "Anas", "Maya", "Tamer", "Rasha", "Fadi", "Leen", "Jamal",
  ],
  lastNames: [
    "Haddad", "Nassar", "Al-Sayed", "Karim", "Mansour", "Darwish", "Khalil",
    "Aziz", "Barakat", "Saleh", "Rashid", "Hamdan", "Odeh", "Fares", "Sabbagh",
    "Najjar", "Amin", "Taha", "Younes", "Zayed", "Halabi", "Sultan", "Habib",
    "Qasem", "Shami", "Bakri", "Nader", "Rizk", "Zaher", "Abadi", "Jaber",
    "Maloof", "Nasser", "Kanaan", "Rahhal", "Sayegh", "Kaddoura", "Mourad",
    "Chidiac", "Hijazi",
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
      phone: (index) =>
        `+44 7${(index % 9) + 1} ${String(200 + ((index * 37) % 700))} ${String(
          1000 + ((index * 613) % 8999)
        )}`,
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
    domain: "cedar-dune.demo",
    company: {
      name: DEMO_REGION_COMPANIES.gulf,
      slug: "cedar-dune-demo",
      nationalIdLabel: "Emirates ID",
      country: "AE",
      currency: "USD",
      currencyDisplay: "code",
      locale: "en-AE",
      dateFormatPreference: "dmy",
      timeFormat: "24h",
      timezone: "Asia/Dubai",
      weekStartsOn: 0,
      fiscalYearStartMonth: 1,
      payDay: 28,
      weekendDays: [5, 6],
    },
    office: {
      lat: 25.0805,
      lng: 55.1403,
      addressLine1: (index) => `${10 + index} Marina Walk`,
      addressLine2: (index) => (index % 2 === 0 ? "Tower B" : "Tower A"),
      city: "Dubai",
      postalCode: () => "00000",
      address: (index) => `${10 + index} Marina Walk, Dubai`,
      phone: (index) =>
        `+971 5${index % 9} ${100 + ((index * 53) % 899)} ${1000 + ((index * 617) % 8999)}`,
      nationalId: (index) => `784-198${8 + (index % 3)}-${1000000 + index * 137}`,
    },
    schedule: {
      name: "Standard week",
      description: "Sunday to Thursday, 09:00 to 17:00.",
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
      // USD-sized monthly salaries for the Gulf profile too: the demo stores
      // one base currency, so no figure is inflated for a local currency.
      "des-eng-lead": 14000,
      "des-eng": 10500,
      "des-qa": 8000,
      "des-hr": 7500,
      "des-recruiter": 6800,
      "des-accountant": 8500,
      "des-analyst": 8200,
      "des-ae": 9000,
      "des-ops": 6200,
      "des-procurement": 6500,
    },
    salaryVariance: 1500,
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
        title: "Annual offsite: 12–13 December",
        body: "Two days in Ras Al Khaimah for the whole team. Travel and rooms are covered; please confirm attendance with People by 1 December.",
      },
      {
        title: "Payroll cut-off moves to the 24th this month",
        body: "Because of the public holiday, approved leave and corrections must be in by 24 November for this month's run.",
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
      ["leave", "Leave request needs a decision", "Omar Nassar asked for annual leave.", "/leave/requests"],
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
      email: "support@cedar-dune.demo",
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
