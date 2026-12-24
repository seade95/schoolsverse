import { sql } from "drizzle-orm";
import { PALETTE } from "@/lib/design-tokens";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/* -------------------------------------------------------------------------- */
/*  Column helpers                                                            */
/* -------------------------------------------------------------------------- */

const newId = () => crypto.randomUUID();
const id = () => text("id").primaryKey().$defaultFn(newId);
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());
const updatedAt = () => integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());
const deletedAt = () => integer("deleted_at", { mode: "timestamp_ms" });
const schoolId = () => text("school_id").notNull().references(() => schools.id, { onDelete: "cascade" });
const bool = (name: string, def = false) => integer(name, { mode: "boolean" }).notNull().default(def);

/* -------------------------------------------------------------------------- */
/*  Platform tables                                                           */
/* -------------------------------------------------------------------------- */

export const plans = sqliteTable("plans", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  priceMonthly: integer("price_monthly").notNull().default(0),
  priceAnnual: integer("price_annual").notNull().default(0),
  maxStudents: integer("max_students").notNull().default(60),
  featuresJson: text("features_json", { mode: "json" }).$type<string[]>().notNull().default([]),
  isActive: bool("is_active", true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const schools = sqliteTable(
  "schools",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    customDomain: text("custom_domain"),
    status: text("status", { enum: ["pending", "active", "suspended"] }).notNull().default("pending"),
    ownerUserId: text("owner_user_id"),
    planId: text("plan_id").references(() => plans.id),
    planStatus: text("plan_status", { enum: ["trialing", "active", "past_due", "canceled"] }).notNull().default("trialing"),
    trialEndsAt: integer("trial_ends_at", { mode: "timestamp_ms" }),
    onboardingStep: integer("onboarding_step").notNull().default(0),
    onboardingDataJson: text("onboarding_data_json", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    logoUrl: text("logo_url"),
    faviconUrl: text("favicon_url"),
    primaryColor: text("primary_color").notNull().default(PALETTE.green700),
    secondaryColor: text("secondary_color").notNull().default(PALETTE.green800),
    accentColor: text("accent_color").notNull().default(PALETTE.green500),
    motto: text("motto").notNull().default(""),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    socialJson: text("social_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    timezone: text("timezone").notNull().default("Africa/Lagos"),
    currency: text("currency").notNull().default("NGN"),
    calendarType: text("calendar_type", { enum: ["terms", "semesters"] }).notNull().default("terms"),
    admissionPattern: text("admission_pattern").notNull().default("ADM/{YEAR}/{SEQ:4}"),
    weightsJson: text("weights_json", { mode: "json" }).$type<{ ca1: number; ca2: number; exam: number }>().notNull().default({ ca1: 20, ca2: 20, exam: 60 }),
    modulesJson: text("modules_json", { mode: "json" }).$type<Record<string, boolean>>().notNull().default({}),
    suspendedReason: text("suspended_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    uniqueIndex("schools_slug_uq").on(t.slug),
    uniqueIndex("schools_custom_domain_uq").on(t.customDomain),
    index("schools_status_idx").on(t.status),
  ],
);

export const schoolLevels = sqliteTable(
  "school_levels",
  {
    id: id(),
    schoolId: schoolId(),
    level: text("level").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("school_levels_school_level_uq").on(t.schoolId, t.level)],
);

export const slugHistory = sqliteTable(
  "slug_history",
  {
    id: id(),
    schoolId: schoolId(),
    oldSlug: text("old_slug").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("slug_history_old_slug_uq").on(t.oldSlug), index("slug_history_school_idx").on(t.schoolId)],
);

export const users = sqliteTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    isSuperAdmin: bool("is_super_admin"),
    emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
    totpSecret: text("totp_secret"),
    totpEnabled: bool("totp_enabled"),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
    lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    schoolId: text("school_id").references(() => schools.id, { onDelete: "cascade" }),
    activeRole: text("active_role").notNull().default(""),
    csrfToken: text("csrf_token").notNull(),
    ip: text("ip").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_school_idx").on(t.schoolId)],
);

export const verificationTokens = sqliteTable(
  "verification_tokens",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    schoolId: text("school_id").references(() => schools.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["email_verify", "password_reset", "invite"] }).notNull(),
    tokenHash: text("token_hash").notNull(),
    payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("verification_tokens_hash_uq").on(t.tokenHash), index("verification_tokens_user_idx").on(t.userId)],
);

export const memberships = sqliteTable(
  "memberships",
  {
    id: id(),
    schoolId: schoolId(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    rolesJson: text("roles_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    isActive: bool("is_active", true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("memberships_school_user_uq").on(t.schoolId, t.userId), index("memberships_user_idx").on(t.schoolId, t.userId)],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: id(),
    schoolId: text("school_id").references(() => schools.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id"),
    actorRole: text("actor_role").notNull().default(""),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull().default(""),
    resourceId: text("resource_id").notNull().default(""),
    metadataJson: text("metadata_json", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_school_created_idx").on(t.schoolId, t.createdAt), index("audit_logs_actor_idx").on(t.actorUserId)],
);

export const featureFlags = sqliteTable(
  "feature_flags",
  {
    id: id(),
    schoolId: text("school_id").references(() => schools.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    enabled: bool("enabled", true),
    configJson: text("config_json", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("feature_flags_key_idx").on(t.schoolId, t.key)],
);

export const platformInvoices = sqliteTable(
  "platform_invoices",
  {
    id: id(),
    schoolId: schoolId(),
    planCode: text("plan_code").notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: text("status", { enum: ["unpaid", "paid", "failed", "void"] }).notNull().default("unpaid"),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    paymentRef: text("payment_ref"),
    createdAt: createdAt(),
  },
  (t) => [index("platform_invoices_school_idx").on(t.schoolId, t.createdAt)],
);

export const supportTickets = sqliteTable(
  "support_tickets",
  {
    id: id(),
    schoolId: schoolId(),
    userId: text("user_id"),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: ["open", "in_progress", "resolved"] }).notNull().default("open"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("support_tickets_school_idx").on(t.schoolId, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/*  Academic structure                                                        */
/* -------------------------------------------------------------------------- */

export const academicSessions = sqliteTable(
  "academic_sessions",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    isCurrent: bool("is_current"),
    createdAt: createdAt(),
  },
  (t) => [index("academic_sessions_school_idx").on(t.schoolId, t.isCurrent)],
);

export const terms = sqliteTable(
  "terms",
  {
    id: id(),
    schoolId: schoolId(),
    sessionId: text("session_id").notNull().references(() => academicSessions.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sequence: integer("sequence").notNull().default(1),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    isCurrent: bool("is_current"),
    createdAt: createdAt(),
  },
  (t) => [index("terms_school_session_idx").on(t.schoolId, t.sessionId), index("terms_school_current_idx").on(t.schoolId, t.isCurrent)],
);

export const classes = sqliteTable(
  "classes",
  {
    id: id(),
    schoolId: schoolId(),
    level: text("level").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("classes_school_level_idx").on(t.schoolId, t.level)],
);

export const staff = sqliteTable(
  "staff",
  {
    id: id(),
    schoolId: schoolId(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    staffNumber: text("staff_number").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    jobTitle: text("job_title").notNull().default("Teacher"),
    department: text("department").notNull().default(""),
    qualification: text("qualification").notNull().default(""),
    hireDate: text("hire_date").notNull().default(""),
    status: text("status", { enum: ["active", "on_leave", "suspended", "exited"] }).notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [uniqueIndex("staff_school_number_uq").on(t.schoolId, t.staffNumber), index("staff_school_status_idx").on(t.schoolId, t.status)],
);

export const arms = sqliteTable(
  "arms",
  {
    id: id(),
    schoolId: schoolId(),
    classId: text("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    capacity: integer("capacity").notNull().default(40),
    formTeacherId: text("form_teacher_id").references(() => staff.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("arms_school_class_idx").on(t.schoolId, t.classId)],
);

export const subjects = sqliteTable(
  "subjects",
  {
    id: id(),
    schoolId: schoolId(),
    level: text("level").notNull(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    stream: text("stream", { enum: ["science", "arts", "commercial", "general"] }).notNull().default("general"),
    isCore: bool("is_core", true),
    createdAt: createdAt(),
  },
  (t) => [index("subjects_school_level_idx").on(t.schoolId, t.level)],
);

export const classSubjects = sqliteTable(
  "class_subjects",
  {
    id: id(),
    schoolId: schoolId(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: text("teacher_id").references(() => staff.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("class_subjects_uq").on(t.schoolId, t.armId, t.subjectId), index("class_subjects_teacher_idx").on(t.schoolId, t.teacherId)],
);

/* -------------------------------------------------------------------------- */
/*  Students & guardians                                                      */
/* -------------------------------------------------------------------------- */

export const students = sqliteTable(
  "students",
  {
    id: id(),
    schoolId: schoolId(),
    admissionNumber: text("admission_number").notNull(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name").notNull().default(""),
    lastName: text("last_name").notNull(),
    gender: text("gender", { enum: ["male", "female"] }).notNull(),
    dateOfBirth: text("date_of_birth").notNull(),
    level: text("level").notNull(),
    classId: text("class_id").references(() => classes.id, { onDelete: "set null" }),
    armId: text("arm_id").references(() => arms.id, { onDelete: "set null" }),
    stream: text("stream", { enum: ["science", "arts", "commercial", "general"] }).notNull().default("general"),
    photoUrl: text("photo_url"),
    address: text("address").notNull().default(""),
    bloodGroup: text("blood_group").notNull().default(""),
    genotype: text("genotype").notNull().default(""),
    allergies: text("allergies").notNull().default(""),
    medicalNotes: text("medical_notes").notNull().default(""),
    status: text("status", { enum: ["active", "graduated", "withdrawn", "transferred", "suspended"] }).notNull().default("active"),
    admissionDate: text("admission_date").notNull(),
    graduationDate: text("graduation_date"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    createdBy: text("created_by"),
    deletedAt: deletedAt(),
  },
  (t) => [
    uniqueIndex("students_school_admission_uq").on(t.schoolId, t.admissionNumber),
    index("students_school_arm_idx").on(t.schoolId, t.armId, t.status),
    index("students_school_level_idx").on(t.schoolId, t.level),
    index("students_school_name_idx").on(t.schoolId, t.lastName, t.firstName),
  ],
);

export const guardians = sqliteTable(
  "guardians",
  {
    id: id(),
    schoolId: schoolId(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    relationship: text("relationship").notNull().default("Parent"),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    occupation: text("occupation").notNull().default(""),
    address: text("address").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("guardians_school_user_idx").on(t.schoolId, t.userId), index("guardians_school_email_idx").on(t.schoolId, t.email)],
);

export const studentGuardians = sqliteTable(
  "student_guardians",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    guardianId: text("guardian_id").notNull().references(() => guardians.id, { onDelete: "cascade" }),
    isPrimary: bool("is_primary"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("student_guardians_uq").on(t.schoolId, t.studentId, t.guardianId), index("student_guardians_school_guardian_idx").on(t.schoolId, t.guardianId)],
);

export const studentDocuments = sqliteTable(
  "student_documents",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    r2Key: text("r2_key").notNull(),
    mimeType: text("mime_type").notNull().default("application/octet-stream"),
    size: integer("size").notNull().default(0),
    uploadedBy: text("uploaded_by"),
    createdAt: createdAt(),
  },
  (t) => [index("student_documents_school_student_idx").on(t.schoolId, t.studentId)],
);

export const staffAttendance = sqliteTable(
  "staff_attendance",
  {
    id: id(),
    schoolId: schoolId(),
    staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    status: text("status", { enum: ["present", "absent", "late", "on_leave"] }).notNull().default("present"),
    note: text("note").notNull().default(""),
    recordedBy: text("recorded_by"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("staff_attendance_uq").on(t.schoolId, t.staffId, t.date)],
);

export const leaveRequests = sqliteTable(
  "leave_requests",
  {
    id: id(),
    schoolId: schoolId(),
    staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("annual"),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    reason: text("reason").notNull().default(""),
    status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("leave_requests_school_staff_idx").on(t.schoolId, t.staffId)],
);

/* -------------------------------------------------------------------------- */
/*  Academics                                                                 */
/* -------------------------------------------------------------------------- */

export const timetableSlots = sqliteTable(
  "timetable_slots",
  {
    id: id(),
    schoolId: schoolId(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: text("teacher_id").references(() => staff.id, { onDelete: "set null" }),
    room: text("room").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("timetable_school_arm_day_idx").on(t.schoolId, t.armId, t.dayOfWeek), index("timetable_school_teacher_idx").on(t.schoolId, t.teacherId, t.dayOfWeek)],
);

export const lessonNotes = sqliteTable(
  "lesson_notes",
  {
    id: id(),
    schoolId: schoolId(),
    teacherId: text("teacher_id").notNull(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    week: integer("week").notNull().default(1),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    status: text("status", { enum: ["draft", "submitted", "approved"] }).notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("lesson_notes_school_arm_idx").on(t.schoolId, t.armId, t.subjectId)],
);

export const assignments = sqliteTable(
  "assignments",
  {
    id: id(),
    schoolId: schoolId(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: text("teacher_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    dueAt: integer("due_at", { mode: "timestamp_ms" }).notNull(),
    maxScore: integer("max_score").notNull().default(20),
    assignmentType: text("assignment_type", { enum: ["written", "upload", "cbt"] }).notNull().default("written"),
    allowResubmission: bool("allow_resubmission", false),
    latePenaltyPercent: integer("late_penalty_percent").notNull().default(0),
    visibility: text("visibility", { enum: ["draft", "scheduled", "published"] }).notNull().default("draft"),
    attachmentKey: text("attachment_key"),
    createdAt: createdAt(),
  },
  (t) => [index("assignments_school_arm_idx").on(t.schoolId, t.armId, t.dueAt)],
);

export type StoredSubmissionFile = { key: string; name: string; type: string; size: number };

export const assignmentSubmissions = sqliteTable(
  "assignment_submissions",
  {
    id: id(),
    schoolId: schoolId(),
    assignmentId: text("assignment_id").notNull().references(() => assignments.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    content: text("content").notNull().default(""),
    fileKey: text("file_key"),
    fileName: text("file_name"),
    filesJson: text("files_json", { mode: "json" }).$type<StoredSubmissionFile[]>().notNull().default([]),
    submittedAt: integer("submitted_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    score: integer("score"),
    feedback: text("feedback").notNull().default(""),
    gradedBy: text("graded_by"),
    gradedAt: integer("graded_at", { mode: "timestamp_ms" }),
  },
  (t) => [uniqueIndex("assignment_submissions_uq").on(t.schoolId, t.assignmentId, t.studentId)],
);

export const resources = sqliteTable(
  "resources",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    level: text("level").notNull().default(""),
    type: text("type", { enum: ["document", "video", "link", "audio"] }).notNull().default("document"),
    fileKey: text("file_key"),
    url: text("url"),
    uploadedBy: text("uploaded_by"),
    createdAt: createdAt(),
  },
  (t) => [index("resources_school_level_idx").on(t.schoolId, t.level)],
);

export const exams = sqliteTable(
  "exams",
  {
    id: id(),
    schoolId: schoolId(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    opensAt: integer("opens_at", { mode: "timestamp_ms" }),
    closesAt: integer("closes_at", { mode: "timestamp_ms" }),
    shuffle: bool("shuffle", true),
    status: text("status", { enum: ["draft", "published", "closed"] }).notNull().default("draft"),
    createdBy: text("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("exams_school_arm_idx").on(t.schoolId, t.armId, t.status)],
);

export const examQuestions = sqliteTable(
  "exam_questions",
  {
    id: id(),
    schoolId: schoolId(),
    examId: text("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["mcq", "true_false", "short", "fill_blank", "essay"] }).notNull().default("mcq"),
    prompt: text("prompt").notNull(),
    optionsJson: text("options_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    answer: text("answer").notNull(),
    marks: integer("marks").notNull().default(1),
    difficulty: text("difficulty", { enum: ["easy", "medium", "hard"] }).notNull().default("easy"),
    topic: text("topic").notNull().default(""),
    explanation: text("explanation").notNull().default(""),
    imageUrl: text("image_url").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("exam_questions_school_exam_idx").on(t.schoolId, t.examId, t.sortOrder)],
);

export const examAttempts = sqliteTable(
  "exam_attempts",
  {
    id: id(),
    schoolId: schoolId(),
    examId: text("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
    answersJson: text("answers_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    score: integer("score"),
    totalMarks: integer("total_marks").notNull().default(0),
    tabSwitchCount: integer("tab_switch_count").notNull().default(0),
    status: text("status", { enum: ["in_progress", "submitted", "graded"] }).notNull().default("in_progress"),
  },
  (t) => [uniqueIndex("exam_attempts_uq").on(t.schoolId, t.examId, t.studentId)],
);

/* -------------------------------------------------------------------------- */
/*  Attendance & assessment                                                   */
/* -------------------------------------------------------------------------- */

export const attendanceRecords = sqliteTable(
  "attendance_records",
  {
    id: id(),
    schoolId: schoolId(),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    status: text("status", { enum: ["present", "absent", "late", "excused"] }).notNull().default("present"),
    note: text("note").notNull().default(""),
    markedBy: text("marked_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("attendance_records_uq").on(t.schoolId, t.studentId, t.date),
    index("attendance_records_school_arm_date_idx").on(t.schoolId, t.armId, t.date),
  ],
);

export const assessments = sqliteTable(
  "assessments",
  {
    id: id(),
    schoolId: schoolId(),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    ca1: integer("ca1"),
    ca2: integer("ca2"),
    exam: integer("exam"),
    total: integer("total"),
    grade: text("grade").notNull().default(""),
    remark: text("remark").notNull().default(""),
    enteredBy: text("entered_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("assessments_uq").on(t.schoolId, t.termId, t.subjectId, t.studentId),
    index("assessments_school_term_arm_idx").on(t.schoolId, t.termId, t.armId, t.subjectId),
  ],
);

export const resultRemarks = sqliteTable(
  "result_remarks",
  {
    id: id(),
    schoolId: schoolId(),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    armId: text("arm_id").notNull().references(() => arms.id, { onDelete: "cascade" }),
    teacherComment: text("teacher_comment").notNull().default(""),
    principalComment: text("principal_comment").notNull().default(""),
    affectiveJson: text("affective_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    psychomotorJson: text("psychomotor_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    attendancePresent: integer("attendance_present").notNull().default(0),
    attendanceTotal: integer("attendance_total").notNull().default(0),
    status: text("status", { enum: ["draft", "submitted", "approved", "published", "withheld"] }).notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    publishedBy: text("published_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("result_remarks_uq").on(t.schoolId, t.termId, t.studentId), index("result_remarks_school_term_arm_idx").on(t.schoolId, t.termId, t.armId, t.status)],
);

export const reportCardPins = sqliteTable(
  "report_card_pins",
  {
    id: id(),
    schoolId: schoolId(),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
    serial: text("serial").notNull(),
    pin: text("pin").notNull(),
    status: text("status", { enum: ["unused", "used", "revoked"] }).notNull().default("unused"),
    usedByStudentId: text("used_by_student_id"),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("report_card_pins_uq").on(t.schoolId, t.termId, t.serial), index("report_card_pins_school_term_idx").on(t.schoolId, t.termId)],
);

/* -------------------------------------------------------------------------- */
/*  Fees & finance                                                            */
/* -------------------------------------------------------------------------- */

export const feeStructures = sqliteTable(
  "fee_structures",
  {
    id: id(),
    schoolId: schoolId(),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
    level: text("level").notNull(),
    classId: text("class_id").references(() => classes.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    amount: integer("amount").notNull(),
    isMandatory: bool("is_mandatory", true),
    createdAt: createdAt(),
  },
  (t) => [index("fee_structures_school_term_level_idx").on(t.schoolId, t.termId, t.level)],
);

export const invoices = sqliteTable(
  "invoices",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    itemsJson: text("items_json", { mode: "json" }).$type<{ name: string; amount: number }[]>().notNull().default([]),
    subtotal: integer("subtotal").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull().default(0),
    amountPaid: integer("amount_paid").notNull().default(0),
    status: text("status", { enum: ["unpaid", "partial", "paid", "void"] }).notNull().default("unpaid"),
    dueDate: text("due_date").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    createdBy: text("created_by"),
  },
  (t) => [uniqueIndex("invoices_reference_uq").on(t.reference), index("invoices_school_term_status_idx").on(t.schoolId, t.termId, t.status), index("invoices_school_student_idx").on(t.schoolId, t.studentId)],
);

export const payments = sqliteTable(
  "payments",
  {
    id: id(),
    schoolId: schoolId(),
    invoiceId: text("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    method: text("method", { enum: ["cash", "bank_transfer", "paystack", "flutterwave", "card", "scholarship"] }).notNull(),
    reference: text("reference").notNull(),
    providerRef: text("provider_ref"),
    status: text("status", { enum: ["pending", "awaiting_approval", "success", "failed", "refunded"] }).notNull().default("success"),
    proofKey: text("proof_key"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    recordedBy: text("recorded_by"),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("payments_reference_uq").on(t.reference), index("payments_school_invoice_idx").on(t.schoolId, t.invoiceId), index("payments_school_status_idx").on(t.schoolId, t.status)],
);

export const discounts = sqliteTable(
  "discounts",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    type: text("type", { enum: ["percent", "fixed"] }).notNull().default("percent"),
    value: integer("value").notNull().default(0),
    code: text("code").notNull().default(""),
    description: text("description").notNull().default(""),
    isActive: bool("is_active", true),
    createdAt: createdAt(),
  },
  (t) => [index("discounts_school_idx").on(t.schoolId, t.isActive)],
);

export const expenses = sqliteTable(
  "expenses",
  {
    id: id(),
    schoolId: schoolId(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    amount: integer("amount").notNull(),
    date: text("date").notNull(),
    recordedBy: text("recorded_by"),
    createdAt: createdAt(),
  },
  (t) => [index("expenses_school_date_idx").on(t.schoolId, t.date)],
);

export const paymentWebhookEvents = sqliteTable(
  "payment_webhook_events",
  {
    id: id(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    payloadJson: text("payload_json").notNull().default("{}"),
    processedAt: integer("processed_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("payment_webhook_events_uq").on(t.provider, t.eventId)],
);

/* -------------------------------------------------------------------------- */
/*  Communication & CMS                                                       */
/* -------------------------------------------------------------------------- */

export const announcements = sqliteTable(
  "announcements",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audienceRolesJson: text("audience_roles_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    armId: text("arm_id"),
    authorId: text("author_id"),
    pinned: bool("pinned"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    createdAt: createdAt(),
  },
  (t) => [index("announcements_school_published_idx").on(t.schoolId, t.publishedAt)],
);

export const messageThreads = sqliteTable(
  "message_threads",
  {
    id: id(),
    schoolId: schoolId(),
    subject: text("subject").notNull(),
    studentId: text("student_id"),
    createdBy: text("created_by").notNull(),
    participantIdsJson: text("participant_ids_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    lastMessageAt: integer("last_message_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    createdAt: createdAt(),
  },
  (t) => [index("message_threads_school_idx").on(t.schoolId, t.lastMessageAt)],
);

export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    schoolId: schoolId(),
    threadId: text("thread_id").notNull().references(() => messageThreads.id, { onDelete: "cascade" }),
    senderUserId: text("sender_user_id").notNull(),
    body: text("body").notNull(),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("messages_school_thread_idx").on(t.schoolId, t.threadId, t.createdAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    schoolId: text("school_id").references(() => schools.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    type: text("type").notNull().default("info"),
    link: text("link"),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt)],
);

export const events = sqliteTable(
  "events",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }),
    location: text("location").notNull().default(""),
    coverImage: text("cover_image"),
    audience: text("audience").notNull().default("all"),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("events_school_starts_idx").on(t.schoolId, t.startsAt)],
);

export const newsPosts = sqliteTable(
  "news_posts",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    body: text("body").notNull().default(""),
    coverImage: text("cover_image"),
    status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    authorId: text("author_id"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("news_posts_school_slug_uq").on(t.schoolId, t.slug), index("news_posts_school_status_idx").on(t.schoolId, t.status, t.publishedAt)],
);

export const galleryItems = sqliteTable(
  "gallery_items",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    imageUrl: text("image_url").notNull(),
    category: text("category").notNull().default("Campus"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("gallery_items_school_idx").on(t.schoolId, t.sortOrder)],
);

export const testimonials = sqliteTable(
  "testimonials",
  {
    id: id(),
    schoolId: schoolId(),
    author: text("author").notNull(),
    role: text("role").notNull().default("Parent"),
    quote: text("quote").notNull(),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("testimonials_school_idx").on(t.schoolId, t.sortOrder)],
);

export const faqs = sqliteTable(
  "faqs",
  {
    id: id(),
    schoolId: schoolId(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("faqs_school_idx").on(t.schoolId, t.sortOrder)],
);

export const cmsContent = sqliteTable(
  "cms_content",
  {
    id: id(),
    schoolId: schoolId(),
    section: text("section").notNull(),
    contentJson: text("content_json", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    isPublished: bool("is_published", true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("cms_content_uq").on(t.schoolId, t.section)],
);

export const contactMessages = sqliteTable(
  "contact_messages",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull().default(""),
    subject: text("subject").notNull().default(""),
    message: text("message").notNull(),
    handledAt: integer("handled_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("contact_messages_school_idx").on(t.schoolId, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/*  Admissions                                                                */
/* -------------------------------------------------------------------------- */

export const applications = sqliteTable(
  "applications",
  {
    id: id(),
    schoolId: schoolId(),
    reference: text("reference").notNull(),
    level: text("level").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    otherNames: text("other_names").notNull().default(""),
    gender: text("gender", { enum: ["male", "female"] }).notNull(),
    dateOfBirth: text("date_of_birth").notNull(),
    parentName: text("parent_name").notNull(),
    parentEmail: text("parent_email").notNull(),
    parentPhone: text("parent_phone").notNull(),
    previousSchool: text("previous_school").notNull().default(""),
    address: text("address").notNull().default(""),
    medicalNotes: text("medical_notes").notNull().default(""),
    documentsJson: text("documents_json", { mode: "json" }).$type<{ title: string; key: string }[]>().notNull().default([]),
    status: text("status", { enum: ["submitted", "screening", "interview_scheduled", "accepted", "rejected", "waitlisted", "enrolled"] }).notNull().default("submitted"),
    entranceScore: integer("entrance_score"),
    examDate: text("exam_date"),
    interviewDate: text("interview_date"),
    decisionNotes: text("decision_notes").notNull().default(""),
    convertedStudentId: text("converted_student_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("applications_reference_uq").on(t.schoolId, t.reference), index("applications_school_status_idx").on(t.schoolId, t.status)],
);

export const applicationEvents = sqliteTable(
  "application_events",
  {
    id: id(),
    schoolId: schoolId(),
    applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("application_events_school_app_idx").on(t.schoolId, t.applicationId, t.createdAt)],
);

/* -------------------------------------------------------------------------- */
/*  Operations: library, inventory, transport, hostel, health, discipline     */
/* -------------------------------------------------------------------------- */

export const libraryBooks = sqliteTable(
  "library_books",
  {
    id: id(),
    schoolId: schoolId(),
    title: text("title").notNull(),
    author: text("author").notNull().default(""),
    isbn: text("isbn").notNull().default(""),
    category: text("category").notNull().default("General"),
    copiesTotal: integer("copies_total").notNull().default(1),
    copiesAvailable: integer("copies_available").notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index("library_books_school_idx").on(t.schoolId, t.category)],
);

export const libraryLoans = sqliteTable(
  "library_loans",
  {
    id: id(),
    schoolId: schoolId(),
    bookId: text("book_id").notNull().references(() => libraryBooks.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    borrowedAt: integer("borrowed_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    dueAt: text("due_at").notNull(),
    returnedAt: integer("returned_at", { mode: "timestamp_ms" }),
    status: text("status", { enum: ["borrowed", "returned", "overdue"] }).notNull().default("borrowed"),
    createdAt: createdAt(),
  },
  (t) => [index("library_loans_school_book_idx").on(t.schoolId, t.bookId, t.status)],
);

/* -------------------------------------------------------------------------- */
/*  Library requests & fines                                                    */
/* -------------------------------------------------------------------------- */

export const libraryRequests = sqliteTable(
  "library_requests",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    bookId: text("book_id").notNull().references(() => libraryBooks.id, { onDelete: "cascade" }),
    classId: text("class_id").references(() => classes.id, { onDelete: "set null" }),
    requestedAt: integer("requested_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    status: text("status", { enum: ["Pending", "Approved", "Ready for pickup", "Rejected"] }).notNull().default("Pending"),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("library_requests_school_student_book_uq").on(t.schoolId, t.studentId, t.bookId),
    index("library_requests_school_status_idx").on(t.schoolId, t.status),
  ],
);

export const libraryFines = sqliteTable(
  "library_fines",
  {
    id: id(),
    schoolId: schoolId(),
    loanId: text("loan_id").notNull().references(() => libraryLoans.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull().default(0),
    reason: text("reason").notNull().default(""),
    status: text("status", { enum: ["unpaid", "partial", "paid"] }).notNull().default("unpaid"),
    createdAt: createdAt(),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    index("library_fines_school_loan_idx").on(t.schoolId, t.loanId),
    index("library_fines_school_status_idx").on(t.schoolId, t.status),
  ],
);

export const inventoryItems = sqliteTable(
  "inventory_items",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    category: text("category").notNull().default("General"),
    quantity: integer("quantity").notNull().default(0),
    unitCost: integer("unit_cost").notNull().default(0),
    location: text("location").notNull().default(""),
    condition: text("condition").notNull().default("good"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("inventory_items_school_idx").on(t.schoolId, t.category)],
);

export const transportRoutes = sqliteTable(
  "transport_routes",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    vehicle: text("vehicle").notNull().default(""),
    driverName: text("driver_name").notNull().default(""),
    driverPhone: text("driver_phone").notNull().default(""),
    capacity: integer("capacity").notNull().default(15),
    stopsJson: text("stops_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    fee: integer("fee").notNull().default(0),
    isActive: bool("is_active", true),
    createdAt: createdAt(),
  },
  (t) => [index("transport_routes_school_idx").on(t.schoolId, t.isActive)],
);

export const transportAssignments = sqliteTable(
  "transport_assignments",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    routeId: text("route_id").notNull().references(() => transportRoutes.id, { onDelete: "cascade" }),
    pickupPoint: text("pickup_point").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("transport_assignments_school_route_idx").on(t.schoolId, t.routeId)],
);

export const hostels = sqliteTable(
  "hostels",
  {
    id: id(),
    schoolId: schoolId(),
    name: text("name").notNull(),
    gender: text("gender", { enum: ["male", "female", "mixed"] }).notNull().default("mixed"),
    capacity: integer("capacity").notNull().default(20),
    createdAt: createdAt(),
  },
  (t) => [index("hostels_school_idx").on(t.schoolId)],
);

export const hostelAllocations = sqliteTable(
  "hostel_allocations",
  {
    id: id(),
    schoolId: schoolId(),
    hostelId: text("hostel_id").notNull().references(() => hostels.id, { onDelete: "cascade" }),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    room: text("room").notNull().default(""),
    bed: text("bed").notNull().default(""),
    allocatedAt: integer("allocated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
    vacatedAt: integer("vacated_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("hostel_allocations_school_hostel_idx").on(t.schoolId, t.hostelId)],
);

export const clinicVisits = sqliteTable(
  "clinic_visits",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    visitDate: text("visit_date").notNull(),
    complaint: text("complaint").notNull(),
    diagnosis: text("diagnosis").notNull().default(""),
    treatment: text("treatment").notNull().default(""),
    temperature: text("temperature").notNull().default(""),
    attendedBy: text("attended_by").notNull().default(""),
    followUp: text("follow_up").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("clinic_visits_school_student_idx").on(t.schoolId, t.studentId, t.visitDate)],
);

export const disciplineRecords = sqliteTable(
  "discipline_records",
  {
    id: id(),
    schoolId: schoolId(),
    studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
    incidentDate: text("incident_date").notNull(),
    category: text("category").notNull().default("Conduct"),
    description: text("description").notNull(),
    actionTaken: text("action_taken").notNull().default(""),
    severity: text("severity", { enum: ["low", "medium", "high"] }).notNull().default("low"),
    reportedBy: text("reported_by").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("discipline_records_school_student_idx").on(t.schoolId, t.studentId, t.incidentDate)],
);

export const payrollItems = sqliteTable(
  "payroll_items",
  {
    id: id(),
    schoolId: schoolId(),
    staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    basic: integer("basic").notNull().default(0),
    allowances: integer("allowances").notNull().default(0),
    deductions: integer("deductions").notNull().default(0),
    net: integer("net").notNull().default(0),
    status: text("status", { enum: ["draft", "approved", "paid"] }).notNull().default("draft"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("payroll_items_uq").on(t.schoolId, t.staffId, t.month)],
);

export const demoResetLog = sqliteTable("demo_reset_log", {
  id: id(),
  ranAt: integer("ran_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  note: text("note").notNull().default(""),
});

/* -------------------------------------------------------------------------- */
/*  Inferred types                                                            */
/* -------------------------------------------------------------------------- */

export type Plan = typeof plans.$inferSelect;
export type School = typeof schools.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Guardian = typeof guardians.$inferSelect;
export type Staff = typeof staff.$inferSelect;
export type ClassRow = typeof classes.$inferSelect;
export type Arm = typeof arms.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type Term = typeof terms.$inferSelect;
export type AcademicSession = typeof academicSessions.$inferSelect;
export type Assessment = typeof assessments.$inferSelect;
export type ResultRemark = typeof resultRemarks.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type NewsPost = typeof newsPosts.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type Assignment = typeof assignments.$inferSelect;
export type Exam = typeof exams.$inferSelect;
export type ExamQuestion = typeof examQuestions.$inferSelect;
export type ExamAttempt = typeof examAttempts.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;

/** Raw SQL fragment helper used in partial indexes if needed later. */
export const nowSql = sql`(unixepoch() * 1000)`;
