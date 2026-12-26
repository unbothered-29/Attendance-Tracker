import fs from "fs";
import path from "path";
import { cert, getApp, getApps, initializeApp, type App, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";

const USER_DAILY_LIMIT = 10;
const GLOBAL_DAILY_LIMIT = 200;
const RATE_LIMIT_COLLECTION = "rateLimits";

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RateLimitError";
  }
}

let cachedConfig: AppletFirebaseConfig | null = null;
let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let hasServiceAccount = false;

function readAppletFirebaseConfig(): AppletFirebaseConfig {
  if (cachedConfig) return cachedConfig;

  const candidatePaths = [
    path.join(process.cwd(), "firebase-applet-config.json"),
    path.join(process.cwd(), "..", "firebase-applet-config.json"),
  ];

  for (const configPath of candidatePaths) {
    try {
      if (fs.existsSync(configPath)) {
        const raw = fs.readFileSync(configPath, "utf8");
        cachedConfig = JSON.parse(raw) as AppletFirebaseConfig;
        return cachedConfig;
      }
    } catch {
      // Continue trying fallback locations
    }
  }

  cachedConfig = {};
  return cachedConfig;
}

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const projectId = typeof parsed.project_id === "string" ? parsed.project_id : (parsed.projectId as string | undefined);
    const clientEmail = typeof parsed.client_email === "string" ? parsed.client_email : (parsed.clientEmail as string | undefined);
    const rawPrivateKey = typeof parsed.private_key === "string" ? parsed.private_key : (parsed.privateKey as string | undefined);

    if (!projectId || !clientEmail || !rawPrivateKey) {
      return null;
    }

    return {
      projectId,
      clientEmail,
      privateKey: rawPrivateKey.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

function getAdminApp(): App {
  if (cachedApp) return cachedApp;

  if (getApps().length > 0) {
    cachedApp = getApp();
    hasServiceAccount = Boolean(parseServiceAccount());
    return cachedApp;
  }

  const appletConfig = readAppletFirebaseConfig();
  const serviceAccount = parseServiceAccount();
  hasServiceAccount = Boolean(serviceAccount);

  if (serviceAccount) {
    cachedApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId || appletConfig.projectId,
    });
  } else if (appletConfig.projectId) {
    cachedApp = initializeApp({
      projectId: appletConfig.projectId,
    });
  } else {
    cachedApp = initializeApp();
  }

  return cachedApp;
}

function getAdminFirestore(): Firestore {
  if (cachedDb) return cachedDb;

  const app = getAdminApp();
  const appletConfig = readAppletFirebaseConfig();
  const databaseId = appletConfig.firestoreDatabaseId?.trim();

  cachedDb = databaseId && databaseId !== "(default)"
    ? getFirestore(app, databaseId)
    : getFirestore(app);

  return cachedDb;
}

function extractBearerToken(req: any): string | null {
  const header = req?.headers?.authorization ?? req?.headers?.Authorization;
  const value = Array.isArray(header) ? header[0] : header;
  if (typeof value !== "string") return null;

  const match = value.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export async function verifyAuth(req: any, res: any): Promise<{ uid: string } | null> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: "Sign-in required. Please sign in to use AI timetable features.",
    });
    return null;
  }

  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token);
    if (!decoded?.uid) {
      res.status(401).json({
        error: "Invalid authentication session. Please sign in again.",
      });
      return null;
    }
    return { uid: decoded.uid };
  } catch {
    res.status(401).json({
      error: "Your session has expired or is invalid. Please sign in again.",
    });
    return null;
  }
}

export async function checkRateLimit(uid: string, res: any): Promise<boolean> {
  const db = getAdminFirestore();

  if (!hasServiceAccount && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error("Rate limiting unavailable: FIREBASE_SERVICE_ACCOUNT_KEY is not configured.");
    res.status(500).json({
      error: "Server rate limiting is not configured yet. Please set FIREBASE_SERVICE_ACCOUNT_KEY on the server.",
    });
    return false;
  }

  const dateKey = new Date().toISOString().slice(0, 10);
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, "_");

  const globalRef = db.collection(RATE_LIMIT_COLLECTION).doc(`global_${dateKey}`);
  const userRef = db.collection(RATE_LIMIT_COLLECTION).doc(`user_${safeUid}_${dateKey}`);

  try {
    await db.runTransaction(async (tx) => {
      const [globalSnap, userSnap] = await Promise.all([
        tx.get(globalRef),
        tx.get(userRef),
      ]);

      const globalData = globalSnap.data();
      const userData = userSnap.data();

      const globalCount = typeof globalData?.count === "number" ? globalData.count : 0;
      const userCount = typeof userData?.count === "number" ? userData.count : 0;

      if (globalCount >= GLOBAL_DAILY_LIMIT) {
        throw new RateLimitError(
          `The app has reached today's total AI limit (${GLOBAL_DAILY_LIMIT} requests/day). Please try again tomorrow or enter your timetable manually.`
        );
      }

      if (userCount >= USER_DAILY_LIMIT) {
        throw new RateLimitError(
          `You've reached your daily AI limit (${USER_DAILY_LIMIT} requests/day). Please try again tomorrow or enter your timetable manually.`
        );
      }

      tx.set(
        globalRef,
        {
          scope: "global",
          date: dateKey,
          count: globalCount + 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(
        userRef,
        {
          scope: "user",
          uid,
          date: dateKey,
          count: userCount + 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    return true;
  } catch (error: any) {
    if (error instanceof RateLimitError) {
      res.status(429).json({ error: error.message });
      return false;
    }

    console.error("Rate limit check failed:", error?.code || error?.message || "unknown error");
    res.status(500).json({
      error: "Unable to verify daily AI usage limit right now. Please try again later.",
    });
    return false;
  }
}
