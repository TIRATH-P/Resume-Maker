import { Schema, model } from 'mongoose';
import { AVAILABILITY, PROJECT_STATUSES, ROLES } from '@resume/shared';

const str = { type: String, default: '' };
const need = { type: String, required: true };

const userSchema = new Schema(
  {
    name: need,
    email: { type: String, required: true, unique: true },
    passwordHash: need,
    role: { type: String, enum: ROLES, required: true },
    developerId: { type: Schema.Types.ObjectId, ref: 'Developer', default: null },
  },
  { timestamps: true },
);

const developerSchema = new Schema(
  {
    name: need,
    title: need,
    experience: str,
    education: str,
    synopsis: [String],
    certifications: [{ _id: false, name: need, url: str }],
    skills: [{ _id: false, group: need, items: [String] }],
    aiTools: [{ _id: false, name: need, usage: str, level: str }],
    availability: { type: String, enum: [...AVAILABILITY, null], default: null },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const projectSchema = new Schema(
  {
    developerId: { type: Schema.Types.ObjectId, ref: 'Developer', required: true, index: true },
    name: need,
    role: need,
    description: str,
    responsibilities: [String],
    technologies: [String],
    kind: { type: String, enum: ['client', 'demo'], required: true },
    status: { type: String, enum: PROJECT_STATUSES, required: true },
    revision: { type: Number, default: 0 },
    confirmedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    confirmedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const UserModel = model('User', userSchema);
export const DeveloperModel = model('Developer', developerSchema);
export const ProjectModel = model('Project', projectSchema);

const requestSchema = new Schema(
  {
    client: need,
    dueDate: str,
    role: str,
    minYears: { type: Number, default: null },
    jdText: need,
    requirements: [{ _id: false, id: need, text: need, priority: { type: String, enum: ['must', 'nice'], required: true }, anyOf: [String], quote: str }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const resumeSchema = new Schema(
  {
    developerId: { type: Schema.Types.ObjectId, ref: 'Developer', required: true, index: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'Request', default: null },
    title: need,
    synopsis: [String],
    projectIds: [{ type: Schema.Types.ObjectId, ref: 'Project' }],
    gaps: [{ _id: false, requirement: need, choice: { type: String, enum: ['propose', 'leave_out'], required: true }, text: String }],
    aiWording: { synopsis: { type: Boolean, default: false }, projectIds: [String] },
    /** Null on a new resume for a client, until the sample projects are written. */
    samples: { type: Schema.Types.Mixed, default: [] },
    tailored: { type: Schema.Types.Mixed, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const questionSchema = new Schema(
  {
    developerId: { type: Schema.Types.ObjectId, ref: 'Developer', required: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'Request', required: true },
    requirement: need,
    text: need,
    idea: str,
    reply: { type: String, enum: ['did_it', 'will_build', 'no', null], default: null },
    /** The developer's own words, kept beside the project that was written from them. */
    answer: { type: Schema.Types.Mixed, default: null },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    askedBy: need,
  },
  { timestamps: true },
);
questionSchema.index({ developerId: 1, requestId: 1, requirement: 1 }, { unique: true });

const documentSchema = new Schema(
  {
    developerId: { type: Schema.Types.ObjectId, ref: 'Developer', required: true, index: true },
    fileName: need,
    text: need,
    uploadedBy: need,
  },
  { timestamps: true },
);

const exportSchema = new Schema(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    format: { type: String, enum: ['pdf', 'docx'], required: true },
    fileName: need,
    /** The exact content and file, so later library edits never change what a client received. */
    snapshot: { type: Schema.Types.Mixed, required: true },
    file: { type: Buffer, required: true },
    createdByName: need,
  },
  { timestamps: true },
);

const aiRunSchema = new Schema(
  {
    task: need,
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    aiModel: str,
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    durationMs: { type: Number, required: true },
    ok: { type: Boolean, required: true },
  },
  { timestamps: true },
);

export const RequestModel = model('Request', requestSchema);
export const ResumeModel = model('Resume', resumeSchema);
export const QuestionModel = model('Question', questionSchema);
export const DocumentModel = model('Document', documentSchema);
export const ExportModel = model('Export', exportSchema);
export const AiRunModel = model('AiRun', aiRunSchema);
