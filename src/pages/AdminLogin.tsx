/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowLeft } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { APP_CONFIG } from '../constants';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabase();
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (loginError) throw loginError;
      navigate('/admin/dashboard');
    } catch (err: any) {
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 bg-[radial-gradient(circle_at_bottom_right,_var(--color-gold)_0%,_transparent_15%),radial-gradient(circle_at_top_left,_var(--color-navy)_0%,_transparent_15%)] bg-opacity-5">
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => navigate('/')}
        className="absolute top-8 left-8 flex items-center space-x-2 text-slate-400 hover:text-navy font-black text-[10px] uppercase tracking-[0.2em] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Portal</span>
      </motion.button>

      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-2 bg-navy rounded-2xl shadow-xl shadow-navy/20 mb-6 border border-gold/30 w-16 h-16 overflow-hidden text-gold">
            {APP_CONFIG.logoUrl ? (
              <img 
                src={APP_CONFIG.logoUrl} 
                alt={`${APP_CONFIG.name} Logo`} 
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <ShieldCheck className="w-8 h-8 text-gold" />
            )}
          </div>
          <h1 className="text-3xl font-black text-navy tracking-tight">{APP_CONFIG.name.toUpperCase()} IDENTITY</h1>
          <p className="text-slate-400 mt-3 font-medium uppercase text-[10px] tracking-widest">Administrative Access Protocol</p>
        </div>

        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           className="bg-white p-10 rounded-[2.5rem] shadow-[0_32px_64px_-15px_rgba(0,31,63,0.1)]"
        >
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] ml-1">Identity Endpoint</label>
              <div className="relative">
                <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-14 pr-4 py-4 bg-slate-50/50 border border-slate-100 rounded-2xl focus:ring-1 focus:ring-gold focus:border-gold outline-none transition-all font-medium text-navy placeholder:text-slate-200"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] ml-1">Secure Passkey</label>
              <div className="relative">
                <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-14 pr-4 py-4 bg-slate-50/50 border border-slate-100 rounded-2xl focus:ring-1 focus:ring-gold focus:border-gold outline-none transition-all font-medium text-navy placeholder:text-slate-200"
                />
              </div>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center space-x-3"
              >
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className="text-xs text-red-600 font-bold">{error}</p>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-5 bg-navy text-white font-black rounded-2xl hover:bg-black transition-all shadow-xl shadow-navy/20 active:scale-[0.98] disabled:opacity-50 border border-gold/30 uppercase tracking-[0.1em] text-sm"
            >
              {loading ? 'Authenticating...' : 'Authorize Access'}
            </button>
          </form>
        </motion.div>
        
        <p className="text-center mt-10 text-[10px] text-slate-300 font-black uppercase tracking-[0.3em]">
          {APP_CONFIG.name} © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
