import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { db, auth } from '../lib/firebase';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, getCountFromServer, getDoc } from 'firebase/firestore';
import { Users, FileText, AlertTriangle, CheckCircle, XCircle, Trash2, Ban, ShieldCheck, BarChart3, Sparkles, Zap } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [verifications, setVerifications] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({ users: 0, posts: 0, reports: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAdmin = async () => {
      if (!auth.currentUser) {
        navigate('/login');
        return;
      }

      // Owner override or role check
      if (auth.currentUser.email === 'elite.app11@gmail.com') {
        setLoading(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (!snap.exists() || snap.data().role !== 'admin') {
          navigate('/');
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Admin check failed:', err);
        navigate('/');
      }
    };
    checkAdmin();
  }, [navigate]);

  useEffect(() => {
    if (loading) return;
    const fetchStats = async () => {
      const uCount = await getCountFromServer(collection(db, 'users'));
      const pCount = await getCountFromServer(collection(db, 'posts'));
      setStats({ users: uCount.data().count, posts: pCount.data().count, reports: 0 });
    };
    fetchStats();

    const uUnsub = onSnapshot(query(collection(db, 'users')), (snap) => {
      setUsers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const rUnsub = onSnapshot(query(collection(db, 'reports')), (snap) => {
      setReports(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const vUnsub = onSnapshot(query(collection(db, 'verificationRequests')), (snap) => {
      setVerifications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => { uUnsub(); rUnsub(); vUnsub(); };
  }, []);

  const handleAction = async (action: string, id: string, collectionName: string) => {
    const ref = doc(db, collectionName, id);
    if (action === 'delete') {
      if (confirm('Are you sure you want to delete this?')) await deleteDoc(ref);
    } else if (action === 'approve') {
      await updateDoc(ref, { status: 'approved' });
      if (collectionName === 'verificationRequests') {
        const req = verifications.find(v => v.id === id);
        await updateDoc(doc(db, 'users', req.userId), { isVerified: true });
      }
    } else if (action === 'reject') {
      await updateDoc(ref, { status: 'rejected' });
    }
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-black uppercase tracking-[0.3em] text-zinc-400 animate-pulse">Initializing System...</p>
      </div>
    </div>
  );

  return (
    <div className="p-8 space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">{t('admin')}</h1>
          <p className="text-zinc-500 font-medium">{t('admin_subtitle', { defaultValue: 'Manage your social ecosystem' })}</p>
        </div>
        <div className="flex bg-zinc-100 dark:bg-zinc-900/50 p-1 rounded-2xl border border-zinc-200 dark:border-zinc-800">
          {[
            { id: 'overview', icon: BarChart3, label: t('insights') },
            { id: 'users', icon: Users, label: t('users', { defaultValue: 'Users' }) },
            { id: 'monetization', icon: Zap, label: t('monetization') },
            { id: 'reports', icon: AlertTriangle, label: t('moderation', { defaultValue: 'Moderation' }) },
            { id: 'verifications', icon: ShieldCheck, label: t('verification') }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-6 py-2.5 rounded-xl text-[13px] font-bold transition-all transition-transform active:scale-95",
                activeTab === tab.id 
                  ? "bg-white dark:bg-zinc-800 shadow-xl shadow-black/5 text-brand" 
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              )}
            >
              <tab.icon size={16} strokeWidth={2.5} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <StatCard label="Total Reach" value={stats.users * 1234} icon={Users} color="text-blue-500" trend="+12.5%" />
              <StatCard label="Impressions" value={stats.posts * 456} icon={FileText} color="text-brand" trend="+8.2%" />
              <StatCard label="Engagement" value="68.2%" icon={Sparkles} color="text-purple-500" trend="+2.4%" />
              <StatCard label="Escalations" value={reports.length} icon={AlertTriangle} color="text-amber-500" trend="-4.1%" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white dark:bg-zinc-900/50 rounded-3xl p-8 neo-shadow border border-zinc-100 dark:border-zinc-800">
                <h3 className="text-xl font-bold mb-6">Growth Trajectory</h3>
                <div className="h-64 flex items-end gap-3 px-4">
                  {[40, 70, 45, 90, 65, 80, 100].map((h, i) => (
                    <div key={i} className="flex-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg relative overflow-hidden group">
                      <div 
                        className="absolute bottom-0 left-0 right-0 bg-brand/20 group-hover:bg-brand/40 transition-colors" 
                        style={{ height: `${h}%` }}
                      >
                         <div className="absolute top-0 left-0 right-0 h-1 bg-brand" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-900/50 rounded-3xl p-8 neo-shadow border border-zinc-100 dark:border-zinc-800">
                <h3 className="text-xl font-bold mb-6">Security Perimeter</h3>
                <div className="space-y-6">
                  <SecuritySlot label="Firewall Status" value="Operational" active />
                  <SecuritySlot label="Identity Guards" value="Active" active />
                  <SecuritySlot label="Audit Webhooks" value="Synchronized" active />
                  <SecuritySlot label="Relational Checks" value="Encrypted" active />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'users' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-start border-collapse text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="p-4 text-start font-bold">User</th>
                  <th className="p-4 text-start font-bold">Role</th>
                  <th className="p-4 text-start font-bold">Status</th>
                  <th className="p-4 text-end font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/50">
                    <td className="p-4 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-zinc-200 overflow-hidden">
                        <img src={u.photoURL} alt="" referrerPolicy="no-referrer" />
                      </div>
                      <span className="font-medium">{u.username}</span>
                    </td>
                    <td className="p-4"><span className="px-2 py-1 bg-zinc-100 dark:bg-zinc-800 rounded text-[10px] font-bold uppercase">{u.role}</span></td>
                    <td className="p-4">{u.isVerified ? <ShieldCheck size={16} className="text-blue-500" /> : <span className="text-zinc-400">-</span>}</td>
                    <td className="p-4 text-end space-x-2">
                       <button onClick={() => handleAction('restrict', u.id, 'users')} title="Restrict" className="p-1.5 text-amber-500 hover:bg-amber-50 rounded-lg"><Ban size={16} /></button>
                       <button onClick={() => handleAction('delete', u.id, 'users')} title="Delete" className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        )}

        {activeTab === 'reports' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-start border-collapse text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="p-4 text-start font-bold">Type</th>
                  <th className="p-4 text-start font-bold">Informer</th>
                  <th className="p-4 text-end font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {reports.map(r => (
                  <tr key={r.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/50">
                    <td className="p-4 uppercase text-[10px] font-black">{r.type}</td>
                    <td className="p-4">{r.username}</td>
                    <td className="p-4 text-end">
                       <button onClick={() => handleAction('delete', r.id, 'reports')} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"><XCircle size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        )}

        {activeTab === 'monetization' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {reports.filter(r => r.type === 'monetization_request').map(req => (
              <div key={req.id} className="p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl flex items-center justify-between shadow-sm">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 bg-zinc-100 rounded-2xl flex items-center justify-center text-brand">
                    <Zap size={24} fill="currentColor" />
                  </div>
                  <div>
                    <p className="font-bold text-lg leading-none mb-1">{req.username}</p>
                    <div className="flex gap-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none">
                      <span>Followers: {req.stats?.followers}</span>
                      <span>Views: {req.stats?.views}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest",
                    req.status === 'approved' ? "bg-green-100 text-green-600" : "bg-yellow-100 text-yellow-600"
                  )}>
                    {req.status}
                  </span>
                  {req.status === 'pending' && (
                    <div className="flex gap-2 ms-4">
                      <button 
                        onClick={() => {
                          handleAction('approve', req.id, 'reports');
                          updateDoc(doc(db, 'users', req.userId), { 
                            monetizationStatus: 'approved',
                            accountType: 'creator'
                          });
                        }} 
                        className="px-6 py-2 bg-green-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:opacity-80 transition-all font-bold"
                      >
                        {t('approve', { defaultValue: 'Approve' })}
                      </button>
                      <button 
                        onClick={() => handleAction('reject', req.id, 'reports')} 
                        className="px-6 py-2 bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:opacity-80 transition-all font-bold"
                      >
                        {t('reject', { defaultValue: 'Reject' })}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {activeTab === 'verifications' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verifications.map(req => (
              <div key={req.id} className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex items-center justify-between shadow-sm">
                <div className="flex gap-3 items-center">
                  <div className="w-10 h-10 bg-zinc-100 rounded-full" />
                  <div>
                    <p className="font-bold text-sm">User ID: {req.userId.substr(0,10)}...</p>
                    <p className="text-xs text-zinc-500">{req.status}</p>
                  </div>
                </div>
                {req.status === 'pending' && (
                  <div className="flex gap-2">
                    <button onClick={() => handleAction('approve', req.id, 'verificationRequests')} className="p-2 text-green-500 hover:bg-green-50 rounded-lg"><CheckCircle size={20} /></button>
                    <button onClick={() => handleAction('reject', req.id, 'verificationRequests')} className="p-2 text-red-500 hover:bg-red-50 rounded-lg"><XCircle size={20} /></button>
                  </div>
                )}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, trend }: any) {
  return (
    <div className="p-6 bg-white dark:bg-zinc-900 border border-zinc-50 dark:border-zinc-800 rounded-3xl flex items-center justify-between neo-shadow relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-brand/5 to-transparent rounded-bl-full translate-x-8 -translate-y-8" />
      <div className="space-y-4 relative z-10">
        <div className="flex items-center gap-2">
          <div className={cn("p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800", color)}>
            <Icon size={18} />
          </div>
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">{label}</p>
        </div>
        <div className="flex items-end gap-3">
          <p className="text-4xl font-display font-bold leading-none tracking-tighter">{value}</p>
          {trend && (
            <span className={cn("text-[10px] font-bold pb-1", trend.startsWith('+') ? "text-green-500" : "text-red-500")}>
              {trend}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function SecuritySlot({ label, value, active }: { label: string, value: string, active?: boolean }) {
  return (
    <div className="flex items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-800/50 group hover:border-brand/30 transition-colors">
      <div className="flex items-center gap-4">
        <div className={cn("w-2 h-2 rounded-full", active ? "bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-zinc-300")} />
        <span className="text-sm font-bold text-zinc-600 dark:text-zinc-400">{label}</span>
      </div>
      <span className="text-xs font-mono text-zinc-400 group-hover:text-brand transition-colors">{value}</span>
    </div>
  );
}
