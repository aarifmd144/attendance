import React, { useState } from 'react';
import { FoodOrderingModule } from '../modules/food-ordering/FoodOrderingModule';
import { GroupChatModule } from '../modules/group-chat/GroupChatModule';
import { Utensils, MessageSquare, Layers, UserCheck, Shield } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export const ModulesDemo: React.FC = () => {
  const currentUser = useAuthStore((state) => state.user);
  const [activeModule, setActiveModule] = useState<'food' | 'chat'>('food');
  const [foodRoleOverride, setFoodRoleOverride] = useState<'EMPLOYEE' | 'FOOD_OWNER'>('EMPLOYEE');

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1">
              <Layers className="w-4 h-4 inline" /> Isolated Extension Modules V2
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Feature Modules Integration Hub
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Plug-and-play modules: Food Ordering System & Group Chat Management System
            </p>
          </div>

          {/* Module Switcher */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setActiveModule('food')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeModule === 'food'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Utensils className="w-4 h-4" />
              <span>Food Ordering</span>
            </button>
            <button
              onClick={() => setActiveModule('chat')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeModule === 'chat'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Group Chat</span>
            </button>
          </div>
        </div>

        {/* Food Module Specific Role Simulator */}
        {activeModule === 'food' && (
          <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <UserCheck className="w-4 h-4 text-amber-600" />
              <span>
                Simulate View Role: Active session status is shared in real time between Food Owner and Employee.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">Current Role:</span>
              <button
                onClick={() => setFoodRoleOverride('EMPLOYEE')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  foodRoleOverride === 'EMPLOYEE'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Employee (Orderer)
              </button>
              <button
                onClick={() => setFoodRoleOverride('FOOD_OWNER')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  foodRoleOverride === 'FOOD_OWNER'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Food Owner (Counter Manager)
              </button>
            </div>
          </div>
        )}

        {/* Active Module Container */}
        <div>
          {activeModule === 'food' ? (
            <FoodOrderingModule defaultRole={foodRoleOverride} />
          ) : (
            <GroupChatModule />
          )}
        </div>
      </div>
    </div>
  );
};

export default ModulesDemo;
