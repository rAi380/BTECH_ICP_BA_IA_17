import { useEffect, useState } from 'react';
import { api, STORE_CONFIG } from '../api/client';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/orders/mine')
      .then((res) => setOrders(res.data.data.items || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-48 animate-pulse rounded-xl bg-slate-200" />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>
      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order._id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs text-slate-500">Order #{order._id}</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {STORE_CONFIG.currency} {order.total} · {order.paymentMethod}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {order.status}
                </span>
              </div>
              <ul className="mt-3 space-y-1 text-sm text-slate-600">
                {order.items.map((item, idx) => (
                  <li key={idx}>
                    {item.qty} × {item.name} {item.variant ? `(${item.variant})` : ''} —{' '}
                    {STORE_CONFIG.currency} {item.price}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
