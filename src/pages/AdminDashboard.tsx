/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, 
  Plus, 
  LogOut, 
  Trash2, 
  Edit, 
  FileText, 
  CheckCircle, 
  XCircle, 
  Search,
  Upload,
  Calendar,
  User,
  BookOpen,
  Hash,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { 
  getAllCertificates, 
  createCertificate, 
  updateCertificate, 
  deleteCertificate,
  importMockData, 
  Certificate 
} from '../services/certificateService';
import Badge from '../components/Badge';
import { APP_CONFIG } from '../constants';

export default function AdminDashboard() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [certToDelete, setCertToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const [editingCert, setEditingCert] = useState<Certificate | null>(null);
  const [expandedCertId, setExpandedCertId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    id: '',
    fullName: '',
    courseName: '',
    issueDate: '',
    status: 'valid' as 'valid' | 'revoked',
    issuer: APP_CONFIG.defaultIssuer || 'Credential Issuing Authority'
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    checkUser();
    fetchCertificates();
  }, []);

  const checkUser = async () => {
    try {
      const supabase = getSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/admin/login');
      }
    } catch (err) {
      navigate('/admin/login');
    }
  };

  const fetchCertificates = async () => {
    try {
      setLoading(true);
      const data = await getAllCertificates();
      setCertificates(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch certificates');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabase();
    await supabase.auth.signOut();
    navigate('/admin/login');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (editingCert) {
        await updateCertificate(editingCert.id, formData, selectedFile || undefined);
      } else {
        await createCertificate(formData, selectedFile || undefined);
      }
      await fetchCertificates();
      setIsModalOpen(false);
      resetForm();
    } catch (err: any) {
      console.error('Operation failed:', err);
      
      const isRLS = err.message.toLowerCase().includes('row-level security policy') || 
                  err.message.toLowerCase().includes('permission denied');
      const isBucketMissing = err.message.toLowerCase().includes('bucket not found');
      const isColumnMissing = err.message.toLowerCase().includes('column') && err.message.toLowerCase().includes('pdf_url');
      
      if (isRLS) {
        setError(
          <div className="space-y-4">
            <p className="font-bold text-red-700">Database Permission Error (RLS)</p>
            <p className="text-xs text-red-600 leading-relaxed">Your Supabase database is protecting these records, but you haven't authorized inserts/updates yet. Run this SQL in your Supabase SQL Editor:</p>
            <pre className="bg-red-50 p-4 rounded-xl text-[10px] font-mono text-red-800 overflow-x-auto border border-red-100 whitespace-pre">
{`-- 1. Enable RLS
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;

-- 2. Add Policies
CREATE POLICY "Auth Insert" ON certificates FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Auth Update" ON certificates FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Auth Delete" ON certificates FOR DELETE TO authenticated USING (true);
CREATE POLICY "Public Read" ON certificates FOR SELECT TO public USING (true);`}
            </pre>
          </div>
        );
      } else if (isColumnMissing) {
        setError(
          <div className="space-y-4">
            <p className="font-bold text-red-700">Missing Database Column</p>
            <p className="text-xs text-red-600 leading-relaxed">The "pdf_url" column is missing from your "certificates" table. Run this SQL to fix it:</p>
            <pre className="bg-red-50 p-4 rounded-xl text-[10px] font-mono text-red-800 overflow-x-auto border border-red-100 whitespace-pre">
{`ALTER TABLE certificates 
ADD COLUMN IF NOT EXISTS pdf_url TEXT;`}
            </pre>
            <p className="text-[10px] text-slate-500 italic">After running this, if the error persists, click "API" &rarr; "Refresh Schema" in your Supabase dashboard.</p>
          </div>
        );
      } else if (isBucketMissing) {
        setError(
          <div className="space-y-4">
            <p className="font-bold text-red-700">Storage Configuration Missing</p>
            <p className="text-xs text-red-600 leading-relaxed">The "pdfs" storage bucket doesn't exist or isn't public. Create a PUBLIC bucket named "pdfs" in your Supabase Storage dashboard or run this SQL:</p>
            <pre className="bg-red-50 p-4 rounded-xl text-[10px] font-mono text-red-800 overflow-x-auto border border-red-100 whitespace-pre">
{`INSERT INTO storage.buckets (id, name, public) 
VALUES ('pdfs', 'pdfs', true) 
ON CONFLICT (id) DO NOTHING;

-- Also allow authenticated uploads
CREATE POLICY "Allow Auth Uploads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'pdfs');
CREATE POLICY "Allow Public Access" ON storage.objects FOR SELECT TO public USING (bucket_id = 'pdfs');`}
            </pre>
          </div>
        );
      } else {
        setError(err.message || 'Failed to save certificate. Check console for details.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (cert: Certificate) => {
    setError(null);
    setEditingCert(cert);
    setFormData({
      id: cert.id,
      fullName: cert.fullName,
      courseName: cert.courseName,
      issueDate: cert.issueDate,
      status: cert.status,
      issuer: cert.issuer
    });
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    console.log('Delete requested for:', id);
    setCertToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!certToDelete) return;
    
    setSubmitting(true);
    setError(null);
    try {
      await deleteCertificate(certToDelete);
      await fetchCertificates();
      setIsDeleteModalOpen(false);
      setCertToDelete(null);
    } catch (err: any) {
      console.error('Delete failed:', err);
      setError(err.message || 'Failed to delete. This might be due to database permissions (RLS).');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: 'valid' | 'revoked') => {
    try {
      const newStatus = currentStatus === 'valid' ? 'revoked' : 'valid';
      await updateCertificate(id, { status: newStatus });
      await fetchCertificates();
    } catch (err: any) {
      console.error('Status update failed:', err);
      setError(err.message || 'Failed to update status. Check console for details.');
    }
  };

  const resetForm = () => {
    setEditingCert(null);
    setFormData({
      id: '',
      fullName: '',
      courseName: '',
      issueDate: '',
      status: 'valid',
      issuer: APP_CONFIG.defaultIssuer || 'Credential Issuing Authority'
    });
    setSelectedFile(null);
  };

  const filteredCerts = certificates.filter(cert => 
    cert.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cert.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    cert.courseName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-white flex text-slate-900">
      {/* Sidebar */}
      <aside className="w-80 bg-navy border-r border-gold/10 hidden lg:flex flex-col">
        <Link to="/" className="p-10 flex items-center space-x-3 group">
          <div className="bg-gold p-1 rounded-xl shadow-lg shadow-gold/20 group-hover:scale-105 transition-transform flex items-center justify-center overflow-hidden w-10 h-10 text-navy font-bold">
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
              <ShieldCheck className="w-6 h-6 text-navy" />
            )}
          </div>
          <span className="text-xl font-black tracking-tighter text-white uppercase">{APP_CONFIG.name}</span>
        </Link>

        <nav className="flex-grow px-6 space-y-2 mt-4">
          <button className="w-full flex items-center space-x-3 px-5 py-4 bg-gold/10 text-gold rounded-2xl font-bold text-sm text-left border border-gold/20">
            <FileText className="w-5 h-5" />
            <span>Credential Vault</span>
          </button>
          
          <Link to="/" className="w-full flex items-center space-x-3 px-5 py-4 text-slate-400 hover:text-gold hover:bg-white/5 rounded-2xl font-bold text-sm transition-all">
            <ExternalLink className="w-5 h-5" />
            <span>Public Protocol</span>
          </Link>
        </nav>

        <div className="p-6 border-t border-white/5">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-5 py-4 text-slate-500 hover:text-red-400 hover:bg-red-500/5 rounded-2xl font-bold text-sm transition-all"
          >
            <LogOut className="w-5 h-5" />
            <span>Terminate Session</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-grow flex flex-col min-w-0 bg-[#FBFBFB]">
        <header className="h-24 bg-white/90 backdrop-blur-md border-b border-slate-100 px-10 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center space-x-4">
            <Link to="/" className="lg:hidden bg-navy p-2 rounded-xl text-gold shadow-lg shadow-navy/20">
              <ShieldCheck className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-black text-navy tracking-tight leading-none mb-1">Administrative Terminal</h1>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Record Management Environment</p>
            </div>
          </div>
          <div className="flex items-center space-x-6">
             <div className="relative hidden xl:block">
               <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
               <input 
                 type="text" 
                 placeholder="Search identifiers..."
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 className="pl-12 pr-6 py-3 bg-slate-50/50 border border-slate-100 rounded-xl text-sm font-medium focus:ring-1 focus:ring-gold focus:border-gold outline-none transition-all w-80"
               />
             </div>
             <motion.button 
               whileHover={{ scale: 1.02 }}
               whileTap={{ scale: 0.98 }}
               onClick={() => setIsModalOpen(true)}
               className="bg-navy text-white px-8 py-3.5 rounded-2xl font-black text-sm flex items-center space-x-3 shadow-2xl shadow-navy/20 border border-gold/30"
             >
               <Plus className="w-4 h-4 text-gold" />
               <span>New Entry</span>
             </motion.button>
          </div>
        </header>

        <div className="p-10">
          {error && (
            <div className="mb-8 tracking-normal">
              {typeof error === 'string' ? (
                <div className="p-5 bg-red-50 border border-red-100 rounded-3xl flex items-start space-x-4 text-red-600">
                  <AlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5 text-red-500" />
                  <p className="text-sm font-bold">{error}</p>
                </div>
              ) : (
                <div className="p-5 bg-red-50 border border-red-100 rounded-3xl text-red-600">
                  {error}
                </div>
              )}
            </div>
          )}

          <div className="space-y-6">
            {loading ? (
              <div className="bg-white rounded-[2.5rem] p-32 text-center text-slate-400 uppercase tracking-[0.2em] font-black text-[10px] shadow-sm">
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 border-2 border-slate-100 border-t-gold animate-spin rounded-full mb-6" />
                  <span>Synchronization in Progress</span>
                </div>
              </div>
            ) : filteredCerts.length === 0 ? (
              <div className="bg-white rounded-[2.5rem] p-32 text-center shadow-sm">
                <div className="flex flex-col items-center max-w-sm mx-auto">
                   <div className="bg-slate-50 p-6 rounded-[2rem] mb-6 border border-slate-100">
                     <FileText className="w-10 h-10 text-slate-200" />
                   </div>
                   <h3 className="text-navy font-black text-xl mb-2">Vault Empty</h3>
                   <p className="text-sm text-slate-400 leading-relaxed mb-8 font-medium italic">
                     {searchQuery ? "No encrypted records match your specific query parameters." : "The secure database is currently devoid of credential records."}
                   </p>
                   {!searchQuery && (
                     <button 
                       onClick={() => setIsModalOpen(true)}
                       className="text-gold font-black text-[10px] uppercase tracking-[0.2em] hover:text-navy transition-colors flex items-center space-x-2"
                     >
                       <Plus className="w-4 h-4" />
                       <span>Initialize Master Record</span>
                     </button>
                   )}
                </div>
              </div>
            ) : (
              filteredCerts.map((cert) => (
                <motion.div 
                  key={cert.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-[2.5rem] shadow-[0_10px_40px_-20px_rgba(0,31,63,0.1)] overflow-hidden group transition-all duration-500"
                >
                  <div 
                    onClick={() => setExpandedCertId(expandedCertId === cert.id ? null : cert.id)}
                    className="p-8 md:p-10 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-6"
                  >
                    <div className="flex items-center space-x-6">
                      <div className={`p-4 rounded-2xl border transition-colors ${cert.status === 'valid' ? 'bg-emerald-50 border-emerald-100 text-emerald-500' : 'bg-red-50 border-red-100 text-red-500'}`}>
                        {cert.status === 'valid' ? <ShieldCheck className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
                      </div>
                      <div>
                        <h3 className="text-2xl font-black text-navy tracking-tight leading-tight mb-1">{cert.fullName}</h3>
                        <div className="flex items-center space-x-3">
                          <span className="text-[10px] font-bold font-mono text-gold tracking-widest bg-gold/5 px-2 py-0.5 rounded border border-gold/10">{cert.id}</span>
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">{cert.courseName}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-6">
                      <div className="hidden md:block text-right">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">Issue Date</p>
                        <p className="text-sm font-bold text-navy">{new Date(cert.issueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 text-slate-300 group-hover:bg-gold/10 group-hover:text-gold transition-all">
                        {expandedCertId === cert.id ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </div>
                    </div>
                  </div>

                  <AnimatePresence>
                    {expandedCertId === cert.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="border-t border-slate-50"
                      >
                        <div className="p-8 md:p-10 bg-slate-50/30 grid grid-cols-1 md:grid-cols-3 gap-8">
                          <div className="space-y-4">
                            <div>
                              <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Program Authority</p>
                              <p className="font-bold text-navy">{cert.courseName}</p>
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Issuing Entity</p>
                              <p className="font-bold text-navy">{cert.issuer}</p>
                            </div>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Digital Signature</p>
                              <p className="font-mono text-xs font-bold text-gold break-all">{cert.id}</p>
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Status Verification</p>
                              <Badge status={cert.status} />
                            </div>
                          </div>

                          <div className="flex flex-col justify-center space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleEdit(cert); }}
                                className="flex items-center justify-center space-x-2 px-4 py-3 bg-white border border-slate-200 rounded-xl text-navy font-bold text-sm hover:bg-slate-50 hover:border-navy/20 transition-all shadow-sm"
                              >
                                <Edit className="w-4 h-4" />
                                <span>Modify</span>
                              </button>
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleToggleStatus(cert.id, cert.status); }}
                                className={`flex items-center justify-center space-x-2 px-4 py-3 border rounded-xl font-bold text-sm transition-all shadow-sm ${cert.status === 'valid' ? 'bg-orange-50 border-orange-100 text-orange-600 hover:bg-orange-100' : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100'}`}
                              >
                                {cert.status === 'valid' ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                                <span>{cert.status === 'valid' ? 'Revoke' : 'Restore'}</span>
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-3">
                              {cert.pdfUrl ? (
                                <a 
                                  href={cert.pdfUrl} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="flex items-center justify-center space-x-2 px-4 py-3 bg-white border border-slate-200 rounded-xl text-navy font-bold text-sm hover:bg-slate-50 hover:border-navy/20 transition-all shadow-sm"
                                >
                                  <FileText className="w-4 h-4 text-gold" />
                                  <span>View PDF</span>
                                </a>
                              ) : (
                                <div className="flex items-center justify-center space-x-2 px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl text-slate-400 font-bold text-sm cursor-not-allowed italic">
                                  <span>No Archive</span>
                                </div>
                              )}
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteClick(cert.id); }}
                                className="flex items-center justify-center space-x-2 px-4 py-3 bg-red-50 border border-red-100 rounded-xl text-red-600 font-bold text-sm hover:bg-red-600 hover:text-white transition-all shadow-sm shadow-red-500/5"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))
            )}
          </div>
          
          <footer className="mt-auto px-10 py-12 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-navy rounded-xl flex items-center justify-center text-gold border border-gold/20">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] mb-0.5">Secure Administrative Shell</p>
                <p className="text-xs font-bold text-navy italic">© {new Date().getFullYear()} {APP_CONFIG.name}</p>
              </div>
            </div>
            
            <button 
              onClick={handleLogout}
              className="flex items-center space-x-3 px-8 py-4 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-100 hover:bg-red-50 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-sm"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out of Terminal</span>
            </button>
          </footer>
        </div>
      </main>

      {/* Edit/New Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-navy/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[3rem] shadow-[0_64px_128px_-20px_rgba(0,31,63,0.3)] w-full max-w-2xl overflow-hidden"
            >
              <div className="p-10 border-b border-slate-50 flex items-center justify-between bg-white text-navy">
                <div className="flex items-center space-x-4">
                  <div className="bg-navy p-2.5 rounded-2xl border border-gold/20 shadow-lg shadow-navy/20 text-gold">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black tracking-tight">{editingCert ? 'Revise Entry' : 'New Identity Entry'}</h2>
                    <p className="text-[10px] text-slate-300 font-black uppercase tracking-[0.3em]">{editingCert ? `Target Identifier: ${editingCert.id}` : 'Certified Entry Form v3.1'}</p>
                  </div>
                </div>
                <button 
                  onClick={() => { setIsModalOpen(false); resetForm(); }}
                  className="p-3 hover:bg-slate-50 rounded-2xl text-slate-200 hover:text-navy transition-all"
                >
                  <XCircle className="w-8 h-8" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-10">
                {error && (
                  <div className="mb-8 tracking-normal">
                    {typeof error === 'string' ? (
                      <div className="p-5 bg-red-50 rounded-3xl flex items-start space-x-4 text-red-500 font-bold text-xs ring-0">
                        <AlertTriangle className="w-6 h-6 flex-shrink-0 mt-0.5" />
                        <p>{error}</p>
                      </div>
                    ) : (
                      <div className="p-5 bg-red-50 border border-red-100 rounded-3xl text-red-600">
                        {error}
                      </div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10 text-slate-900">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 flex items-center space-x-2">
                      <Hash className="w-3 h-3 text-gold" />
                      <span>Identifier Hash</span>
                    </label>
                    <input 
                      required
                      type="text" 
                      disabled={!!editingCert}
                      placeholder="Reference ID"
                      value={formData.id}
                      onChange={e => setFormData({...formData, id: e.target.value.toUpperCase()})}
                      className="w-full px-5 py-4 bg-slate-50 border border-transparent rounded-2xl focus:ring-1 focus:ring-gold focus:bg-white outline-none font-bold font-mono text-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 flex items-center space-x-2">
                      <User className="w-3 h-3 text-gold" />
                      <span>Legal Identity</span>
                    </label>
                    <input 
                      required
                      type="text" 
                      placeholder="Candidate Name"
                      value={formData.fullName}
                      onChange={e => setFormData({...formData, fullName: e.target.value})}
                      className="w-full px-5 py-4 bg-slate-50 border border-transparent rounded-2xl focus:ring-1 focus:ring-gold focus:bg-white outline-none font-bold text-sm transition-all text-navy"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 flex items-center space-x-2">
                      <BookOpen className="w-3 h-3 text-gold" />
                      <span>Program Authority</span>
                    </label>
                    <input 
                      required
                      type="text" 
                      placeholder="Accredited Program Title"
                      value={formData.courseName}
                      onChange={e => setFormData({...formData, courseName: e.target.value})}
                      className="w-full px-5 py-4 bg-slate-50 border border-transparent rounded-2xl focus:ring-1 focus:ring-gold focus:bg-white outline-none font-bold text-sm transition-all text-navy"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] ml-1 flex items-center space-x-2">
                      <Calendar className="w-3 h-3 text-gold" />
                      <span>Issue Date</span>
                    </label>
                    <input 
                      required
                      type="date" 
                      value={formData.issueDate}
                      onChange={e => setFormData({...formData, issueDate: e.target.value})}
                      className="w-full px-5 py-4 bg-slate-50 border border-transparent rounded-2xl focus:ring-1 focus:ring-gold focus:bg-white outline-none font-bold text-sm transition-all text-navy"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 flex items-center space-x-2">
                      <Upload className="w-3 h-3 text-gold" />
                      <span>{editingCert ? 'Update Archive' : 'Primary Archive'}</span>
                    </label>
                    <input 
                      type="file" 
                      accept=".pdf"
                      onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                      className="w-full text-[10px] text-slate-400 file:mr-4 file:py-3 file:px-6 file:rounded-xl file:border-0 file:text-[10px] file:font-black file:bg-navy file:text-gold file:uppercase file:tracking-widest hover:file:bg-black transition-all cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    type="button"
                    onClick={() => { setIsModalOpen(false); resetForm(); }}
                    className="flex-grow py-5 border border-slate-100 text-slate-400 font-black uppercase text-xs tracking-widest rounded-2xl hover:bg-slate-50 transition-all"
                  >
                    Discard
                  </button>
                  <button 
                    disabled={submitting}
                    type="submit"
                    className="flex-grow py-5 bg-navy text-white font-black uppercase text-xs tracking-[0.2em] rounded-2xl hover:bg-black transition-all shadow-xl shadow-navy/20 disabled:opacity-50 border border-gold/30"
                  >
                    {submitting ? 'Authenticating...' : editingCert ? 'Update Master' : 'Commit Entry'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-navy/70 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[3.5rem] shadow-[0_64px_128px_-20px_rgba(0,0,0,0.5)] w-full max-w-md overflow-hidden"
            >
              <div className="p-12 text-center">
                <div className="w-24 h-24 bg-red-50 text-red-500 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 border border-red-100">
                  <Trash2 className="w-10 h-10" />
                </div>
                <h2 className="text-3xl font-black text-navy mb-3 tracking-tight">Erase Entry</h2>
                <p className="text-slate-400 mb-10 font-bold italic text-sm leading-relaxed">
                  Are you absolutely certain? Identifier <span className="text-red-500 font-mono font-black">{certToDelete}</span> will be purged from the central database permanently.
                </p>
                <div className="flex flex-col space-y-4">
                  <button 
                    onClick={confirmDelete}
                    disabled={submitting}
                    className="w-full py-5 bg-red-600 text-white font-black uppercase text-xs tracking-widest rounded-[1.5rem] hover:bg-red-700 transition-all shadow-xl shadow-red-500/30 active:scale-95"
                  >
                    {submitting ? 'Purging...' : 'Confirm Purge'}
                  </button>
                  <button 
                    onClick={() => { setIsDeleteModalOpen(false); setCertToDelete(null); }}
                    disabled={submitting}
                    className="w-full py-5 text-slate-300 font-black uppercase text-[10px] tracking-widest hover:text-navy transition-all"
                  >
                    Abort Deletion
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
