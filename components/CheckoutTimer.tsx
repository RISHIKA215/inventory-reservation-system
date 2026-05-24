'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, ShieldCheck, XCircle, AlertCircle, ShoppingCart, ArrowLeft, Loader2 } from 'lucide-react';
import { ReservationWithDetails } from '@/lib/types';

interface CheckoutTimerProps {
  initialReservation: ReservationWithDetails;
}

export default function CheckoutTimer({ initialReservation }: CheckoutTimerProps) {
  const [reservation, setReservation] = useState<ReservationWithDetails>(initialReservation);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [statusState, setStatusState] = useState<'PENDING' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED'>(
    initialReservation.status as any
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const router = useRouter();
  const expiresAt = new Date(reservation.expiresAt).getTime();

  // Update timer every second
  useEffect(() => {
    if (statusState !== 'PENDING') return;

    const updateTimer = () => {
      const diff = expiresAt - Date.now();
      if (diff <= 0) {
        setTimeLeft(0);
        setStatusState('EXPIRED');
        // Trigger background release API call just to sync state
        fetch(`/api/reservations/clean`, { method: 'POST' }).catch(console.error);
      } else {
        setTimeLeft(diff);
      }
    };

    updateTimer();
    const timerId = setInterval(updateTimer, 1000);

    return () => clearInterval(timerId);
  }, [expiresAt, statusState]);

  const handleConfirm = async () => {
    if (statusState !== 'PENDING') return;
    setConfirming(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/reservations/${reservation.id}/confirm`, {
        method: 'POST',
      });

      if (!res.ok) {
        if (res.status === 410) {
          setStatusState('EXPIRED');
          setErrorMessage('Hold expired! The items have been returned to available inventory.');
          return;
        }
        const data = await res.json();
        throw new Error(data.message || 'Confirmation failed');
      }

      const updated = await res.json();
      setReservation(updated);
      setStatusState('CONFIRMED');
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred.');
    } finally {
      setConfirming(false);
    }
  };

  const handleCancel = async () => {
    if (statusState !== 'PENDING') return;
    setCancelling(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/reservations/${reservation.id}/release`, {
        method: 'POST',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Cancellation failed');
      }

      const updated = await res.json();
      setReservation(updated);
      setStatusState('RELEASED');
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred.');
    } finally {
      setCancelling(false);
    }
  };

  // Helper formatting minutes & seconds
  const formatTime = (ms: number) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Percentage of timer remaining (from 10 mins / 600000ms)
  const timerPercentage = Math.min(100, (timeLeft / (10 * 60 * 1000)) * 100);

  // Time Color theme shifting: Green -> Amber -> Rose
  const getColorClass = () => {
    if (timerPercentage > 50) return 'text-emerald-400 stroke-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (timerPercentage > 20) return 'text-amber-400 stroke-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-rose-500 stroke-rose-500 bg-rose-500/10 border-rose-500/20';
  };

  if (statusState === 'CONFIRMED') {
    return (
      <div className="bg-slate-900/40 backdrop-blur-xl border border-emerald-500/30 rounded-3xl p-8 max-w-2xl mx-auto text-center shadow-2xl shadow-emerald-500/5 animate-in fade-in zoom-in duration-300">
        <div className="w-20 h-20 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShieldCheck className="w-12 h-12 text-emerald-400" />
        </div>
        <h2 className="text-3xl font-black text-white mb-2">Order Confirmed!</h2>
        <p className="text-slate-400 text-sm mb-6">
          Your inventory has been secured successfully. Reference: <span className="font-mono text-indigo-400">{reservation.id}</span>
        </p>

        <div className="bg-slate-950/60 border border-slate-900 rounded-2xl p-6 text-left mb-8 space-y-4">
          <div className="flex justify-between items-center text-sm border-b border-slate-900/60 pb-3">
            <span className="text-slate-500 font-medium">Item Name</span>
            <span className="text-white font-bold">{reservation.product.name}</span>
          </div>
          <div className="flex justify-between items-center text-sm border-b border-slate-900/60 pb-3">
            <span className="text-slate-500 font-medium">Ship From</span>
            <span className="text-white font-bold">{reservation.warehouse.name}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-slate-500 font-medium">Qty Confirmed</span>
            <span className="text-emerald-400 font-black">{reservation.quantity} unit(s)</span>
          </div>
        </div>

        <button
          onClick={() => router.push('/')}
          className="px-8 py-3.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl flex items-center justify-center gap-2 mx-auto transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Catalog
        </button>
      </div>
    );
  }

  if (statusState === 'RELEASED' || statusState === 'EXPIRED') {
    const isExpired = statusState === 'EXPIRED';
    return (
      <div className="bg-slate-900/40 backdrop-blur-xl border border-rose-500/30 rounded-3xl p-8 max-w-2xl mx-auto text-center shadow-2xl shadow-rose-500/5 animate-in fade-in zoom-in duration-300">
        <div className="w-20 h-20 bg-rose-500/10 border-2 border-rose-500/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <XCircle className="w-12 h-12 text-rose-500" />
        </div>
        <h2 className="text-3xl font-black text-white mb-2">
          {isExpired ? 'Reservation Expired (410)' : 'Hold Cancelled'}
        </h2>
        <p className="text-slate-400 text-sm mb-6 max-w-md mx-auto">
          {isExpired 
            ? 'The 10-minute inventory hold has elapsed and the stock was automatically released to other customers.' 
            : 'You cancelled the temporary hold. The reserved inventory unit has been released back into the pool.'}
        </p>

        {errorMessage && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 mb-6 flex items-center justify-center gap-2 text-rose-400 text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMessage}
          </div>
        )}

        <div className="bg-slate-950/60 border border-slate-900 rounded-2xl p-6 text-left mb-8 space-y-4 max-w-md mx-auto">
          <div className="flex justify-between items-center text-sm border-b border-slate-900/60 pb-3">
            <span className="text-slate-500 font-medium">Item Requested</span>
            <span className="text-slate-300 font-bold line-clamp-1">{reservation.product.name}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-slate-500 font-medium">Status Code</span>
            <span className="text-rose-400 font-mono font-bold">410 Gone</span>
          </div>
        </div>

        <button
          onClick={() => router.push('/')}
          className="px-8 py-3.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold rounded-2xl flex items-center justify-center gap-2 mx-auto hover:shadow-lg hover:shadow-indigo-500/20 active:scale-95 transition-all duration-200 cursor-pointer"
        >
          <ShoppingCart className="w-5 h-5" /> View Active Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-8 max-w-2xl mx-auto shadow-2xl hover:border-indigo-500/30 transition-colors duration-300">
      
      {/* Timer Bar */}
      <div className={`border rounded-2xl p-6 flex flex-col items-center justify-center mb-8 transition-colors duration-300 ${getColorClass()}`}>
        <div className="flex items-center gap-2 mb-2">
          <Clock className="w-5 h-5 animate-pulse" />
          <span className="text-xs uppercase font-extrabold tracking-widest">Stock Reservation Hold</span>
        </div>
        <div className="text-5xl font-black font-mono tracking-wider">{formatTime(timeLeft)}</div>
        
        {/* Progress Bar */}
        <div className="w-full bg-slate-950/60 h-2.5 rounded-full overflow-hidden mt-4 border border-slate-900/50">
          <div
            className="h-full bg-current rounded-full transition-all duration-1000 ease-linear"
            style={{ width: `${timerPercentage}%` }}
          />
        </div>
        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-2">
          Your inventory hold expires in 10 minutes
        </p>
      </div>

      {/* Reservation Details */}
      <div className="bg-slate-950/50 border border-slate-900 rounded-2xl p-6 mb-8 space-y-4">
        <h3 className="text-xs uppercase font-extrabold text-slate-500 tracking-widest border-b border-slate-900/80 pb-3">
          Reservation summary
        </h3>
        
        <div className="flex justify-between items-start gap-4">
          <div>
            <div className="text-sm font-bold text-white mb-1">{reservation.product.name}</div>
            <div className="text-xs text-slate-500">Warehouse: {reservation.warehouse.name}</div>
          </div>
          <span className="text-lg font-black text-white shrink-0">
            ${reservation.product.price.toFixed(2)}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs text-slate-400 pt-3 border-t border-slate-900/60">
          <span>Reservation hold ID</span>
          <span className="font-mono text-slate-500">{reservation.id}</span>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 mb-6 flex items-center gap-2 text-rose-400 text-sm font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4">
        <button
          onClick={handleCancel}
          disabled={confirming || cancelling}
          className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold rounded-2xl border border-slate-700/50 flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          {cancelling ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> Cancelling Hold...
            </>
          ) : (
            <>
              <XCircle className="w-5 h-5 text-rose-500" /> Cancel Hold
            </>
          )}
        </button>
        <button
          onClick={handleConfirm}
          disabled={confirming || cancelling}
          className="flex-1 py-4 bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-40 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-500/10 transition-all cursor-pointer"
        >
          {confirming ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> Completing Order...
            </>
          ) : (
            <>
              <ShieldCheck className="w-5 h-5" /> Confirm Purchase
            </>
          )}
        </button>
      </div>
    </div>
  );
}
