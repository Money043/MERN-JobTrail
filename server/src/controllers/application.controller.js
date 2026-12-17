import Application, { STATUSES } from '../models/Application.js';
import ApiError from '../utils/ApiError.js';

const SORTS = {
  updated: { updatedAt: -1 },
  created: { createdAt: -1 },
  company: { company: 1, createdAt: -1 },
  followUp: { followUpDate: 1, updatedAt: -1 },
};

// User input goes into a RegExp, so special characters must be escaped.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every query is scoped to the signed-in user, so one user can never see another's data. */
async function findOwned(req) {
  const application = await Application.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!application) throw ApiError.notFound('Application not found');
  return application;
}

/**
 * Earliest follow-up first, with undated applications last. A plain ascending
 * sort would put them first, because MongoDB orders null before any date.
 */
async function findByFollowUp(filter, skip, limit) {
  const docs = await Application.aggregate([
    { $match: filter },
    { $addFields: { noFollowUp: { $eq: [{ $ifNull: ['$followUpDate', null] }, null] } } },
    { $sort: { noFollowUp: 1, ...SORTS.followUp } },
    { $skip: skip },
    { $limit: limit },
    { $project: { noFollowUp: 0 } },
  ]);
  // Hydrate so the response goes through the model's toJSON (id instead of _id).
  return docs.map((doc) => Application.hydrate(doc));
}

export async function listApplications(req, res) {
  const { status, search, sort, page, limit } = req.valid.query;

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    sort === 'followUp'
      ? findByFollowUp(filter, skip, limit)
      : Application.find(filter).sort(SORTS[sort]).skip(skip).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function getStats(req, res) {
  const grouped = await Application.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const { _id, count } of grouped) byStatus[_id] = count;

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

  // Follow-ups due today or earlier on applications that are still open.
  const endOfToday = new Date();
  endOfToday.setUTCHours(23, 59, 59, 999); // dates are stored as UTC midnight
  const followUpsDue = await Application.countDocuments({
    user: req.user._id,
    status: { $in: ['wishlist', 'applied', 'interviewing'] },
    followUpDate: { $ne: null, $lte: endOfToday },
  });

  res.json({ total, byStatus, followUpsDue });
}

export async function getApplication(req, res) {
  res.json(await findOwned(req));
}

export async function createApplication(req, res) {
  const data = { ...req.valid.body };
  // Moving straight to "applied" without a date most likely means "today".
  if (data.status === 'applied' && !data.appliedDate) data.appliedDate = new Date();

  const application = await Application.create({ ...data, user: req.user._id });
  res.status(201).location(`/api/applications/${application.id}`).json(application);
}

export async function updateApplication(req, res) {
  const application = await findOwned(req);
  const changes = req.valid.body;

  if (changes.status === 'applied' && !application.appliedDate && changes.appliedDate === undefined) {
    changes.appliedDate = new Date();
  }

  application.set(changes);
  await application.save();
  res.json(application);
}

export async function deleteApplication(req, res) {
  const application = await findOwned(req);
  await application.deleteOne();
  res.status(204).end();
}
