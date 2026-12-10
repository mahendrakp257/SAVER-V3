import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  calculateDistanceKm,
  calculateMiniTruckFee,
  getCompartmentMeta,
  getEffectiveUnitPrice,
  isSafeImageUrl,
  recalculateListingRating,
  roundCurrency,
  routeMaterialToCompartment,
} from './src/marketplace/logic';
import {
  DEMO_SELLER_USER_ID,
  SEED_LISTINGS,
  SEED_MESSAGES,
  SEED_RESERVATIONS,
  SEED_REVIEWS,
  SEED_USERS,
} from './src/marketplace/seed';
import {
  CompartmentId,
  ConditionGrade,
  ListingMessage,
  ListingStatus,
  MaterialListing,
  NearbyAlert,
  PublicUserProfile,
  ReservationRecord,
  ScanMaterialResult,
  SellerReview,
  UserRole,
} from './src/marketplace/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'marketplace-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface StoredUser extends PublicUserProfile {
  passwordHash?: string;
}

interface StoreData {
  listings: MaterialListing[];
  reservations: ReservationRecord[];
  messages: ListingMessage[];
  alerts: NearbyAlert[];
  reviews: SellerReview[];
  users: StoredUser[];
  adminPasswordHash?: string;
}

interface SessionPayload {
  userId: string;
  role: UserRole;
  name: string;
  exp: number;
}

const VALID_COMPARTMENTS: CompartmentId[] = [
  'masonry',
  'carpentry',
  'flooring',
  'plumbing',
  'electrical',
  'painting',
  'other',
];

const VALID_CONDITIONS: ConditionGrade[] = [
  'Brand New',
  'Unused Surplus',
  'Slightly Used',
  'Reusable',
];

const VALID_LISTING_STATUSES: ListingStatus[] = ['available', 'sold', 'unavailable'];

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const bufSig = Buffer.from(sig, 'utf-8');
  const bufExpected = Buffer.from(expectedSig, 'utf-8');
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionPayload;
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerSession(req: express.Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifySessionToken(header.slice(7).trim());
}

function toPublicUser(user: StoredUser): PublicUserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    siteName: user.siteName,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function getInitialStore(): StoreData {
  return {
    listings: [...SEED_LISTINGS],
    reservations: [...SEED_RESERVATIONS],
    messages: [...SEED_MESSAGES],
    alerts: [],
    reviews: [...SEED_REVIEWS],
    users: SEED_USERS.map((u) => ({ ...u })),
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = getInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;

    const normalizedListings = Array.isArray(parsed.listings)
      ? parsed.listings.map((item) => {
          const meta = getCompartmentMeta(
            VALID_COMPARTMENTS.includes(item.compartment) ? item.compartment : 'masonry'
          );
          const safePrimary =
            typeof item.imageUrl === 'string' && isSafeImageUrl(item.imageUrl)
              ? item.imageUrl
              : meta.imageUrl;
          const safeImages =
            Array.isArray(item.images) && item.images.length > 0
              ? item.images.filter((url): url is string => typeof url === 'string' && isSafeImageUrl(url))
              : [safePrimary];
          return {
            ...item,
            compartment: VALID_COMPARTMENTS.includes(item.compartment)
              ? item.compartment
              : routeMaterialToCompartment(item.title, item.description),
            conditionGrade: VALID_CONDITIONS.includes(item.conditionGrade)
              ? item.conditionGrade
              : ('Unused Surplus' as ConditionGrade),
            status: VALID_LISTING_STATUSES.includes(item.status as ListingStatus)
              ? (item.status as ListingStatus)
              : ('available' as ListingStatus),
            description:
              typeof item.description === 'string'
                ? item.description
                : 'Surplus construction material verified for direct site pickup.',
            invoiceVerified: Boolean(item.invoiceVerified),
            imageUrl: safeImages[0] ?? safePrimary,
            images: safeImages.length > 0 ? safeImages : [safePrimary],
            sellerRating:
              Number.isFinite(Number(item.sellerRating)) && Number(item.sellerRating) > 0
                ? Number(item.sellerRating)
                : 4.8,
            sellerReviewCount:
              Number.isFinite(Number(item.sellerReviewCount)) &&
              Number(item.sellerReviewCount) >= 0
                ? Number(item.sellerReviewCount)
                : 1,
          };
        })
      : [...SEED_LISTINGS];

    const hasLegacyUsdSeed = normalizedListings.some(
      (item) => item.id === 'lst-cement-101' && item.sellingPricePerUnit < 50
    );
    if (hasLegacyUsdSeed) {
      const fresh = getInitialStore();
      writeStore(fresh);
      return fresh;
    }

    return {
      listings: normalizedListings,
      reservations: Array.isArray(parsed.reservations)
        ? parsed.reservations
        : [...SEED_RESERVATIONS],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [...SEED_MESSAGES],
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [...SEED_REVIEWS],
      users:
        Array.isArray(parsed.users) && parsed.users.length > 0
          ? parsed.users
          : SEED_USERS.map((u) => ({ ...u })),
      adminPasswordHash:
        typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : undefined,
    };
  } catch (err) {
    console.error('Failed to read marketplace store, resetting to seed:', err);
    return getInitialStore();
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function isAdminConfigured(store: StoreData): boolean {
  return Boolean(process.env.SAVER_ADMIN_PASSCODE?.trim() || store.adminPasswordHash);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/listings', (_req, res) => {
    const store = readStore();
    res.json({
      listings: store.listings,
      reservations: store.reservations,
      messages: store.messages,
      alerts: store.alerts,
      reviews: store.reviews,
      users: store.users.map(toPublicUser),
      adminConfigured: isAdminConfigured(store),
    });
  });

  // --- AUTHENTICATION & USER PROFILES ---
  app.get('/api/auth/status', (req, res) => {
    const store = readStore();
    const session = extractBearerSession(req);
    const user = session
      ? store.users.find((u) => u.id === session.userId)
      : undefined;
    res.json({
      adminConfigured: isAdminConfigured(store),
      sessionUser: user
        ? toPublicUser(user)
        : session?.role === 'admin'
          ? {
              id: session.userId,
              name: session.name,
              email: 'admin@saver.local',
              phone: 'Platform Moderator',
              siteName: 'SAVER Trust & Safety',
              role: 'admin' as UserRole,
              createdAt: new Date().toISOString(),
            }
          : null,
    });
  });

  app.post('/api/auth/demo-session', (_req, res) => {
    const store = readStore();
    let demoUser = store.users.find((u) => u.id === DEMO_SELLER_USER_ID);
    if (!demoUser) {
      demoUser = {
        ...SEED_USERS[0],
      };
      store.users.unshift(demoUser);
      writeStore(store);
    }
    const token = signSessionToken({
      userId: demoUser.id,
      role: demoUser.role === 'admin' ? 'both' : demoUser.role,
      name: demoUser.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    res.json({ token, user: toPublicUser(demoUser) });
  });

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      siteName?: string;
      role?: UserRole;
    };

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 32) : '';
    const siteName =
      typeof body.siteName === 'string' && body.siteName.trim()
        ? body.siteName.trim().slice(0, 80)
        : 'Active Site';
    const role: UserRole =
      body.role === 'buyer' || body.role === 'seller' || body.role === 'both'
        ? body.role
        : 'both';

    if (!name || !email.includes('@')) {
      res.status(400).json({ error: 'Enter your name and a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    const user: StoredUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      email,
      phone: phone || 'Verified on Gate Pass',
      siteName,
      role,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    store.users.unshift(user);
    writeStore(store);

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      name: user.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { email?: string; password?: string };
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      role: user.role === 'admin' ? 'both' : user.role,
      name: user.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.json({ token, user: toPublicUser(user) });
  });

  app.patch('/api/auth/profile', (req, res) => {
    const session = extractBearerSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in required to update your profile.' });
      return;
    }

    const body = req.body as {
      name?: string;
      phone?: string;
      siteName?: string;
      role?: UserRole;
    };

    const store = readStore();
    const idx = store.users.findIndex((u) => u.id === session.userId);
    if (idx === -1) {
      res.status(404).json({ error: 'Account profile not found.' });
      return;
    }

    const current = store.users[idx];
    const nextRole: UserRole =
      body.role === 'buyer' || body.role === 'seller' || body.role === 'both'
        ? body.role
        : current.role;

    const updated: StoredUser = {
      ...current,
      name:
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 60)
          : current.name,
      phone:
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim().slice(0, 32)
          : current.phone,
      siteName:
        typeof body.siteName === 'string' && body.siteName.trim()
          ? body.siteName.trim().slice(0, 80)
          : current.siteName,
      role: nextRole,
    };

    store.users[idx] = updated;
    writeStore(store);

    const token = signSessionToken({
      userId: updated.id,
      role: session.role === 'admin' ? 'admin' : updated.role,
      name: updated.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.json({ token, user: toPublicUser(updated) });
  });

  // One-time Admin bootstrap route when SAVER_ADMIN_PASSCODE env var is unset
  app.post('/api/auth/claim-admin', (req, res) => {
    const body = req.body as { passcode?: string; name?: string };
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const adminName =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 60)
        : 'Marketplace Moderator';

    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Choose an admin passcode between 6 and 128 characters.' });
      return;
    }

    const store = readStore();
    if (isAdminConfigured(store)) {
      res.status(409).json({ error: 'Admin access is already configured. Sign in with your passcode.' });
      return;
    }

    store.adminPasswordHash = hashPassword(passcode);
    writeStore(store);

    const adminProfile: PublicUserProfile = {
      id: 'usr-admin-moderator',
      name: adminName,
      email: 'admin@saver.local',
      phone: 'Trust & Safety Desk',
      siteName: 'SAVER Moderation Console',
      role: 'admin',
      createdAt: new Date().toISOString(),
    };

    const token = signSessionToken({
      userId: adminProfile.id,
      role: 'admin',
      name: adminProfile.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.status(201).json({ token, user: adminProfile, adminConfigured: true });
  });

  app.post('/api/auth/admin-login', (req, res) => {
    const body = req.body as { passcode?: string };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const store = readStore();

    const envPasscode = process.env.SAVER_ADMIN_PASSCODE?.trim();
    let valid = false;
    if (envPasscode) {
      valid = passcode.length > 0 && timingSafeEqualString(passcode, envPasscode);
    } else if (store.adminPasswordHash) {
      valid = verifyPassword(passcode, store.adminPasswordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }

    const adminProfile: PublicUserProfile = {
      id: 'usr-admin-moderator',
      name: 'Marketplace Moderator',
      email: 'admin@saver.local',
      phone: 'Trust & Safety Desk',
      siteName: 'SAVER Moderation Console',
      role: 'admin',
      createdAt: new Date().toISOString(),
    };

    const token = signSessionToken({
      userId: adminProfile.id,
      role: 'admin',
      name: adminProfile.name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.json({ token, user: adminProfile });
  });

  // --- LISTINGS CRUD ---
  app.post('/api/listings', (req, res) => {
    const session = extractBearerSession(req);
    const body = req.body as Partial<MaterialListing>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 140) {
      res.status(400).json({ error: 'Provide a valid material name (1–140 characters).' });
      return;
    }

    const compartment: CompartmentId = VALID_COMPARTMENTS.includes(
      body.compartment as CompartmentId
    )
      ? (body.compartment as CompartmentId)
      : routeMaterialToCompartment(title);

    const quantityAvailable = Number(body.quantityAvailable);
    const marketPricePerUnit = Number(body.marketPricePerUnit);
    const sellingPricePerUnit = Number(body.sellingPricePerUnit);
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (!Number.isFinite(quantityAvailable) || quantityAvailable <= 0) {
      res.status(400).json({ error: 'Quantity must be greater than zero.' });
      return;
    }
    if (!Number.isFinite(marketPricePerUnit) || marketPricePerUnit <= 0) {
      res.status(400).json({ error: 'Current market price must be greater than zero.' });
      return;
    }
    if (!Number.isFinite(sellingPricePerUnit) || sellingPricePerUnit < 0) {
      res.status(400).json({ error: 'Selling price must be zero or higher.' });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ error: 'Provide valid site coordinates for live location discovery.' });
      return;
    }

    const conditionGrade: ConditionGrade = VALID_CONDITIONS.includes(
      body.conditionGrade as ConditionGrade
    )
      ? (body.conditionGrade as ConditionGrade)
      : 'Brand New';

    const meta = getCompartmentMeta(compartment);
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 420)
        : `Surplus ${title} inspected on site and stored ready for buyer pickup or compact mini-truck dispatch.`;

    const requestedImages = Array.isArray(body.images)
      ? body.images.filter((url): url is string => typeof url === 'string' && isSafeImageUrl(url)).slice(0, 5)
      : [];
    const safePrimary =
      typeof body.imageUrl === 'string' && isSafeImageUrl(body.imageUrl)
        ? body.imageUrl
        : requestedImages[0] ?? meta.imageUrl;
    const gallery =
      requestedImages.length > 0
        ? Array.from(new Set([safePrimary, ...requestedImages])).slice(0, 5)
        : [safePrimary];

    const listing: MaterialListing = {
      id: `lst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      compartment,
      conditionGrade,
      status: 'available',
      quantityAvailable: Math.round(quantityAvailable),
      unit:
        typeof body.unit === 'string' && body.unit.trim()
          ? body.unit.trim().slice(0, 24)
          : 'units',
      marketPricePerUnit: roundCurrency(marketPricePerUnit),
      sellingPricePerUnit: roundCurrency(sellingPricePerUnit),
      allowPartialPickup: body.allowPartialPickup !== false,
      clearanceMode: Boolean(body.clearanceMode),
      clearanceDiscountPercent:
        Number.isFinite(Number(body.clearanceDiscountPercent))
          ? Math.max(5, Math.min(40, Number(body.clearanceDiscountPercent)))
          : 10,
      invoiceVerified: Boolean(body.invoiceVerified),
      sellerRating: 4.9,
      sellerReviewCount: 1,
      siteName:
        typeof body.siteName === 'string' && body.siteName.trim()
          ? body.siteName.trim().slice(0, 80)
          : 'Completed Residence Handover',
      ownerName:
        typeof body.ownerName === 'string' && body.ownerName.trim()
          ? body.ownerName.trim().slice(0, 60)
          : session?.name ?? 'Site Owner',
      ownerUserId: session?.userId ?? DEMO_SELLER_USER_ID,
      address:
        typeof body.address === 'string' && body.address.trim()
          ? body.address.trim().slice(0, 140)
          : `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      lat,
      lng,
      pickupWindow:
        typeof body.pickupWindow === 'string' && body.pickupWindow.trim()
          ? body.pickupWindow.trim().slice(0, 60)
          : 'Today 2:00 PM – 6:00 PM',
      imageUrl: gallery[0],
      images: gallery,
      co2KgPerUnit:
        Number.isFinite(Number(body.co2KgPerUnit)) && Number(body.co2KgPerUnit) > 0
          ? Number(body.co2KgPerUnit)
          : 15,
      weightKgPerUnit:
        Number.isFinite(Number(body.weightKgPerUnit)) && Number(body.weightKgPerUnit) > 0
          ? Number(body.weightKgPerUnit)
          : 18,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.listings.unshift(listing);
    writeStore(store);

    res.status(201).json({ listing });
  });

  app.patch('/api/listings/:id', (req, res) => {
    const session = extractBearerSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in required to edit listings.' });
      return;
    }

    const listingId = req.params.id;
    const store = readStore();
    const idx = store.listings.findIndex((item) => item.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const target = store.listings[idx];
    if (session.role !== 'admin' && target.ownerUserId !== session.userId) {
      res.status(403).json({ error: 'Only the listing owner or an admin can edit this lot.' });
      return;
    }

    const body = req.body as Partial<MaterialListing>;
    const nextStatus: ListingStatus = VALID_LISTING_STATUSES.includes(body.status as ListingStatus)
      ? (body.status as ListingStatus)
      : (target.status ?? 'available');

    const nextQuantity =
      body.quantityAvailable !== undefined && Number.isFinite(Number(body.quantityAvailable))
        ? Math.max(0, Math.round(Number(body.quantityAvailable)))
        : target.quantityAvailable;

    const nextSelling =
      body.sellingPricePerUnit !== undefined && Number.isFinite(Number(body.sellingPricePerUnit))
        ? roundCurrency(Math.max(0, Number(body.sellingPricePerUnit)))
        : target.sellingPricePerUnit;

    const nextCondition: ConditionGrade = VALID_CONDITIONS.includes(
      body.conditionGrade as ConditionGrade
    )
      ? (body.conditionGrade as ConditionGrade)
      : target.conditionGrade;

    const updated: MaterialListing = {
      ...target,
      title:
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 140)
          : target.title,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 420)
          : target.description,
      quantityAvailable: nextQuantity,
      sellingPricePerUnit: nextSelling,
      conditionGrade: nextCondition,
      status: nextStatus,
      clearanceMode:
        body.clearanceMode !== undefined ? Boolean(body.clearanceMode) : target.clearanceMode,
      invoiceVerified:
        body.invoiceVerified !== undefined
          ? Boolean(body.invoiceVerified)
          : target.invoiceVerified,
    };

    store.listings[idx] = updated;
    writeStore(store);
    res.json({ listing: updated });
  });

  app.delete('/api/listings/:id', (req, res) => {
    const session = extractBearerSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in required to delete listings.' });
      return;
    }

    const listingId = req.params.id;
    const store = readStore();
    const target = store.listings.find((item) => item.id === listingId);
    if (!target) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    if (session.role !== 'admin' && target.ownerUserId !== session.userId) {
      res.status(403).json({ error: 'Only the listing owner or an admin can delete this lot.' });
      return;
    }

    store.listings = store.listings.filter((item) => item.id !== listingId);
    writeStore(store);
    res.json({ deletedId: listingId });
  });

  // --- CHAT, REPORTS, REVIEWS & ALERTS ---
  app.post('/api/listings/:id/messages', (req, res) => {
    const listingId = req.params.id;
    const body = req.body as {
      senderName?: string;
      senderRole?: 'buyer' | 'seller';
      text?: string;
      offerPricePerUnit?: number;
    };
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 400) {
      res.status(400).json({ error: 'Enter a message between 1 and 400 characters.' });
      return;
    }

    const store = readStore();
    const exists = store.listings.some((item) => item.id === listingId);
    if (!exists) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const offer =
      body.offerPricePerUnit !== undefined &&
      Number.isFinite(Number(body.offerPricePerUnit)) &&
      Number(body.offerPricePerUnit) > 0
        ? roundCurrency(Number(body.offerPricePerUnit))
        : undefined;

    const message: ListingMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      listingId,
      senderRole: body.senderRole === 'seller' ? 'seller' : 'buyer',
      senderName:
        typeof body.senderName === 'string' && body.senderName.trim()
          ? body.senderName.trim().slice(0, 60)
          : 'Active Site Buyer',
      text,
      offerPricePerUnit: offer,
      createdAt: new Date().toISOString(),
    };

    store.messages.push(message);
    writeStore(store);
    res.status(201).json({ message });
  });

  app.post('/api/listings/:id/report', (req, res) => {
    const listingId = req.params.id;
    const store = readStore();
    const idx = store.listings.findIndex((item) => item.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const updated: MaterialListing = {
      ...store.listings[idx],
      reportCount: (store.listings[idx].reportCount ?? 0) + 1,
    };
    store.listings[idx] = updated;
    writeStore(store);
    res.json({ listing: updated });
  });

  app.post('/api/listings/:id/reviews', (req, res) => {
    const session = extractBearerSession(req);
    const listingId = req.params.id;
    const body = req.body as {
      reviewerName?: string;
      rating?: number;
      qualityRating?: number;
      communicationRating?: number;
      comment?: string;
    };

    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating) || 5)));
    const qualityRating = Math.max(
      1,
      Math.min(5, Math.round(Number(body.qualityRating) || rating))
    );
    const communicationRating = Math.max(
      1,
      Math.min(5, Math.round(Number(body.communicationRating) || rating))
    );

    if (!comment || comment.length > 400) {
      res.status(400).json({ error: 'Write a review comment between 1 and 400 characters.' });
      return;
    }

    const store = readStore();
    const idx = store.listings.findIndex((item) => item.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const targetListing = store.listings[idx];
    const review: SellerReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      listingId,
      sellerName: targetListing.ownerName,
      reviewerName:
        typeof body.reviewerName === 'string' && body.reviewerName.trim()
          ? body.reviewerName.trim().slice(0, 60)
          : session?.name ?? 'Verified Site Buyer',
      rating,
      qualityRating,
      communicationRating,
      comment,
      reportCount: 0,
      status: 'published',
      createdAt: new Date().toISOString(),
    };

    store.reviews.unshift(review);
    const stats = recalculateListingRating(store.reviews, targetListing);
    const updatedListing: MaterialListing = {
      ...targetListing,
      sellerRating: stats.sellerRating,
      sellerReviewCount: stats.sellerReviewCount,
    };
    store.listings[idx] = updatedListing;
    writeStore(store);

    res.status(201).json({ review, listing: updatedListing });
  });

  app.post('/api/reviews/:id/report', (req, res) => {
    const reviewId = req.params.id;
    const store = readStore();
    const idx = store.reviews.findIndex((rev) => rev.id === reviewId);
    if (idx === -1) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }

    const updated: SellerReview = {
      ...store.reviews[idx],
      reportCount: (store.reviews[idx].reportCount ?? 0) + 1,
    };
    store.reviews[idx] = updated;
    writeStore(store);
    res.json({ review: updated });
  });

  // --- ADMIN MODERATION ENDPOINTS ---
  app.post('/api/admin/listings/:id/clear-reports', (req, res) => {
    const session = extractBearerSession(req);
    if (!session || session.role !== 'admin') {
      res.status(403).json({ error: 'Admin sign-in required for moderation actions.' });
      return;
    }

    const listingId = req.params.id;
    const store = readStore();
    const idx = store.listings.findIndex((item) => item.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const updated: MaterialListing = {
      ...store.listings[idx],
      reportCount: 0,
    };
    store.listings[idx] = updated;
    writeStore(store);
    res.json({ listing: updated });
  });

  app.post('/api/admin/reviews/:id/moderate', (req, res) => {
    const session = extractBearerSession(req);
    if (!session || session.role !== 'admin') {
      res.status(403).json({ error: 'Admin sign-in required to moderate reviews.' });
      return;
    }

    const reviewId = req.params.id;
    const body = req.body as { action?: 'dismiss' | 'hide' };
    const store = readStore();
    const idx = store.reviews.findIndex((rev) => rev.id === reviewId);
    if (idx === -1) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }

    const current = store.reviews[idx];
    const updatedReview: SellerReview =
      body.action === 'hide'
        ? { ...current, status: 'hidden', reportCount: 0 }
        : { ...current, reportCount: 0, status: 'published' };
    store.reviews[idx] = updatedReview;

    // Recalculate listing rating if review visibility changed
    let updatedListing: MaterialListing | undefined;
    const listingIdx = store.listings.findIndex((l) => l.id === current.listingId);
    if (listingIdx !== -1) {
      const stats = recalculateListingRating(store.reviews, store.listings[listingIdx]);
      updatedListing = {
        ...store.listings[listingIdx],
        sellerRating: stats.sellerRating,
        sellerReviewCount: stats.sellerReviewCount,
      };
      store.listings[listingIdx] = updatedListing;
    }

    writeStore(store);
    res.json({ review: updatedReview, listing: updatedListing });
  });

  app.post('/api/alerts', (req, res) => {
    const body = req.body as {
      compartment?: CompartmentId | 'all';
      maxRadiusKm?: number;
      keyword?: string;
    };
    const compartment: CompartmentId | 'all' =
      body.compartment === 'all' ||
      VALID_COMPARTMENTS.includes(body.compartment as CompartmentId)
        ? (body.compartment as CompartmentId | 'all')
        : 'all';

    const maxRadiusKm = Math.max(1, Math.min(100, Math.round(Number(body.maxRadiusKm) || 10)));
    const keyword = typeof body.keyword === 'string' ? body.keyword.trim().slice(0, 80) : '';

    const alert: NearbyAlert = {
      id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      compartment,
      maxRadiusKm,
      keyword,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.alerts.unshift(alert);
    writeStore(store);
    res.status(201).json({ alert });
  });

  app.post('/api/reservations', (req, res) => {
    const body = req.body as {
      listingId?: string;
      quantityReserved?: number;
      deliveryMethod?: 'self-pickup' | 'mini-truck';
      buyerSiteName?: string;
      buyerContact?: string;
      buyerLat?: number;
      buyerLng?: number;
    };

    const listingId = typeof body.listingId === 'string' ? body.listingId : '';
    const quantityReserved = Math.round(Number(body.quantityReserved));
    if (!listingId || !Number.isFinite(quantityReserved) || quantityReserved <= 0) {
      res.status(400).json({ error: 'Select a valid listing and quantity.' });
      return;
    }

    const store = readStore();
    const targetIdx = store.listings.findIndex((item) => item.id === listingId);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Material lot not found.' });
      return;
    }

    const target = store.listings[targetIdx];
    if ((target.status ?? 'available') !== 'available') {
      res.status(409).json({ error: 'This material lot is marked as sold or unavailable.' });
      return;
    }
    if (target.quantityAvailable < quantityReserved) {
      res.status(409).json({
        error: `Only ${target.quantityAvailable} ${target.unit} remaining in this lot.`,
      });
      return;
    }

    const deliveryMethod =
      body.deliveryMethod === 'mini-truck' ? 'mini-truck' : 'self-pickup';
    const buyerLat = Number.isFinite(Number(body.buyerLat))
      ? Number(body.buyerLat)
      : 12.9716;
    const buyerLng = Number.isFinite(Number(body.buyerLng))
      ? Number(body.buyerLng)
      : 77.5946;

    const unitPricePaid = getEffectiveUnitPrice(target);
    const distKm = calculateDistanceKm(
      { lat: buyerLat, lng: buyerLng },
      { lat: target.lat, lng: target.lng }
    );
    const deliveryFee =
      deliveryMethod === 'mini-truck'
        ? calculateMiniTruckFee(distKm, quantityReserved * target.weightKgPerUnit)
        : 0;
    const totalPaid = roundCurrency(unitPricePaid * quantityReserved + deliveryFee);

    const remainingQty = target.quantityAvailable - quantityReserved;
    const updatedListing: MaterialListing = {
      ...target,
      quantityAvailable: remainingQty,
      status: remainingQty === 0 ? 'sold' : (target.status ?? 'available'),
    };
    store.listings[targetIdx] = updatedListing;

    const reservation: ReservationRecord = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderCode: `SVR-${Math.floor(1000 + Math.random() * 9000)}`,
      listingId: target.id,
      materialTitle: target.title,
      compartment: target.compartment,
      quantityReserved,
      unit: target.unit,
      unitPricePaid,
      deliveryMethod,
      deliveryFee,
      totalPaid,
      buyerSiteName:
        typeof body.buyerSiteName === 'string' && body.buyerSiteName.trim()
          ? body.buyerSiteName.trim().slice(0, 80)
          : 'Active Construction Site',
      buyerContact:
        typeof body.buyerContact === 'string' && body.buyerContact.trim()
          ? body.buyerContact.trim().slice(0, 40)
          : 'Site Supervisor',
      pickupAddress: target.address,
      lat: target.lat,
      lng: target.lng,
      createdAt: new Date().toISOString(),
    };
    store.reservations.unshift(reservation);
    writeStore(store);

    res.status(201).json({ listing: updatedListing, reservation });
  });

  app.post('/api/scan-material', async (req, res) => {
    const body = req.body as {
      imageBase64?: string;
      mimeType?: string;
      note?: string;
    };

    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.startsWith('image/')
        ? body.mimeType
        : 'image/jpeg';
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (!imageBase64 && !note) {
      res.status(400).json({
        error: 'Upload a material photo or enter a short material note to scan.',
      });
      return;
    }

    const apiKey =
      process.env.OPEN_ROUTER_KEY?.trim() || process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'OPEN_ROUTER_KEY is not configured in .env to enable AI scanning.',
      });
      return;
    }

    try {
      const userContent: Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      > = [
        {
          type: 'text',
          text: `Inspect this leftover construction, renovation, or building hardware material${note ? ` (owner note: "${note}")` : ''}.
Identify the exact item (e.g., cement bags, TMT rebar, tiles, pipes, cables, paint, cabinet/door handles, hinges, locks, plywood, fixtures, etc.).
Classify "compartment" strictly as one of:
- "masonry" (cement bags, bricks, sand, AAC concrete blocks, mortar)
- "carpentry" (pine lumber, framing wood, plywood sheets, doors, shuttering, cabinet/door handles & wood hardware)
- "flooring" (ceramic/porcelain tiles, marble, granite, exterior pavers)
- "plumbing" (PVC/CPVC pipes, taps, brass valves, bathroom fittings)
- "electrical" (FR copper cables, switches, sockets, breakers, lighting fixtures)
- "painting" (interior/exterior emulsion paint, primers, wall putty, rollers)
- "other" (TMT steel rebar, structural angles, steel beams, mesh, metal hardware, fasteners)
Classify "conditionGrade" strictly as one of: "Brand New", "Unused Surplus", "Slightly Used", or "Reusable".
Estimate realistic Indian market retail selling price range per unit in Indian Rupees (INR) — NEVER USD:
- "marketPriceMin": lowest typical market selling price per unit in India (INR)
- "marketPriceMax": highest typical market selling price per unit in India (INR)
- "currentMarketPrice": typical midpoint market selling price per unit in India (INR)
- "recommendedResalePrice": competitive discounted surplus selling price per unit in INR
Return ONLY a valid raw JSON object with exact keys:
materialName, compartment, detectedQuantity, unit, conditionGrade, marketPriceMin, marketPriceMax, currentMarketPrice, recommendedResalePrice, weightKgPerUnit, co2KgPerUnit, confidenceNote.`,
        },
      ];

      if (imageBase64) {
        const imageDataUrl = imageBase64.startsWith('data:')
          ? imageBase64
          : `data:${mimeType};base64,${imageBase64}`;
        userContent.push({
          type: 'image_url',
          image_url: { url: imageDataUrl },
        });
      }

      const customModel = process.env.OPEN_ROUTER_MODEL?.trim();
      const candidateModels = Array.from(
        new Set([
          ...(customModel ? [customModel] : []),
          'nvidia/nemotron-3.5-super-vl:free',
          'google/gemma-4-26b-a4b-it:free',
          'google/gemma-4-31b-it:free',
          'particle-ai/particle-1:free',
          'openrouter/free',
        ])
      );

      let responseText = '';
      let lastModelError: unknown = null;

      for (const model of candidateModels) {
        const controller = new AbortController();
        const timerId = setTimeout(() => controller.abort(), 16_000);
        try {
          const orResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'http://localhost:3000',
              'X-Title': 'SAVER Marketplace',
            },
            body: JSON.stringify({
              model,
              temperature: 0.2,
              messages: [
                {
                  role: 'system',
                  content:
                    'You are an Indian construction quantity surveyor for SAVER, an Indian surplus building materials resale platform. Always estimate prices in Indian Rupees (INR) matching Indian hardware and construction market rates. Output ONLY a raw JSON object with no markdown fences or extra text.',
                },
                {
                  role: 'user',
                  content: userContent,
                },
              ],
            }),
            signal: controller.signal,
          });

          const rawBody = await orResponse.text();
          if (!orResponse.ok) {
            let errMsg = `OpenRouter ${model} failed (HTTP ${orResponse.status})`;
            try {
              const errJson = JSON.parse(rawBody) as { error?: { message?: string } };
              if (errJson?.error?.message) errMsg = errJson.error.message;
            } catch {
              // keep HTTP error summary
            }
            throw new Error(errMsg);
          }

          const completion = JSON.parse(rawBody) as {
            choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
          };
          const rawContent = completion.choices?.[0]?.message?.content;
          const contentText =
            typeof rawContent === 'string'
              ? rawContent.trim()
              : Array.isArray(rawContent)
                ? rawContent
                    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
                    .join('')
                    .trim()
                : '';

          if (!contentText) {
            throw new Error(`Empty response from ${model}.`);
          }

          const jsonCandidate = contentText
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const firstBrace = jsonCandidate.indexOf('{');
          const lastBrace = jsonCandidate.lastIndexOf('}');
          const extracted =
            firstBrace !== -1 && lastBrace > firstBrace
              ? jsonCandidate.slice(firstBrace, lastBrace + 1)
              : jsonCandidate;

          JSON.parse(extracted);
          responseText = extracted;
          break;
        } catch (err) {
          lastModelError = err;
          console.warn(
            `OpenRouter scan fallback from ${model}:`,
            err instanceof Error ? err.message : err
          );
        } finally {
          clearTimeout(timerId);
        }
      }

      if (!responseText) {
        throw lastModelError instanceof Error
          ? lastModelError
          : new Error('Unable to analyze material with OpenRouter API.');
      }

      const parsed = JSON.parse(responseText) as Partial<ScanMaterialResult>;

      const materialName =
        typeof parsed.materialName === 'string' && parsed.materialName.trim()
          ? parsed.materialName.trim()
          : note || 'Recovered Construction Material';

      const compartment: CompartmentId = VALID_COMPARTMENTS.includes(
        parsed.compartment as CompartmentId
      )
        ? (parsed.compartment as CompartmentId)
        : routeMaterialToCompartment(materialName, parsed.confidenceNote);

      const conditionGrade: ConditionGrade = VALID_CONDITIONS.includes(
        parsed.conditionGrade as ConditionGrade
      )
        ? (parsed.conditionGrade as ConditionGrade)
        : 'Brand New';

      const fallbackMarket = Math.round(
        Math.max(5, Number(parsed.currentMarketPrice) || 950)
      );
      const parsedMin = Number(parsed.marketPriceMin);
      const parsedMax = Number(parsed.marketPriceMax);
      let marketPriceMin =
        Number.isFinite(parsedMin) && parsedMin > 0
          ? Math.round(parsedMin)
          : Math.round(Math.max(1, fallbackMarket * 0.85));
      let marketPriceMax =
        Number.isFinite(parsedMax) && parsedMax > 0
          ? Math.round(parsedMax)
          : Math.round(Math.max(marketPriceMin, fallbackMarket * 1.15));
      if (marketPriceMax < marketPriceMin) {
        [marketPriceMin, marketPriceMax] = [marketPriceMax, marketPriceMin];
      }
      const rawMid = Number(parsed.currentMarketPrice);
      const currentMarketPrice = Math.round(
        Math.min(
          marketPriceMax,
          Math.max(
            marketPriceMin,
            Number.isFinite(rawMid) && rawMid > 0
              ? rawMid
              : Math.round((marketPriceMin + marketPriceMax) / 2)
          )
        )
      );
      const recommendedResalePrice = Math.round(
        Math.min(
          currentMarketPrice * 0.9,
          Math.max(1, Number(parsed.recommendedResalePrice) || currentMarketPrice * 0.7)
        )
      );

      const result: ScanMaterialResult = {
        materialName,
        compartment,
        detectedQuantity: Math.max(1, Math.round(Number(parsed.detectedQuantity) || 12)),
        unit:
          typeof parsed.unit === 'string' && parsed.unit.trim()
            ? parsed.unit.trim()
            : 'units',
        conditionGrade,
        marketPriceMin,
        marketPriceMax,
        currentMarketPrice,
        recommendedResalePrice,
        weightKgPerUnit: Math.max(1, Math.round(Number(parsed.weightKgPerUnit) || 18)),
        co2KgPerUnit: Math.max(1, Math.round(Number(parsed.co2KgPerUnit) || 14)),
        confidenceNote:
          typeof parsed.confidenceNote === 'string' && parsed.confidenceNote.trim()
            ? parsed.confidenceNote.trim()
            : 'Verified surplus batch suitable for immediate site pickup.',
      };

      res.json(result);
    } catch (err: unknown) {
      let message =
        err instanceof Error ? err.message : 'Unable to scan material with OpenRouter API.';
      try {
        const parsedErr = JSON.parse(message) as { error?: { message?: string } };
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // Not a JSON-wrapped error string
      }
      console.error('OpenRouter scan error:', err);
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SAVER server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
