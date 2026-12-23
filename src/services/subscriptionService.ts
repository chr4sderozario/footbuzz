/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Client wrapper for authenticated /api/subscriptions/* endpoints.
 */

import type { SubscriptionRecord } from '../types/football';
import { auth } from '../lib/firebase';

export interface SubscriptionConfigResponse {
  planId: 'FOOTBUZZ_PLUS';
  planName: string;
  priceInr: number;
  currency: 'INR';
  billingType: 'one_time';
  durationDays: number;
  livePaymentsEnabled: boolean;
  checkoutEnabled: boolean;
  razorpayConfigured: boolean;
  testModeEnabled: boolean;
  liveAdsEnabled: boolean;
}

export interface TestOrderResponse {
  order: {
    orderId: string;
    amountInr: number;
    currency: 'INR';
    isTestMode: true;
    sandboxPaymentId: string;
    sandboxSignature: string;
  };
  subscription: SubscriptionRecord;
}

async function getIdTokenOrThrow(): Promise<string> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Please sign in first to manage your FootBuzz Plus membership.');
  }
  return user.getIdToken();
}

export async function fetchSubscriptionConfig(): Promise<SubscriptionConfigResponse | null> {
  try {
    const res = await fetch('/api/subscriptions/config');
    if (!res.ok) return null;
    return (await res.json()) as SubscriptionConfigResponse;
  } catch {
    return null;
  }
}

export async function fetchSubscriptionStatus(): Promise<SubscriptionRecord | null> {
  try {
    const token = await auth?.currentUser?.getIdToken();
    if (!token) return null;
    const res = await fetch('/api/subscriptions/status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.subscription as SubscriptionRecord) || null;
  } catch {
    return null;
  }
}

export async function createTestSubscriptionOrder(): Promise<TestOrderResponse> {
  const token = await getIdTokenOrThrow();
  const res = await fetch('/api/subscriptions/create-test-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not create test checkout order.');
  }
  return data as TestOrderResponse;
}

export async function verifyTestSubscriptionPayment(payload: {
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<SubscriptionRecord> {
  const token = await getIdTokenOrThrow();
  const res = await fetch('/api/subscriptions/verify-test-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data?.subscription) {
    throw new Error(data?.error || 'Payment verification failed.');
  }
  return data.subscription as SubscriptionRecord;
}

export async function cancelSubscription(): Promise<SubscriptionRecord> {
  const token = await getIdTokenOrThrow();
  const res = await fetch('/api/subscriptions/cancel', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok || !data?.subscription) {
    throw new Error(data?.error || 'Could not cancel subscription.');
  }
  return data.subscription as SubscriptionRecord;
}
