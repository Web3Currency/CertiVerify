/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Search, GraduationCap, Download, AlertTriangle, ShieldCheck, ExternalLink, Settings, Eye, CheckCircle2, Award } from 'lucide-react';
import { verifyCertificate, Certificate } from '../services/certificateService';
import Loader from '../components/Loader';
import Badge from '../components/Badge';
import { APP_CONFIG } from '../constants';

export default function Home() {
  const [certId, setCertId] = useState('');
  const [certificate, setCertificate] = useState<Certificate | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) {
      handleVerify(id);
    }
  }, []);

  const handleVerify = async (idToVerify?: string) => {
    const id = idToVerify || certId;
    if (!id) return;

    setLoading(true);
    setError(null);
    setCertificate(undefined);

    try {
      const result = await verifyCertificate(id);
      setCertificate(result);
      if (!result) {
        setError('No certificate found with the provided ID. Please double-check and try again.');
      }
      // Update URL without reloading
      const url = new URL(window.location.href);
      url.searchParams.set('id', id);
      window.history.pushState({}, '', url);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Navigation */}
      <nav className="border-b border-slate-100 bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2.5 cursor-pointer group">
            <div className="bg-navy p-1.5 rounded-xl shadow-lg shadow-navy/20 group-hover:scale-105 transition-transform border border-gold/30 flex items-center justify-center overflow-hidden w-10 h-10 text-gold">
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
                <ShieldCheck className="w-6 h-6 text-gold" />
              )}
            </div>
            <span className="text-2xl font-bold tracking-tight text-navy">{APP_CONFIG.name}</span>
          </Link>
          <div className="hidden md:flex items-center space-x-8 text-sm font-semibold text-slate-500">
          </div>
        </div>
      </nav>

      {/* Hero / Hero Search */}
      <main className="flex-grow">
        <section className="pt-24 pb-32 px-6 bg-[radial-gradient(circle_at_top_right,_var(--color-gold)_0%,_transparent_25%),radial-gradient(circle_at_bottom_left,_var(--color-navy)_0%,_transparent_15%)] bg-opacity-5">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-16 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="inline-flex items-center space-x-2 px-3 py-1 bg-gold/10 text-gold rounded-full text-[10px] font-bold tracking-[0.2em] uppercase mb-4 border border-gold/20"
              >
                <div className="w-1 h-1 bg-gold rounded-full animate-pulse" />
                <span>Secure Verification Protocol</span>
              </motion.div>
              <h1 className="text-5xl md:text-6xl font-black text-navy tracking-tight leading-tight">
                Certificate <span className="text-gold italic">Verification Portal</span>
              </h1>
              <p className="text-slate-500 text-xl max-w-xl mx-auto leading-relaxed font-medium">
                Verify the authenticity of certificates issued by {APP_CONFIG.name}. Enter the certificate ID below to get started.
              </p>
            </div>

            <div className="max-w-2xl mx-auto">
              <div className="bg-white p-3 rounded-[2.5rem] shadow-[0_32px_64px_-15px_rgba(0,31,63,0.15)] mb-20">
                <div className="flex flex-col md:flex-row gap-2">
                  <div className="relative flex-grow">
                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input
                      type="text"
                      value={certId}
                      onChange={(e) => setCertId(e.target.value)}
                      placeholder="Enter Credential ID..."
                      className="w-full pl-16 pr-4 py-6 rounded-3xl text-navy border-none focus:ring-0 focus:outline-none text-lg font-medium placeholder:text-slate-300 transition-all"
                      onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                    />
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleVerify()}
                    disabled={loading || !certId.trim()}
                    className="bg-navy text-white font-bold px-12 py-6 rounded-3xl hover:bg-black disabled:opacity-50 transition-all shadow-xl shadow-navy/20 border border-gold/30 text-lg"
                  >
                    {loading ? 'Verifying...' : 'Validate'}
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Results Section */}
            <AnimatePresence mode="wait">
              {loading && <Loader key="loader" />}

              {error && !loading && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="max-w-2xl mx-auto p-10 bg-white rounded-[3rem] flex items-start space-x-6 premium-shadow"
                >
                  <div className="bg-red-50 p-4 rounded-2xl">
                    <AlertTriangle className="w-8 h-8 text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-navy mb-2">Record Not Found</h3>
                    <p className="text-slate-500 leading-relaxed font-medium">{error}</p>
                  </div>
                </motion.div>
              )}

              {certificate && !loading && certificate.status === 'revoked' && (
                <motion.div
                  key="revoked"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="max-w-2xl mx-auto p-12 bg-white rounded-[3rem] premium-shadow border-2 border-red-500/20 flex flex-col items-center text-center space-y-8"
                >
                  <div className="bg-red-50 p-8 rounded-[2.5rem] border border-red-100">
                    <AlertTriangle className="w-16 h-16 text-red-500" />
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-3xl font-black text-navy tracking-tight">Credential Revoked</h3>
                    <p className="text-slate-500 text-lg leading-relaxed font-medium">
                      The certificate with ID <span className="text-red-500 font-mono font-bold uppercase">{certificate.id}</span> has been formally revoked by {certificate.issuer || APP_CONFIG.name} and is no longer valid.
                    </p>
                    <div className="pt-4">
                      <div className="inline-flex items-center space-x-2 px-4 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-black uppercase tracking-widest">
                         <ShieldCheck className="w-4 h-4" />
                         <span>Deactivated Status</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {certificate && !loading && certificate.status === 'valid' && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, scale: 0.98, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className="bg-white overflow-hidden flex flex-col md:flex-row rounded-[3rem] shadow-[0_48px_96px_-20px_rgba(0,31,63,0.1)]"
                >
                  {/* Left: Authentication Stamp Visual */}
                  <div className="md:w-1/2 bg-slate-50 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-100 relative overflow-hidden h-[400px] md:h-auto min-h-[550px] p-12">
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="relative z-10 flex flex-col items-center text-center space-y-8"
                    >
                      {/* Detailed Authentication Stamp Visual */}
                      <div className="relative">
                        <div className="bg-white p-12 rounded-[3.5rem] shadow-[0_40px_80px_-15px_rgba(16,185,129,0.15)] relative group">
                          <ShieldCheck className="w-24 h-24 text-emerald-500" />
                          
                          {/* Floating Verified Sticker */}
                          <motion.div 
                            animate={{ rotate: [0, -5, 5, 0] }}
                            transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                            className="absolute -top-4 -right-4 bg-gold text-white px-4 py-2 rounded-2xl shadow-lg border-2 border-white flex items-center space-x-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Verified</span>
                          </motion.div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-2xl font-black text-navy tracking-tight">Authentic Credential</h3>
                        <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-[200px] mx-auto">
                          This certificate has been checked and confirmed as genuine
                        </p>
                      </div>

                      {/* Open Button on Stamp */}
                      {certificate.pdfUrl && (
                        <motion.a 
                          href={certificate.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="flex items-center space-x-3 px-8 py-4 bg-navy text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-navy/20 border border-gold/30"
                        >
                          <Eye className="w-4 h-4 text-gold" />
                          <span>Open Digital Credential</span>
                        </motion.a>
                      )}
                    </motion.div>
                    
                    {/* Background Decorative patterns */}
                    <div className="absolute inset-0 opacity-[0.03] pointer-events-none select-none overflow-hidden">
                       <Award className="w-full h-full text-navy -rotate-12 scale-150" />
                    </div>

                    <div className="absolute top-6 left-6 bg-white/95 backdrop-blur px-4 py-2 rounded-xl border border-slate-100 shadow-sm flex items-center space-x-3">
                       <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                       <span className="text-[10px] font-black text-navy uppercase tracking-[0.2em]">Verified Secure Record</span>
                    </div>
                  </div>
                  
                  {/* Right: Detailed Info */}
                  <div className="flex-1 flex flex-col bg-white">
                    <div className="p-12 pb-8 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                      <div className="space-y-2">
                        <span className="text-[10px] font-black text-gold uppercase tracking-[0.3em]">Master Record</span>
                        <h2 className="text-4xl font-black text-navy leading-none tracking-tight">{certificate.fullName}</h2>
                      </div>
                      <Badge status={certificate.status} />
                    </div>

                    <div className="p-12 py-10 grid grid-cols-1 sm:grid-cols-2 gap-y-12 gap-x-10">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] block">Sought Program</label>
                        <p className="text-xl font-bold text-navy leading-tight">{certificate.courseName}</p>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] block">Reference Hash</label>
                        <p className="text-xl font-mono font-bold text-gold">{certificate.id}</p>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] block">Validation Date</label>
                        <p className="text-xl font-bold text-navy">{new Date(certificate.issueDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] block">Issuing Authority</label>
                        <p className="text-xl font-bold text-navy">{certificate.issuer}</p>
                      </div>
                    </div>

                    <div className="p-12 pt-6 mt-auto space-y-4">
                      {certificate.pdfUrl ? (
                        <motion.a 
                          href={`${certificate.pdfUrl}?download=1`}
                          download={`${certificate.fullName}_Certificate.pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileHover={{ scale: 1.01, y: -2 }}
                          whileTap={{ scale: 0.99 }}
                          className="w-full flex items-center justify-center space-x-4 bg-navy text-white font-black py-6 px-10 rounded-3xl hover:bg-black transition-all shadow-2xl shadow-navy/30 border border-gold/40"
                        >
                          <Download className="w-6 h-6 text-gold" />
                          <span className="text-xl tracking-tight">Download Verified PDF</span>
                        </motion.a>
                      ) : (
                        <motion.button 
                          whileHover={{ scale: 1.01, y: -2 }}
                          whileTap={{ scale: 0.99 }}
                          className="w-full flex items-center justify-center space-x-4 bg-navy text-white font-black py-6 px-10 rounded-3xl opacity-80 cursor-not-allowed border border-gold/20"
                        >
                          <Download className="w-6 h-6 text-slate-500" />
                          <span className="text-xl tracking-tight">Digital Sync Unavailable</span>
                        </motion.button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-white py-24 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-16">
          <div className="space-y-6">
            <div className="flex items-center space-x-3 text-navy">
              <div className="bg-navy p-1.5 rounded-lg border border-gold/30">
                <ShieldCheck className="w-6 h-6 text-gold" />
              </div>
              <span className="text-2xl font-black tracking-tighter">{APP_CONFIG.name}</span>
            </div>
            <p className="text-base text-slate-400 max-w-sm leading-relaxed font-medium">
              The definitive verification standard for official credentials, ensuring educational and professional integrity worldwide.
            </p>
          </div>
          
          <div className="flex">
            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Network Integrity</h4>
              <div className="flex items-center space-x-3 text-emerald-600 text-sm font-black italic">
                <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_12px_rgba(16,185,129,0.5)]" />
                <span>SECURED & OPERATIONAL</span>
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-24 pt-10 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6 text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">
          <p className="italic">© {new Date().getFullYear()} {APP_CONFIG.name}. All Rights Reserved.</p>
          <div className="flex space-x-8">
            <Link 
              to="/admin/login" 
              className="p-2.5 bg-slate-50 text-slate-400 hover:text-navy hover:bg-slate-100 rounded-xl transition-all border border-slate-200/50 shadow-sm"
              title="Identity Management"
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
