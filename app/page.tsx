import ProductList from '@/components/ProductList';
import { Package, Shield, Zap, RefreshCw } from 'lucide-react';

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* Hero Header Section */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-black uppercase tracking-wider mb-2">
            <Zap className="w-3.5 h-3.5" /> High-Concurrency System
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
            Inventory{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
              Reservation
            </span>
          </h1>
          <p className="text-slate-400 text-base sm:text-lg">
            A premium real-time catalog demonstrating transactional row-level locking. Reserve items with a 10-minute hold safety guarantee.
          </p>
        </div>

        {/* Technical Showcase Card */}
        <div className="bg-slate-900/30 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-left relative overflow-hidden">
          <div className="space-y-2">
            <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/20 mb-2">
              <Shield className="w-5 h-5 text-indigo-400" />
            </div>
            <h4 className="text-base font-bold text-white">Concurrency Safe</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Uses PostgreSQL <span className="font-mono text-indigo-300">SELECT ... FOR UPDATE</span> inside transactions to serialize checkout requests, blocking race conditions.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 bg-purple-500/10 rounded-xl flex items-center justify-center border border-purple-500/20 mb-2">
              <Package className="w-5 h-5 text-purple-400" />
            </div>
            <h4 className="text-base font-bold text-white">10-Minute Hold Expiry</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Holds are automatically released after 10 minutes if uncompleted. Expiry is validated at checkout confirmation.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 mb-2">
              <RefreshCw className="w-5 h-5 text-emerald-400 animate-spin-slow" />
            </div>
            <h4 className="text-base font-bold text-white">Dynamic Polling</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              The product inventory grid polls counts in the background every 5 seconds, providing real-time stock feedback without page reloads.
            </p>
          </div>
        </div>

        {/* Product Grid section */}
        <div className="space-y-6">
          <div className="flex justify-between items-end border-b border-slate-900 pb-4">
            <div>
              <h2 className="text-2xl font-black text-white">Available Catalog</h2>
              <p className="text-sm text-slate-400">Select a warehouse to allocate items from.</p>
            </div>
          </div>
          
          <ProductList />
        </div>

        {/* Footer */}
        <div className="text-center pt-12 text-xs text-slate-600 font-medium">
          Built with Next.js App Router, Prisma ORM, and PostgreSQL Row-Level Locking.
        </div>
      </div>
    </main>
  );
}
