import mongoose from 'mongoose';

export const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn'];

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'wishlist' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    salary: { type: String, trim: true, maxlength: 50, default: '' },
    appliedDate: { type: Date, default: null },
    followUpDate: { type: Date, default: null },
    notes: { type: String, maxlength: 2000, default: '' },
  },
  { timestamps: true },
);

// Most queries are "this user's applications, filtered by status, newest first".
applicationSchema.index({ user: 1, status: 1, updatedAt: -1 });

applicationSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('Application', applicationSchema);
