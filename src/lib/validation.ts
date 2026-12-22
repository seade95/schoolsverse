import { z } from "zod";
import { LEVEL_KEYS } from "./levels";
import { validateSlug } from "./slug";

const str = (min = 1, max = 200) => z.string().trim().min(min, "This field is required.").max(max, "Too long.");
const optStr = (max = 500) => z.string().trim().max(max).optional().default("");
const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).");
const money = z.coerce.number().int("Amount must be a whole number.").min(0, "Amount cannot be negative.").max(100_000_000);
const bool = z.union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal(""), z.boolean(), z.undefined()]).transform((v) => v === "on" || v === "true" || v === "1" || v === true);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #15803D.");
const phone = z.string().trim().max(30).regex(/^[+\d\s()-]*$/, "Enter a valid phone number.").optional().default("");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200),
  turnstileToken: optStr(2000),
});

export const signupSchema = z.object({
  name: str(2, 120),
  email,
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).regex(/[A-Za-z]/, "Include at least one letter.").regex(/[0-9]/, "Include at least one number."),
  schoolName: str(2, 120),
  turnstileToken: optStr(2000),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ token: str(10, 200), password: z.string().min(8, "Password must be at least 8 characters.").max(128).regex(/[A-Za-z]/).regex(/[0-9]/) });

export const slugSchema = z.string().trim().superRefine((v, ctx) => {
  const err = validateSlug(v);
  if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
});

export const schoolDetailsSchema = z.object({
  name: str(2, 120),
  motto: optStr(160),
  address: optStr(240),
  city: optStr(80),
  state: optStr(80),
  phone: phone,
  email: z.union([email, z.literal("")]).optional().default(""),
});

export const brandingSchema = z.object({
  primaryColor: hex,
  secondaryColor: hex,
  accentColor: hex,
  tagline: optStr(160),
});

export const calendarSchema = z.object({
  sessionName: str(4, 20).regex(/^\d{4}\/\d{4}$/, "Use the format 2026/2027."),
  calendarType: z.enum(["terms", "semesters"]),
  startDate: dateStr,
  endDate: dateStr,
});

export const admissionPatternSchema = z.object({
  admissionPattern: str(3, 60),
});

export const studentSchema = z.object({
  firstName: str(1, 60),
  middleName: optStr(60),
  lastName: str(1, 60),
  gender: z.enum(["male", "female"]),
  dateOfBirth: dateStr,
  level: z.enum(LEVEL_KEYS),
  classId: optStr(64),
  armId: optStr(64),
  stream: z.enum(["science", "arts", "commercial", "general"]).optional().default("general"),
  address: optStr(240),
  bloodGroup: optStr(10),
  genotype: optStr(10),
  allergies: optStr(240),
  medicalNotes: optStr(1000),
  admissionDate: dateStr.optional(),
  guardianFirstName: optStr(60),
  guardianLastName: optStr(60),
  guardianRelationship: optStr(40),
  guardianPhone: phone,
  guardianEmail: z.union([email, z.literal("")]).optional().default(""),
});

export const guardianSchema = z.object({
  firstName: str(1, 60),
  lastName: str(1, 60),
  relationship: str(1, 40).optional().default("Parent"),
  phone: phone,
  email: z.union([email, z.literal("")]).optional().default(""),
  occupation: optStr(80),
  address: optStr(240),
});

export const staffSchema = z.object({
  firstName: str(1, 60),
  lastName: str(1, 60),
  email: z.union([email, z.literal("")]).optional().default(""),
  phone: phone,
  jobTitle: str(2, 60),
  department: optStr(60),
  qualification: optStr(120),
  hireDate: dateStr.optional(),
  role: z.enum(["teacher", "school_admin", "principal", "vice_principal", "bursar", "registrar", "librarian"]).optional(),
});

export const classSchema = z.object({
  name: str(1, 60),
  level: z.enum(LEVEL_KEYS),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const armSchema = z.object({
  classId: str(1, 64),
  name: str(1, 30),
  capacity: z.coerce.number().int().min(1).max(500).optional().default(40),
  formTeacherId: optStr(64),
});

export const subjectSchema = z.object({
  name: str(2, 80),
  code: str(2, 10).transform((v) => v.toUpperCase()),
  level: z.enum(LEVEL_KEYS),
  stream: z.enum(["science", "arts", "commercial", "general"]).optional().default("general"),
  isCore: bool.optional().default(true),
});

export const classSubjectSchema = z.object({
  armId: str(1, 64),
  subjectId: str(1, 64),
  teacherId: optStr(64),
});

export const timetableSlotSchema = z.object({
  armId: str(1, 64),
  subjectId: str(1, 64),
  teacherId: optStr(64),
  dayOfWeek: z.coerce.number().int().min(1).max(5),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  room: optStr(40),
});

export const attendanceSchema = z.object({
  armId: str(1, 64),
  date: dateStr,
  statuses: z.record(z.string(), z.enum(["present", "absent", "late", "excused"])),
});

export const scoreRowSchema = z.object({
  studentId: str(1, 64),
  ca1: z.union([z.coerce.number(), z.literal("")]).optional(),
  ca2: z.union([z.coerce.number(), z.literal("")]).optional(),
  exam: z.union([z.coerce.number(), z.literal("")]).optional(),
});

export const feeStructureSchema = z.object({
  termId: str(1, 64),
  level: z.enum(LEVEL_KEYS),
  name: str(2, 80),
  amount: money,
  isMandatory: bool.optional().default(true),
});

export const invoiceSchema = z.object({
  studentId: str(1, 64),
  termId: str(1, 64),
  discount: money.optional().default(0),
  dueDate: dateStr,
});

export const manualPaymentSchema = z.object({
  invoiceId: str(1, 64),
  amount: z.coerce.number().int().min(1, "Enter an amount greater than zero."),
  method: z.enum(["cash", "bank_transfer"]),
  reference: optStr(80),
  notes: optStr(240),
});

export const expenseSchema = z.object({
  category: str(2, 60),
  description: str(2, 200),
  amount: z.coerce.number().int().min(1),
  date: dateStr,
});

export const discountSchema = z.object({
  name: str(2, 80),
  type: z.enum(["percent", "fixed"]),
  value: z.coerce.number().int().min(0).max(100_000_000),
  code: optStr(30),
  description: optStr(200),
});

export const announcementSchema = z.object({
  title: str(2, 140),
  body: str(2, 5000),
  audienceRoles: z.array(z.string()).optional().default([]),
  armId: optStr(64),
  pinned: bool.optional().default(false),
});

export const messageSchema = z.object({
  subject: optStr(140),
  body: str(1, 3000),
  recipientUserId: optStr(64),
  threadId: optStr(64),
});

export const eventSchema = z.object({
  title: str(2, 140),
  description: optStr(2000),
  startsAt: z.string().min(10),
  endsAt: optStr(40),
  location: optStr(120),
  coverImage: optStr(300),
  audience: z.enum(["all", "parents", "students", "staff"]).optional().default("all"),
});

export const newsSchema = z.object({
  title: str(2, 160),
  slug: str(2, 80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  excerpt: optStr(300),
  body: str(1, 20000),
  coverImage: optStr(300),
  status: z.enum(["draft", "published"]).optional().default("draft"),
  seoTitle: optStr(160),
  seoDescription: optStr(300),
});

export const gallerySchema = z.object({ title: str(1, 100), imageUrl: str(1, 500), category: optStr(40) });
export const testimonialSchema = z.object({ author: str(2, 80), role: optStr(60), quote: str(5, 600), imageUrl: optStr(300) });
export const faqSchema = z.object({ question: str(3, 200), answer: str(3, 2000) });

export const cmsSchema = z.object({
  heroTitle: optStr(160),
  heroSubtitle: optStr(400),
  aboutTitle: optStr(160),
  aboutBody: optStr(3000),
  whyChooseUs: optStr(2000),
  facilities: optStr(2000),
  seoTitle: optStr(160),
  seoDescription: optStr(300),
  isPublished: bool.optional().default(true),
});

export const applicationSchema = z.object({
  level: z.enum(LEVEL_KEYS),
  firstName: str(1, 60),
  lastName: str(1, 60),
  otherNames: optStr(60),
  gender: z.enum(["male", "female"]),
  dateOfBirth: dateStr,
  parentName: str(2, 120),
  parentEmail: email,
  parentPhone: phone.refine((v) => v.length >= 7, "Enter a valid phone number."),
  previousSchool: optStr(120),
  address: optStr(240),
  medicalNotes: optStr(600),
  turnstileToken: optStr(2000),
});

export const applicationDecisionSchema = z.object({
  applicationId: str(1, 64),
  status: z.enum(["screening", "interview_scheduled", "accepted", "rejected", "waitlisted"]),
  examDate: optStr(20),
  interviewDate: optStr(20),
  entranceScore: z.union([z.coerce.number().int().min(0).max(100), z.literal("")]).optional(),
  note: optStr(500),
});

export const assignmentSchema = z.object({
  armId: str(1, 64),
  subjectId: str(1, 64),
  title: str(2, 140),
  description: optStr(3000),
  dueAt: z.string().min(10),
  maxScore: z.coerce.number().int().min(1).max(100).optional().default(20),
  assignmentType: z.enum(["written", "upload", "cbt"]).optional().default("written"),
  allowResubmission: z.boolean().optional().default(false),
  latePenaltyPercent: z.coerce.number().int().min(0).max(100).optional().default(0),
  visibility: z.enum(["draft", "scheduled", "published"]).optional().default("draft"),
});

export const submissionSchema = z.object({ assignmentId: str(1, 64), content: optStr(4000) });

export const lessonNoteSchema = z.object({
  armId: str(1, 64),
  subjectId: str(1, 64),
  week: z.coerce.number().int().min(1).max(13),
  title: str(2, 140),
  content: str(2, 10000),
  status: z.enum(["draft", "submitted", "approved"]).optional().default("draft"),
});

export const resourceSchema = z.object({
  title: str(2, 140),
  description: optStr(600),
  level: z.union([z.enum(LEVEL_KEYS), z.literal("")]).optional().default(""),
  type: z.enum(["document", "video", "link", "audio"]).optional().default("link"),
  url: optStr(500),
});

export const examSchema = z.object({
  armId: str(1, 64),
  subjectId: str(1, 64),
  title: str(2, 140),
  description: optStr(600),
  durationMinutes: z.coerce.number().int().min(1).max(240).optional().default(30),
  shuffle: bool.optional().default(true),
  status: z.enum(["draft", "published", "closed"]).optional().default("draft"),
});

export const examQuestionSchema = z.object({
  examId: str(1, 64),
  type: z.enum(["mcq", "true_false", "short", "fill_blank", "essay"]),
  prompt: str(2, 1000),
  optionA: optStr(300).optional(),
  optionB: optStr(300).optional(),
  optionC: optStr(300).optional(),
  optionD: optStr(300).optional(),
  optionE: optStr(300).optional(),
  answer: str(1, 300),
  marks: z.coerce.number().int().min(1).max(100).optional().default(1),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("easy"),
  topic: optStr(100).optional(),
  explanation: optStr(500).optional(),
  image_url: optStr(500).optional(),
});

export const bookSchema = z.object({ title: str(1, 160), author: optStr(120), isbn: optStr(30), category: optStr(60), copiesTotal: z.coerce.number().int().min(1).max(1000).optional().default(1) });
export const loanSchema = z.object({ bookId: str(1, 64), studentId: str(1, 64), dueAt: dateStr });
export const inventorySchema = z.object({ name: str(2, 120), category: optStr(60), quantity: z.coerce.number().int().min(0).optional().default(1), unitCost: money.optional().default(0), location: optStr(80), condition: optStr(30) });
export const routeSchema = z.object({ name: str(2, 100), vehicle: optStr(60), driverName: optStr(80), driverPhone: phone, capacity: z.coerce.number().int().min(1).max(200).optional().default(15), stops: optStr(500), fee: money.optional().default(0) });
export const hostelSchema = z.object({ name: str(2, 80), gender: z.enum(["male", "female", "mixed"]), capacity: z.coerce.number().int().min(1).max(500).optional().default(20) });
export const clinicSchema = z.object({ studentId: str(1, 64), visitDate: dateStr, complaint: str(2, 300), diagnosis: optStr(300), treatment: optStr(300), temperature: optStr(10), attendedBy: optStr(80), followUp: optStr(200) });
export const disciplineSchema = z.object({ studentId: str(1, 64), incidentDate: dateStr, category: optStr(60), description: str(2, 1000), actionTaken: optStr(300), severity: z.enum(["low", "medium", "high"]).optional().default("low"), reportedBy: optStr(80) });

export const remarkSchema = z.object({
  termId: str(1, 64),
  studentId: str(1, 64),
  teacherComment: optStr(1000),
  principalComment: optStr(1000),
  attendancePresent: z.coerce.number().int().min(0).max(400).optional().default(0),
  attendanceTotal: z.coerce.number().int().min(0).max(400).optional().default(0),
  status: z.enum(["draft", "submitted", "approved", "published", "withheld"]).optional(),
});

export const resultActionSchema = z.object({
  termId: str(1, 64),
  armId: optStr(64),
  studentId: optStr(64),
  action: z.enum(["submit", "approve", "publish", "withhold", "unpublish"]),
});

export const resultCheckSchema = z.object({
  serial: str(3, 40).transform((v) => v.toUpperCase()),
  pin: str(3, 20),
  admissionNumber: str(3, 40).transform((v) => v.trim().toUpperCase()),
});

export const pinBatchSchema = z.object({ termId: str(1, 64), count: z.coerce.number().int().min(1).max(200).optional().default(20) });

export const planSchema = z.object({
  id: optStr(64),
  code: str(2, 30).regex(/^[a-z0-9_-]+$/),
  name: str(2, 60),
  description: optStr(300),
  priceMonthly: money,
  priceAnnual: money,
  maxStudents: z.coerce.number().int().min(1).max(1_000_000),
  features: optStr(1000),
});

export const ticketSchema = z.object({ subject: str(3, 140), body: str(5, 3000) });

export const contactSchema = z.object({
  name: str(2, 100),
  email,
  phone: optStr(30),
  subject: optStr(140),
  message: str(5, 3000),
  turnstileToken: optStr(2000),
});

export const messageThreadSchema = z.object({
  subject: str(2, 140),
  body: str(1, 3000),
  recipientUserId: str(1, 64),
  studentId: optStr(64),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type StudentInput = z.infer<typeof studentSchema>;

export const supportTicketSchema = z.object({
  subject: str(3, 140),
  body: str(10, 3000),
});