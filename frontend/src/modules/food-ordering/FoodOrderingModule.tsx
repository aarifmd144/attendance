import React, { useState, useEffect, useCallback } from 'react';
import {
  Utensils,
  Clock,
  AlertCircle,
  CheckCircle,
  Plus,
  ShoppingBag,
  Trash2,
  RefreshCw,
  Power,
  ChevronRight,
  Coffee,
  X,
  FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { foodApi } from './foodOrdering.api';
import { MenuItem, FoodOrder, StoreSession } from './foodOrdering.types';
import { useAuthStore } from '../../store/authStore';

interface FoodOrderingModuleProps {
  className?: string;
  defaultRole?: 'EMPLOYEE' | 'FOOD_OWNER';
}

export const FoodOrderingModule: React.FC<FoodOrderingModuleProps> = ({
  className = '',
  defaultRole,
}) => {
  const currentUser = useAuthStore((state) => state.user);
  const userRole = defaultRole || currentUser?.role || 'EMPLOYEE';
  const isFoodOwner = userRole === 'FOOD_OWNER' || userRole === 'ADMIN';

  // State
  const [isStoreOpen, setIsStoreOpen] = useState<boolean>(false);
  const [session, setSession] = useState<StoreSession | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'menu' | 'orders' | 'manage'>('menu');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Orders
  const [myOrders, setMyOrders] = useState<FoodOrder[]>([]);
  const [allOrders, setAllOrders] = useState<FoodOrder[]>([]);

  // Cart
  const [cart, setCart] = useState<{ [itemId: string]: number }>({});
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [showCartModal, setShowCartModal] = useState<boolean>(false);

  // New Menu Item Modal
  const [showAddMenuModal, setShowAddMenuModal] = useState<boolean>(false);
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    category: 'Snacks',
    price: 30,
    isAvailable: true,
  });

  // Fetch store status & menu
  const refreshData = useCallback(async () => {
    try {
      setLoading(true);
      const statusRes = await foodApi.getStoreStatus();
      setIsStoreOpen(statusRes.isStoreOpen);
      setSession(statusRes.session);

      const items = await foodApi.getMenuItems();
      setMenuItems(items);

      if (isFoodOwner) {
        const orders = await foodApi.getAllOrders();
        setAllOrders(orders);
      } else {
        const orders = await foodApi.getMyOrders();
        setMyOrders(orders);
      }
    } catch (err: any) {
      console.error('Error fetching food module data:', err);
    } finally {
      setLoading(false);
    }
  }, [isFoodOwner]);

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 15000); // Poll status every 15s
    return () => clearInterval(interval);
  }, [refreshData]);

  // Session Handlers
  const handleToggleSession = async () => {
    try {
      if (isStoreOpen) {
        await foodApi.closeStoreSession('Closed by Food Owner');
        setIsStoreOpen(false);
        toast.success('Food Ordering session has been closed.');
      } else {
        await foodApi.openStoreSession('Session opened for employees');
        setIsStoreOpen(true);
        toast.success('Food Ordering session is now OPEN!');
      }
      refreshData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update store status');
    }
  };

  // Cart Handlers
  const handleAddToCart = (item: MenuItem) => {
    if (!isStoreOpen) {
      toast.error('Ordering is currently closed.');
      return;
    }
    setCart((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] || 0) + 1,
    }));
    toast.success(`Added ${item.name} to tray`);
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCart((prev) => {
      const current = prev[itemId] || 0;
      const updated = current + delta;
      if (updated <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: updated };
    });
  };

  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = menuItems.find((m) => m.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  const cartItemCount = Object.values(cart).reduce((a, b) => a + b, 0);

  const handleCheckout = async () => {
    if (!isStoreOpen) {
      toast.error('Ordering is currently closed. Waiting for the Food Owner to open the session.');
      return;
    }

    if (cartItemCount === 0) {
      toast.error('Your tray is empty!');
      return;
    }

    try {
      setSubmittingOrder(true);
      const itemsPayload = Object.entries(cart).map(([id, quantity]) => {
        const item = menuItems.find((m) => m.id === id)!;
        return {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity,
        };
      });

      await foodApi.placeOrder(itemsPayload, orderNotes);
      toast.success('🎉 Food order placed successfully!');
      setCart({});
      setOrderNotes('');
      setShowCartModal(false);
      refreshData();
      setActiveTab('orders');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to place order';
      toast.error(msg);
    } finally {
      setSubmittingOrder(false);
    }
  };

  // Status progression for Owner
  const handleUpdateOrderStatus = async (orderId: string, status: FoodOrder['status']) => {
    try {
      await foodApi.updateOrderStatus(orderId, status);
      toast.success(`Order marked as ${status}`);
      refreshData();
    } catch (err: any) {
      toast.error('Failed to update status');
    }
  };

  // Add Menu Item
  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await foodApi.createMenuItem(newItem);
      toast.success('Item added to menu');
      setShowAddMenuModal(false);
      setNewItem({ name: '', description: '', category: 'Snacks', price: 30, isAvailable: true });
      refreshData();
    } catch (err: any) {
      toast.error('Failed to add item');
    }
  };

  const categories = ['All', ...Array.from(new Set(menuItems.map((m) => m.category)))];
  const filteredItems = selectedCategory === 'All'
    ? menuItems
    : menuItems.filter((m) => m.category === selectedCategory);

  return (
    <div className={`food-ordering-module bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden ${className}`}>
      {/* Header & Status Section */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Food Ordering Module
                <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                  isStoreOpen
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                }`}>
                  {isStoreOpen ? 'SESSION OPEN' : 'SESSION CLOSED'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Plug-and-play isolated food ordering system (Role: {userRole})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshData}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Refresh status"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Food Owner Session Switch */}
            {isFoodOwner && (
              <button
                onClick={handleToggleSession}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition ${
                  isStoreOpen
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <Power className="w-4 h-4" />
                {isStoreOpen ? 'Close Store Session' : 'Open Store Session'}
              </button>
            )}
          </div>
        </div>

        {/* RESTRICTED STATE BANNER FOR EMPLOYEES */}
        {!isStoreOpen && !isFoodOwner && (
          <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Ordering is currently closed. Waiting for the Food Owner to open the session.
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                The food counter is not accepting orders at this time. When the Food Owner starts a session, the ordering actions will unlock automatically.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('menu')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition ${
              activeTab === 'menu'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Menu Items ({menuItems.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition ${
              activeTab === 'orders'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            {isFoodOwner ? `Incoming Orders (${allOrders.length})` : `My Orders (${myOrders.length})`}
          </button>
          {isFoodOwner && (
            <button
              onClick={() => setActiveTab('manage')}
              className={`pb-3 px-3 text-sm font-medium border-b-2 transition ${
                activeTab === 'manage'
                  ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Menu Management
            </button>
          )}
        </div>

        {/* Tray Floating Trigger for Employee */}
        {!isFoodOwner && cartItemCount > 0 && (
          <button
            onClick={() => setShowCartModal(true)}
            className="mb-2 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold shadow hover:bg-amber-700 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Tray ({cartItemCount}) • ₹{cartTotal}
          </button>
        )}
      </div>

      {/* Tab 1: Menu Items */}
      {activeTab === 'menu' && (
        <div className="p-5">
          {/* Category Filter */}
          <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const inCartQty = cart[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/20 hover:border-slate-300 dark:hover:border-slate-700 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm">
                        {item.name}
                      </h4>
                      <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                        ₹{item.price}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                    <span className="inline-block mt-2 px-2 py-0.5 text-[10px] rounded bg-slate-200/60 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {item.category}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    {/* Ordering Buttons (Strictly Disabled when isStoreOpen === false) */}
                    {!isFoodOwner ? (
                      inCartQty > 0 ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleUpdateQuantity(item.id, -1)}
                            disabled={!isStoreOpen}
                            className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-sm disabled:opacity-50"
                          >
                            -
                          </button>
                          <span className="text-sm font-semibold">{inCartQty}</span>
                          <button
                            onClick={() => handleUpdateQuantity(item.id, 1)}
                            disabled={!isStoreOpen}
                            className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-sm disabled:opacity-50"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleAddToCart(item)}
                          disabled={!isStoreOpen}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                            isStoreOpen
                              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                          }`}
                          title={!isStoreOpen ? 'Ordering is closed. Waiting for Food Owner.' : 'Add to Tray'}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {isStoreOpen ? 'Add to Tray' : 'Store Closed'}
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">Available: {item.isAvailable ? 'Yes' : 'No'}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Orders */}
      {activeTab === 'orders' && (
        <div className="p-5">
          {isFoodOwner ? (
            /* Food Owner Orders List */
            allOrders.length === 0 ? (
              <div className="text-center py-10 text-slate-400">No incoming orders yet.</div>
            ) : (
              <div className="space-y-3">
                {allOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                          {order.orderNumber}
                        </span>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                          order.status === 'READY'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.status === 'PREPARING'
                            ? 'bg-amber-100 text-amber-800'
                            : order.status === 'DELIVERED'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        By: <span className="font-semibold">{order.employeeName || 'Employee'}</span> ({order.employeeEmail || order.userId})
                      </p>
                      <div className="text-xs text-slate-500 mt-1">
                        Items: {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </div>
                      {order.notes && (
                        <div className="text-xs text-amber-600 dark:text-amber-400 mt-1 italic">
                          Note: "{order.notes}"
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white mr-2">
                        ₹{order.totalAmount}
                      </span>
                      {order.status === 'PENDING' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'ACCEPTED')}
                          className="px-2.5 py-1 text-xs rounded bg-blue-600 text-white font-medium hover:bg-blue-700"
                        >
                          Accept
                        </button>
                      )}
                      {order.status === 'ACCEPTED' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'PREPARING')}
                          className="px-2.5 py-1 text-xs rounded bg-amber-600 text-white font-medium hover:bg-amber-700"
                        >
                          Prepare
                        </button>
                      )}
                      {order.status === 'PREPARING' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'READY')}
                          className="px-2.5 py-1 text-xs rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                        >
                          Mark Ready
                        </button>
                      )}
                      {order.status === 'READY' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'DELIVERED')}
                          className="px-2.5 py-1 text-xs rounded bg-slate-700 text-white font-medium hover:bg-slate-800"
                        >
                          Delivered
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Employee My Orders List */
            myOrders.length === 0 ? (
              <div className="text-center py-10 text-slate-400">You haven't placed any orders yet.</div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-slate-400">
                          • {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-amber-600 dark:text-amber-400 block">
                        ₹{order.totalAmount}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {/* Tab 3: Food Owner Menu Management */}
      {activeTab === 'manage' && isFoodOwner && (
        <div className="p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
              Manage Catalog Items
            </h3>
            <button
              onClick={() => setShowAddMenuModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Menu Item
            </button>
          </div>

          <div className="space-y-2">
            {menuItems.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
              >
                <div>
                  <h4 className="font-medium text-sm text-slate-900 dark:text-white">{item.name}</h4>
                  <p className="text-xs text-slate-500">
                    {item.category} • ₹{item.price}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await foodApi.deleteMenuItem(item.id);
                      toast.success('Item deleted');
                      refreshData();
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                    title="Delete item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tray / Cart Checkout Modal */}
      {showCartModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-500" />
                Review Your Tray
              </h3>
              <button
                onClick={() => setShowCartModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 max-h-60 overflow-y-auto">
              {Object.entries(cart).map(([id, qty]) => {
                const item = menuItems.find((m) => m.id === id);
                if (!item) return null;
                return (
                  <div key={id} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">{item.name}</p>
                      <p className="text-xs text-slate-400">₹{item.price} x {qty}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">₹{item.price * qty}</span>
                      <button
                        onClick={() => handleUpdateQuantity(id, -1)}
                        className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                      >
                        -
                      </button>
                      <button
                        onClick={() => handleUpdateQuantity(id, 1)}
                        className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Special Instructions (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Less sugar, extra spicy, etc."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 block">Total Amount</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">₹{cartTotal}</span>
              </div>
              <button
                onClick={handleCheckout}
                disabled={submittingOrder || !isStoreOpen}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold text-sm shadow transition"
              >
                {submittingOrder ? 'Placing Order...' : 'Confirm & Place Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Menu Item Modal */}
      {showAddMenuModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddMenuItem}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Add New Menu Item</h3>
              <button
                type="button"
                onClick={() => setShowAddMenuModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Masala Dosa"
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Category</label>
                <select
                  value={newItem.category}
                  onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="Beverages">Beverages</option>
                  <option value="Snacks">Snacks</option>
                  <option value="Meals">Meals</option>
                  <option value="Bakery">Bakery</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Price (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={newItem.price}
                  onChange={(e) => setNewItem({ ...newItem, price: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description..."
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMenuModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-xl text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow"
              >
                Save Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
