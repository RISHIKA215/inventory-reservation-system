'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Package, MapPin, AlertCircle, ShoppingBag, Loader2 } from 'lucide-react';
import { ProductInventoryResponse } from '@/lib/types';

export default function ProductList() {
  const [products, setProducts] = useState<ProductInventoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedWarehouses, setSelectedWarehouses] = useState<Record<string, string>>({});
  const [reservingId, setReservingId] = useState<string | null>(null);
  const router = useRouter();

  // Fetch products and stock status
  const fetchProducts = async (showLoadingSpinner = false) => {
    if (showLoadingSpinner) setLoading(true);
    try {
      const res = await fetch('/api/products');
      if (!res.ok) throw new Error('Failed to fetch products');
      const data = await res.json();
      setProducts(data);
      setError(null);

      // Initialize selected warehouses if not set yet
      setSelectedWarehouses((prev) => {
        const next = { ...prev };
        data.forEach((p: ProductInventoryResponse) => {
          if (!next[p.id] && p.inventories.length > 0) {
            // Default to the first warehouse with available stock, or just the first one
            const warehouseWithStock = p.inventories.find((inv) => inv.availableQuantity > 0);
            next[p.id] = warehouseWithStock?.warehouseId || p.inventories[0].warehouseId;
          }
        });
        return next;
      });
    } catch (err: any) {
      console.error(err);
      setError('Could not connect to the inventory server. Please try again.');
    } finally {
      if (showLoadingSpinner) setLoading(false);
    }
  };

  // Poll for stock updates dynamically every 5 seconds
  useEffect(() => {
    fetchProducts(true);

    const interval = setInterval(() => {
      fetchProducts(false);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleReserve = async (productId: string) => {
    const warehouseId = selectedWarehouses[productId];
    if (!warehouseId) return;

    setReservingId(`${productId}-${warehouseId}`);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, warehouseId, quantity: 1 }),
      });

      if (!res.ok) {
        if (res.status === 409) {
          alert('Out of stock! Another user has reserved the last unit in this warehouse.');
          fetchProducts(false); // Refresh counts immediately
          return;
        }
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to create reservation');
      }

      const reservation = await res.json();
      // Redirect to the checkout page
      router.push(`/checkout/${reservation.id}`);
    } catch (err: any) {
      alert(err.message || 'An unexpected error occurred.');
    } finally {
      setReservingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-4" />
        <p className="text-slate-400 font-medium">Loading premium catalog...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center max-w-xl mx-auto my-12">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-white mb-2">Connection Issue</h3>
        <p className="text-slate-300 mb-6">{error}</p>
        <button
          onClick={() => fetchProducts(true)}
          className="px-6 py-2 bg-gradient-to-r from-red-500 to-rose-600 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-red-500/20 active:scale-95 transition-all duration-200"
        >
          Try Reconnecting
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
      {products.map((product) => {
        const selectedWarehouseId = selectedWarehouses[product.id];
        const selectedInventory = product.inventories.find(
          (inv) => inv.warehouseId === selectedWarehouseId
        );
        const isOutOfStock = !selectedInventory || selectedInventory.availableQuantity <= 0;
        const isCurrentlyReserving = product.inventories.some(
          (inv) => reservingId === `${product.id}-${inv.warehouseId}`
        );

        return (
          <div
            key={product.id}
            className="group relative flex flex-col bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 hover:border-indigo-500/40 hover:shadow-2xl hover:shadow-indigo-500/5 transition-all duration-300 overflow-hidden"
          >
            {/* Top Glow Decorator */}
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            {/* Header */}
            <div className="mb-4">
              <div className="flex justify-between items-start gap-4 mb-2">
                <h3 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors duration-200 line-clamp-1">
                  {product.name}
                </h3>
                <span className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300 shrink-0">
                  ${product.price.toFixed(2)}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500 tracking-wider">
                SKU: {product.sku}
              </p>
            </div>

            {/* Description */}
            <p className="text-sm text-slate-400 mb-6 flex-grow line-clamp-3">
              {product.description || 'No description provided.'}
            </p>

            {/* Warehouse Selector */}
            <div className="space-y-3 mb-6 bg-slate-950/50 border border-slate-900/60 rounded-2xl p-4">
              <label className="text-xs font-bold uppercase text-slate-400 tracking-widest flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                Select Warehouse Stock
              </label>
              
              <div className="flex gap-2">
                {product.inventories.map((inv) => (
                  <button
                    key={inv.warehouseId}
                    onClick={() =>
                      setSelectedWarehouses((prev) => ({ ...prev, [product.id]: inv.warehouseId }))
                    }
                    className={`flex-1 text-xs py-2 px-3 rounded-xl font-medium border text-center transition-all duration-200 ${
                      selectedWarehouseId === inv.warehouseId
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                        : 'bg-slate-900/30 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {inv.warehouseName.replace(' Hub', '')}
                  </button>
                ))}
              </div>

              {/* Selected Inventory Status */}
              {selectedInventory && (
                <div className="mt-4 pt-3 border-t border-slate-900/80 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Physical</div>
                    <div className="text-sm font-bold text-slate-300">
                      {selectedInventory.physicalQuantity}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Reserved</div>
                    <div className="text-sm font-bold text-amber-400">
                      {selectedInventory.reservedQuantity}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Available</div>
                    <div
                      className={`text-sm font-bold ${
                        selectedInventory.availableQuantity > 0 ? 'text-emerald-400' : 'text-rose-500'
                      }`}
                    >
                      {selectedInventory.availableQuantity}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Reserve Button */}
            <button
              onClick={() => handleReserve(product.id)}
              disabled={isOutOfStock || isCurrentlyReserving}
              className={`w-full py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer ${
                isOutOfStock
                  ? 'bg-slate-800/40 border border-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-lg hover:shadow-indigo-500/20 active:scale-[0.98]'
              }`}
            >
              {isCurrentlyReserving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Securing Stock...
                </>
              ) : isOutOfStock ? (
                <>
                  <AlertCircle className="w-5 h-5" />
                  Out of Stock
                </>
              ) : (
                <>
                  <ShoppingBag className="w-5 h-5" />
                  Reserve & Checkout
                </>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
