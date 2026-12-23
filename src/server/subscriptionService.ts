/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Server-side FootBuzz Plus Subscription Engine.
 *
 * Security invariants:
 * - Verifies caller Firebase ID token against Google Identity Toolkit REST API.
 * - RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are strictly optional.
 * - When LIVE_PAYMENTS_ENABLED is not 'true', Razorpay initialization is skipped entirely and checkout is disabled.
 * - Live payments strictly disabled unless LIVE_PAYMENTS_ENABLED === 'true' AND merchant credentials are configured.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { SubscriptionRecord, SubscriptionStatus } from '../types/football.js';

interface FirebaseClientConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseApiKey(): string {
  if (process.env.FIREBASE_WEB_API_KEY) return process.env.FIREBASE_WEB_API_KEY;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseClientConfig;
      return cfg.apiKey || '';
    }
  } catch {
    // ignore read failure
  }
  return '';
}

const FIREBASE_API_KEY = loadFirebaseApiKey();
const EPHEMERAL_TEST_SECRET = crypto.randomBytes(32).toString('hex');

export interface OptionalRazorpayConfig {
  keyId: string;
  keySecret: string;
}

function isLivePaymentsFlagEnabled(): boolean {
  return process.env.LIVE_PAYMENTS_ENABLED === 'true';
}

/**
 * Lazily returns Razorpay credentials only when LIVE_PAYMENTS_ENABLED === 'true'
 * and both optional environment variables are set. Skips initialization completely otherwise.
 */
export function getRazorpayConfig(): OptionalRazorpayConfig | null {
  if (!isLivePaymentsFlagEnabled()) {
    return null;
  }
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) {
    return null;
  }
  return { keyId, keySecret };
}

function getSigningSecret(): string {
  const razorpayConfig = getRazorpayConfig();
  return razorpayConfig?.keySecret || EPHEMERAL_TEST_SECRET;
}

export function getSubscriptionServerConfig() {
  const parsedPrice = Number.parseInt(process.env.PLUS_PRICE_INR || '99', 10);
  const priceInr = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 99;
  const razorpayConfig = getRazorpayConfig();
  const razorpayConfigured = Boolean(razorpayConfig);
  const livePaymentsEnabled = isLivePaymentsFlagEnabled() && razorpayConfigured;
  const checkoutEnabled = livePaymentsEnabled;
  const testModeEnabled = false;

  return {
    planId: 'FOOTBUZZ_PLUS' as const,
    planName: 'FootBuzz Plus',
    priceInr,
    currency: 'INR' as const,
    billingType: 'one_time' as const,
    durationDays: 30,
    livePaymentsEnabled,
    checkoutEnabled,
    razorpayConfigured,
    testModeEnabled,
    liveAdsEnabled: process.env.LIVE_ADS_ENABLED === 'true',
  };
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

/**
 * Verifies a Firebase ID token from Authorization: Bearer <token> using Identity Toolkit lookup.
 */
export async function verifyFirebaseBearerToken(authHeader?: string): Promise<VerifiedCaller | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length < 20) return null;
  if (!FIREBASE_API_KEY) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data: any = await res.json();
    const user = data?.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: String(user.localId),
      email: String(user.email || ''),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

interface PendingOrder {
  orderId: string;
  userId: string;
  priceInr: number;
  isTestMode: boolean;
  createdAt: number;
  status: SubscriptionStatus;
  paymentId?: string;
}

// Server-authoritative in-memory store for sandbox/test orders and subscription states.
// Note: Before production live billing, persist these records in a server-verified database
// (e.g., Firestore Admin SDK on a billing-enabled project or Cloud SQL) and webhook handler.
const subscriptionStore = new Map<string, SubscriptionRecord>();
const orderStore = new Map<string, PendingOrder>();

export function getFreeSubscriptionRecord(userId: string): SubscriptionRecord {
  const cfg = getSubscriptionServerConfig();
  return {
    userId,
    planId: 'FREE',
    status: 'FREE',
    billingType: 'none',
    priceInr: cfg.priceInr,
    currency: 'INR',
    isTestMode: !cfg.livePaymentsEnabled,
    activationDate: null,
    expiresAt: null,
    cancelledAt: null,
    orderId: null,
    verifiedTransactionRef: null,
    updatedAt: new Date().toISOString(),
  };
}

export function getUserSubscription(userId: string): SubscriptionRecord {
  const existing = subscriptionStore.get(userId);
  if (!existing) return getFreeSubscriptionRecord(userId);

  if (existing.status === 'ACTIVE' && existing.expiresAt) {
    if (Date.now() > new Date(existing.expiresAt).getTime()) {
      const expired: SubscriptionRecord = {
        ...existing,
        status: 'EXPIRED',
        planId: 'FREE',
        updatedAt: new Date().toISOString(),
      };
      subscriptionStore.set(userId, expired);
      return expired;
    }
  }
  return existing;
}

export function createTestOrder(userId: string): {
  order: {
    orderId: string;
    amountInr: number;
    currency: 'INR';
    isTestMode: true;
    sandboxPaymentId: string;
    sandboxSignature: string;
  };
  subscription: SubscriptionRecord;
} {
  const cfg = getSubscriptionServerConfig();
  const orderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
  const sandboxPaymentId = `pay_test_${crypto.randomBytes(8).toString('hex')}`;
  const payload = `${orderId}|${sandboxPaymentId}`;
  const sandboxSignature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');

  const pendingOrder: PendingOrder = {
    orderId,
    userId,
    priceInr: cfg.priceInr,
    isTestMode: true,
    createdAt: Date.now(),
    status: 'PAYMENT_PENDING',
  };
  orderStore.set(orderId, pendingOrder);

  const pendingRecord: SubscriptionRecord = {
    userId,
    planId: 'FREE',
    status: 'PAYMENT_PENDING',
    billingType: 'one_time',
    priceInr: cfg.priceInr,
    currency: 'INR',
    isTestMode: true,
    activationDate: null,
    expiresAt: null,
    cancelledAt: null,
    orderId,
    verifiedTransactionRef: null,
    updatedAt: new Date().toISOString(),
  };
  subscriptionStore.set(userId, pendingRecord);

  return {
    order: {
      orderId,
      amountInr: cfg.priceInr,
      currency: 'INR',
      isTestMode: true,
      sandboxPaymentId,
      sandboxSignature,
    },
    subscription: pendingRecord,
  };
}

export function verifyTestPayment(params: {
  userId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}): { ok: boolean; error?: string; subscription?: SubscriptionRecord } {
  const { userId, orderId, paymentId, signature } = params;
  if (!orderId || !paymentId || !signature) {
    return { ok: false, error: 'Missing orderId, paymentId, or signature.' };
  }

  const order = orderStore.get(orderId);
  if (!order || order.userId !== userId) {
    return { ok: false, error: 'Order not found for authenticated user.' };
  }

  if (!order.isTestMode) {
    return { ok: false, error: 'Live payment verification requires merchant webhook.' };
  }

  if (Date.now() - order.createdAt > 15 * 60 * 1000) {
    order.status = 'EXPIRED';
    return { ok: false, error: 'Test checkout order has expired.' };
  }

  const expectedHex = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(String(signature).trim(), 'utf8');

  const signatureValid =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!signatureValid) {
    order.status = 'PAYMENT_FAILED';
    const failed: SubscriptionRecord = {
      ...getUserSubscription(userId),
      status: 'PAYMENT_FAILED',
      planId: 'FREE',
      orderId,
      updatedAt: new Date().toISOString(),
    };
    subscriptionStore.set(userId, failed);
    return { ok: false, error: 'Invalid payment signature. Subscription was not activated.' };
  }

  const cfg = getSubscriptionServerConfig();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + cfg.durationDays * 24 * 60 * 60 * 1000);
  order.status = 'ACTIVE';
  order.paymentId = paymentId;

  const active: SubscriptionRecord = {
    userId,
    planId: 'FOOTBUZZ_PLUS',
    status: 'ACTIVE',
    billingType: 'one_time',
    priceInr: order.priceInr,
    currency: 'INR',
    isTestMode: true,
    activationDate: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    cancelledAt: null,
    orderId,
    verifiedTransactionRef: paymentId,
    updatedAt: now.toISOString(),
  };
  subscriptionStore.set(userId, active);

  return { ok: true, subscription: active };
}

export function cancelUserSubscription(userId: string): SubscriptionRecord {
  const current = getUserSubscription(userId);
  const nowIso = new Date().toISOString();
  const cancelled: SubscriptionRecord = {
    ...current,
    planId: 'FREE',
    status: 'CANCELLED',
    cancelledAt: nowIso,
    updatedAt: nowIso,
  };
  subscriptionStore.set(userId, cancelled);
  return cancelled;
}
