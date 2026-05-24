import prisma from '@/lib/db';
import CheckoutTimer from '@/components/CheckoutTimer';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

interface CheckoutPageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ params }: CheckoutPageProps) {
  const { id } = await params;

  // Fetch the reservation from the database
  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: {
      product: true,
      warehouse: true,
    },
  });

  if (!reservation) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 py-24 px-4 flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950">
        <div className="bg-slate-900/40 backdrop-blur-xl border border-rose-500/20 rounded-3xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-8 h-8 text-rose-500" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Checkout Not Found</h2>
          <p className="text-slate-400 text-sm mb-8">
            The reservation hold ID <span className="font-mono text-indigo-400">{id}</span> does not exist or has expired.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Catalog
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 py-16 px-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900 pb-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-indigo-400" /> Back to Catalog
          </Link>
          <span className="text-xs font-bold text-slate-500 tracking-wider">
            Secure Transaction
          </span>
        </div>

        {/* Countdown + Reservation Card */}
        <CheckoutTimer initialReservation={reservation as any} />
        
      </div>
    </main>
  );
}
