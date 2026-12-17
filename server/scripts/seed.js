/**
 * Creates a demo account with sample applications.
 *   npm run seed            -> seeds the database in MONGODB_URI
 * Also used by `npm run dev:memory` so the in-memory database is not empty.
 * Re-running replaces the demo user's data; other users are untouched.
 */
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Application from '../src/models/Application.js';

export const DEMO_USER = { name: 'Demo User', email: 'demo@jobtrail.test', password: 'Demo1234' };

const daysFromNow = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

const SAMPLES = [
  { company: 'Acme Software', role: 'Software Developer Intern', status: 'interviewing', location: 'Remote', appliedDate: daysFromNow(-6), followUpDate: daysFromNow(0), notes: 'Take-home MERN assignment submitted; technical interview next.' },
  { company: 'Northwind Analytics', role: 'Full Stack Intern', status: 'applied', location: 'Bengaluru', jobUrl: 'https://example.com/jobs/northwind', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(-2) },
  { company: 'Contoso Health', role: 'Frontend Developer Intern', status: 'applied', location: 'Hyderabad', appliedDate: daysFromNow(-3), followUpDate: daysFromNow(4) },
  { company: 'Globex', role: 'Backend Intern (Node.js)', status: 'wishlist', location: 'Remote', salary: '₹25,000 / month' },
  { company: 'Initech', role: 'QA Automation Intern', status: 'rejected', location: 'Pune', appliedDate: daysFromNow(-30), notes: 'Rejected after the online test. Revise SQL joins.' },
  { company: 'Umbrella Systems', role: 'DevOps Intern', status: 'offer', location: 'Chennai', appliedDate: daysFromNow(-25), salary: '₹30,000 / month' },
  { company: 'Stark Digital', role: 'React Developer Intern', status: 'withdrawn', location: 'Mumbai', appliedDate: daysFromNow(-20) },
];

export async function seedDemoData() {
  const existing = await User.findOne({ email: DEMO_USER.email });
  if (existing) {
    await Application.deleteMany({ user: existing._id });
    await existing.deleteOne();
  }
  const user = await User.create(DEMO_USER);
  await Application.insertMany(SAMPLES.map((a) => ({ ...a, user: user._id })));
  return { user, count: SAMPLES.length };
}

// Run directly: node scripts/seed.js
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: env, assertEnv } = await import('../src/config/env.js');
  assertEnv(['mongoUri']);
  await mongoose.connect(env.mongoUri);
  const { count } = await seedDemoData();
  console.log(`Seeded ${count} applications for ${DEMO_USER.email} (password: ${DEMO_USER.password})`);
  await mongoose.disconnect();
}
