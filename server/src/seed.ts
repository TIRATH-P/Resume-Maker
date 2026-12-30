import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { developerInput, projectInput } from '@resume/shared';
import { hashPassword } from './auth.ts';
import { DeveloperModel, ProjectModel, UserModel } from './models.ts';
import { tirath, tirathProjects } from './seedData.ts';

await mongoose.connect(process.env.MONGODB_URI!, { serverSelectionTimeoutMS: 5000 });
if ((await UserModel.exists({})) || (await DeveloperModel.exists({}))) {
  console.log('The database already has data, so nothing was added.');
} else {
  const developer = await DeveloperModel.create(developerInput.parse(tirath));
  // Imported from a PDF, so the developer still has to confirm each one.
  await ProjectModel.insertMany(tirathProjects.map((p) => ({ ...projectInput.parse(p), developerId: developer._id, status: 'needs_check' })));
  const accounts = [
    { name: 'Admin', email: 'admin@example.com', role: 'admin', developerId: null },
    { name: 'BDE', email: 'bde@example.com', role: 'bde', developerId: null },
    { name: 'Tirath', email: 'tirath@example.com', role: 'developer', developerId: developer._id },
  ] as const;
  console.log('Development accounts (passwords are shown only once):');
  for (const a of accounts) {
    const password = randomBytes(12).toString('base64url');
    await UserModel.create({ ...a, passwordHash: await hashPassword(password) });
    console.log(`  ${a.role.padEnd(10)} ${a.email.padEnd(22)} ${password}`);
  }
}
await mongoose.disconnect();
