/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Plus Membership Modal (Sandbox / Test Mode by default)
 * - Live payments strictly disabled until merchant account and webhooks are verified.
 * - Server-authoritative order creation + HMAC-SHA256 verification.
 * - Never activates from client clicks or unverified manual references.
 */

import React, { useEffect, useState } from 'react';
import { X, Crown, Check, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { SUBSCRIPTION_CONFIG } from '../../config/platformConfig';
import { useApp } from '../../context/AppContext';
import {
  cancelSubscription,
  createTestSubscriptionOrder,
  fetchSubscriptionConfig,
  verifyTestSubscriptionPayment,
  type SubscriptionConfigResponse,
  type TestOrderResponse,
} from '../../services/subscriptionService';

interface SubscriptionPlansModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubscriptionPlansModal: React.FC<SubscriptionPlansModalProps> = ({ isOpen, onClose }) => {
  const {
    isLoggedIn,
    setAuthModalOpen,
    subscription,
    isAdFree,
    setSubscriptionState,
    addToast,
  } = useApp();

  const [serverConfig, setServerConfig] = useState<SubscriptionConfigResponse | null>(null);
  const [pendingOrder, setPendingOrder] = useState<TestOrderResponse['order'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setPendingOrder(null);
    fetchSubscriptionConfig().then((cfg) => {
      if (cfg) setServerConfig(cfg);
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const priceInr = serverConfig?.priceInr ?? SUBSCRIPTION_CONFIG.priceInr;
  const durationDays = serverConfig?.durationDays ?? SUBSCRIPTION_CONFIG.durationDays;
  const liveEnabled = serverConfig?.livePaymentsEnabled ?? SUBSCRIPTION_CONFIG.livePaymentsEnabled;
  const checkoutEnabled = serverConfig?.checkoutEnabled ?? SUBSCRIPTION_CONFIG.checkoutEnabled;

  const handleStartTestCheckout = async () => {
    if (!checkoutEnabled) {
      setError('Checkout is currently disabled.');
      return;
    }
    if (!isLoggedIn) {
      onClose();
      setAuthModalOpen(true);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await createTestSubscriptionOrder();
      setPendingOrder(res.order);
      setSubscriptionState(res.subscription);
    } catch (err: any) {
      setError(err?.message || 'Unable to start test checkout.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySandboxPayment = async () => {
    if (!checkoutEnabled || !pendingOrder) return;
    setError('');
    setBusy(true);
    try {
      const verified = await verifyTestSubscriptionPayment({
        orderId: pendingOrder.orderId,
        paymentId: pendingOrder.sandboxPaymentId,
        signature: pendingOrder.sandboxSignature,
      });
      setSubscriptionState(verified);
      setPendingOrder(null);
      addToast('Test Membership Active', 'FootBuzz Plus sandbox pass verified on server.', 'SUCCESS');
    } catch (err: any) {
      setError(err?.message || 'Server payment verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setError('');
    setBusy(true);
    try {
      const updated = await cancelSubscription();
      setSubscriptionState(updated);
      addToast('Membership Cancelled', 'Your account has returned to Free status.', 'INFO');
    } catch (err: any) {
      setError(err?.message || 'Unable to cancel membership.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081521]/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#081521] text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFB800]/15 border border-[#FFB800]/40 flex items-center justify-center text-[#FFB800]">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black font-display tracking-tight">FootBuzz Plus</h2>
              <p className="text-xs text-slate-400">
                {checkoutEnabled
                  ? liveEnabled
                    ? 'Membership Checkout'
                    : 'Test Mode · No real money charged'
                  : 'Checkout currently disabled'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close FootBuzz Plus modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!checkoutEnabled && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <span className="font-bold">Payments and checkout are currently disabled.</span> No real card or UPI details are collected.
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-5 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  {SUBSCRIPTION_CONFIG.planName}
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  One-time {durationDays}-day pass · Status:{' '}
                  <span className="font-mono font-bold text-[#008F72]">
                    {subscription?.status || 'FREE'}
                  </span>
                </p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                  ₹{priceInr}
                </span>
                <div className="text-[11px] text-slate-500">one-time</div>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              {SUBSCRIPTION_CONFIG.implementedBenefits.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#008F72] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {isAdFree && subscription ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#008F72]" />
                  FootBuzz Plus Active {subscription.isTestMode ? '(Sandbox)' : ''}
                </div>
                {subscription.expiresAt && (
                  <p>Expires: {new Date(subscription.expiresAt).toLocaleDateString()}</p>
                )}
                {subscription.verifiedTransactionRef && (
                  <p className="font-mono text-[11px] opacity-80">
                    Ref: {subscription.verifiedTransactionRef}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleCancel}
                disabled={busy}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Cancelling...' : 'Cancel Membership'}
              </button>
            </div>
          ) : pendingOrder ? (
            <div className="space-y-3 rounded-xl border border-[#008F72]/40 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">
                Sandbox Order Created
              </div>
              <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 break-all">
                <div>Order ID: {pendingOrder.orderId}</div>
                <div>Amount: ₹{pendingOrder.amountInr} {pendingOrder.currency} (Test Mode)</div>
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                Confirm below to send the signed test callback to the server for HMAC-SHA256 verification.
              </p>
              <button
                type="button"
                onClick={handleVerifySandboxPayment}
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Verify Sandbox Payment on Server</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStartTestCheckout}
              disabled={busy || !checkoutEnabled || liveEnabled}
              className="w-full py-3 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {!checkoutEnabled
                  ? 'Checkout Disabled'
                  : isLoggedIn
                    ? 'Start Test-Mode Checkout'
                    : 'Sign In to Try Test-Mode Checkout'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
