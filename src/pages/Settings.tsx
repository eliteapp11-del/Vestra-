import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { db, auth } from '../lib/firebase';
import { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { User, Bell, Shield, Eye, Palette, Globe, HelpCircle, ChevronRight, CheckCircle2, UserCheck, ShieldCheck, LogOut, ShieldAlert, Zap, Play } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);

  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const fetchProfile = async () => {
      const snap = await getDoc(doc(db, 'users', auth.currentUser!.uid));
      if (snap.exists()) {
        setProfile(snap.data());
        // Simple admin check for demo (could be more robust)
        if (auth.currentUser?.email === 'elite.app11@gmail.com') {
          setIsAdmin(true);
        }
      }
    };
    fetchProfile();
  }, []);

  const toggleVerification = async () => {
    if (!auth.currentUser) return;
    const newValue = !profile?.isVerified;
    await updateDoc(doc(db, 'users', auth.currentUser.uid), { isVerified: newValue });
    setProfile({ ...profile, isVerified: newValue });
  };

  const togglePrivacy = async () => {
    if (!auth.currentUser) return;
    const newValue = !profile?.isPrivate;
    await updateDoc(doc(db, 'users', auth.currentUser.uid), { isPrivate: newValue });
    setProfile({ ...profile, isPrivate: newValue });
  };

  const toggleAccountType = async () => {
    if (!auth.currentUser) return;
    const newValue = profile?.accountType === 'creator' ? 'personal' : 'creator';
    await updateDoc(doc(db, 'users', auth.currentUser.uid), { accountType: newValue });
    setProfile({ ...profile, accountType: newValue });
  };

  const changeLanguage = () => {
    const newLang = i18n.language === 'en' ? 'ar' : 'en';
    i18n.changeLanguage(newLang);
  };

  const sections = [
    {
      title: t('account'),
      items: [
        { icon: User, label: t('edit_profile'), desc: t('change_profile_info', { defaultValue: 'Change your public info' }), action: () => navigate('/profile') },
        { icon: Shield, label: t('security'), desc: t('security_desc', { defaultValue: 'Passwords and authentication' }) },
        { icon: UserCheck, label: t('verification'), desc: t('get_blue_check', { defaultValue: 'Get the blue checkmark' }), action: toggleVerification, status: profile?.isVerified ? t('active') : t('get_it', { defaultValue: 'Get it' }) }
      ]
    },
    {
      title: t('creator_controls'),
      items: [
        { 
          icon: Zap, 
          label: t('creator_program_desc'), 
          desc: profile?.accountType === 'creator' ? t('active') : profile?.monetizationStatus === 'pending' ? t('pending') : t('not_enabled'),
          status: profile?.accountType === 'creator' ? t('active') : profile?.monetizationStatus === 'pending' ? t('pending') : t('view_requirements', { defaultValue: 'View' }),
          action: () => setIsCreatorModalOpen(true)
        }
      ]
    },
    {
      title: t('privacy_and_safety'),
      items: [
        { icon: Eye, label: t('private_account'), desc: profile?.isPrivate ? t('current_private', { defaultValue: 'Current: Private' }) : t('current_public', { defaultValue: 'Current: Public' }), action: togglePrivacy, status: profile?.isPrivate ? 'On' : 'Off' },
        { icon: Bell, label: t('notifications'), desc: t('manage_alerts', { defaultValue: 'Manage your alerts' }), action: () => navigate('/notifications') },
      ]
    },
    {
      title: t('preferences'),
      items: [
        { icon: Globe, label: t('language'), desc: i18n.language === 'en' ? 'العربية' : 'English', action: changeLanguage, status: i18n.language === 'en' ? 'AR' : 'EN' },
        { icon: Palette, label: t('theme'), desc: t('theme_desc', { defaultValue: 'Customize colors and vibes' }) }
      ]
    },
    {
      title: t('legal_and_support'),
      items: [
        { icon: Eye, label: t('privacy_policy_doc') },
        { icon: HelpCircle, label: t('help') }
      ]
    },
    {
      title: isAdmin ? t('admin_controls') : '',
      items: isAdmin ? [
        { icon: ShieldAlert, label: t('admin_dashboard'), action: () => navigate('/admin'), desc: 'Manage system and users' }
      ] : []
    },
    {
      title: t('account_actions'),
      items: [
        { icon: LogOut, label: t('logout'), action: () => signOut(auth).then(() => navigate('/login')), desc: t('sign_out_desc', { defaultValue: 'Sign out of VESTRA' }) }
      ]
    }
  ].filter(s => s.items.length > 0 && s.title !== '');

  const [isCreatorModalOpen, setIsCreatorModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const balance = profile?.balance || 0;

  const applyForMonetization = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'reports'), {
        userId: auth.currentUser.uid,
        username: profile.username,
        type: 'monetization_request',
        status: 'pending',
        stats: {
          followers: profile.followersCount || 0,
          views: profile.totalViews || 0
        },
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        monetizationStatus: 'pending'
      });
      setIsCreatorModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const isEligible = (profile?.followersCount || 0) >= 1000 && (profile?.totalViews || 0) >= 200000;

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-12 pb-24">
      <div className="space-y-2">
        <h1 className="text-4xl font-display font-bold tracking-tighter text-glow">{t('settings')}</h1>
        <p className="text-zinc-500 font-medium">{t('settings_desc')}</p>
      </div>

      {/* Balance Card - Only if Approved Creator */}
      {profile?.monetizationStatus === 'approved' && (
        <div className="bg-zinc-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden group border border-white/5">
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand/10 blur-[100px] -mr-32 -mt-32" />
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-brand">{t('earnings')}</p>
              <h2 className="text-5xl font-display font-black tracking-tighter">
                ${balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h2>
            </div>
            <div className="flex gap-4">
              <div className="text-center px-6 py-3 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-md">
                <p className="text-xs font-bold">{profile.totalViews || 0}</p>
                <p className="text-[8px] font-black uppercase tracking-widest text-zinc-500">{t('total_views')}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Progress Cards if Not Approved */}
      {profile?.monetizationStatus !== 'approved' && (
        <div className="bg-white dark:bg-zinc-950 rounded-[2.5rem] p-8 border border-zinc-100 dark:border-zinc-800 shadow-xl space-y-8">
          <div className="flex justify-between items-center">
             <div className="space-y-1">
               <h3 className="font-display font-black text-xl tracking-tight uppercase">{t('creator_studio')}</h3>
               <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">{t('eligibility_requirements')}</p>
             </div>
             <button 
               onClick={() => setIsCreatorModalOpen(true)}
               className="px-6 py-2 bg-brand text-white rounded-xl text-[10px] font-black uppercase tracking-widest"
             >
               {t('view_details', { defaultValue: 'Details' })}
             </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Followers Progress */}
            <div className="space-y-3">
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                <span className="text-zinc-400">Followers</span>
                <span className={cn(profile?.followersCount >= 1000 ? "text-green-500" : "text-brand")}>
                  {Math.min(profile?.followersCount || 0, 1000)} / 1,000
                </span>
              </div>
              <div className="h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(((profile?.followersCount || 0) / 1000) * 100, 100)}%` }}
                  className="h-full bg-brand"
                />
              </div>
            </div>

            {/* Views Progress */}
            <div className="space-y-3">
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                <span className="text-zinc-400">Total Views</span>
                <span className={cn(profile?.totalViews >= 200000 ? "text-green-500" : "text-brand")}>
                  {Math.min(profile?.totalViews || 0, 200000).toLocaleString()} / 200k
                </span>
              </div>
              <div className="h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(((profile?.totalViews || 0) / 200000) * 100, 100)}%` }}
                  className="h-full bg-brand"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-10">
        {sections.map((section, idx) => (
          <motion.div 
            key={section.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="space-y-4"
          >
            <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] px-2">{section.title}</h2>
            <div className="bg-white dark:bg-zinc-900/50 rounded-3xl border border-zinc-100 dark:border-zinc-800 neo-shadow overflow-hidden">
              {section.items.map((item, i) => (
                <button 
                  key={i}
                  onClick={item.action}
                  className={cn(
                    "w-full flex items-center justify-between p-5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors",
                    i !== section.items.length - 1 && "border-b border-zinc-100 dark:border-zinc-800/50"
                  )}
                >
                  <div className="flex items-center gap-4 text-start">
                    <div className="p-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-zinc-500">
                      <item.icon size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-[15px] tracking-tight">{item.label}</p>
                      {item.desc && <p className="text-xs text-zinc-500 font-medium">{item.desc}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.status && (
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg",
                        item.status === t('active') ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" : "bg-brand text-white"
                      )}>
                        {item.status}
                      </span>
                    )}
                    <ChevronRight size={18} className="text-zinc-300" />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {isCreatorModalOpen && (
          <CreatorProgramModal 
            profile={profile} 
            onClose={() => setIsCreatorModalOpen(false)} 
            onStatusUpdate={(newStatus: any) => setProfile({ ...profile, monetizationStatus: newStatus })}
          />
        )}
      </AnimatePresence>

      <div className="pt-8 border-t border-zinc-100 dark:border-zinc-800 text-center">
        <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mb-2 italic">VESTRA Hybrid OS v1.0.5</p>
        <p className="text-zinc-400 text-[10px]">Built with Passion & Logic</p>
      </div>
    </div>
  );
}

function CreatorProgramModal({ profile, onClose, onStatusUpdate }: any) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const followersCount = profile?.followersCount || 0;
  const totalViews = profile?.totalViews || 0;

  const isEligible = followersCount >= 1000 && totalViews >= 200000;

  const applyForMonetization = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        monetizationStatus: 'pending'
      });
      await addDoc(collection(db, 'reports'), {
        type: 'monetization_request',
        userId: auth.currentUser.uid,
        username: profile?.username,
        stats: { followersCount, totalViews },
        status: 'pending',
        createdAt: serverTimestamp()
      });
      onStatusUpdate('pending');
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-[3rem] overflow-hidden shadow-2xl border border-zinc-100 dark:border-zinc-800"
      >
        <div className="p-8 space-y-8">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-display font-black tracking-tight uppercase">{t('creator_controls')}</h2>
            <button onClick={onClose} className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl">
              <CheckCircle2 className="text-zinc-400 rotate-45" size={24} />
            </button>
          </div>

          <div className="space-y-6">
            <div className="p-6 bg-zinc-50 dark:bg-zinc-800/50 rounded-3xl space-y-4">
              <p className="text-sm font-medium text-zinc-500">{t('creator_program_desc')}</p>
              
              <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
                <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{t('eligibility_requirements')}</h4>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold tracking-tight">{t('requirement_followers')}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-zinc-500">{followersCount.toLocaleString()}/1,000</span>
                      {followersCount >= 1000 ? <CheckCircle2 size={16} className="text-green-500" /> : <ShieldAlert size={16} className="text-zinc-300" />}
                    </div>
                  </div>
                  <div className="h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((followersCount / 1000) * 100, 100)}%` }}
                      className={cn("h-full transition-all duration-1000", followersCount >= 1000 ? "bg-green-500" : "bg-brand")}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold tracking-tight">{t('requirement_views')}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-zinc-500">{(totalViews / 1000).toFixed(1)}k/200k</span>
                      {totalViews >= 200000 ? <CheckCircle2 size={16} className="text-green-500" /> : <ShieldAlert size={16} className="text-zinc-300" />}
                    </div>
                  </div>
                  <div className="h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalViews / 200000) * 100, 100)}%` }}
                      className={cn("h-full transition-all duration-1000", totalViews >= 200000 ? "bg-green-500" : "bg-brand")}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-[10px] text-zinc-400 font-bold leading-relaxed">{t('apply_desc')}</p>
              
              {profile?.monetizationStatus === 'pending' ? (
                <div className="w-full py-4 bg-yellow-500/10 text-yellow-600 rounded-2xl font-bold text-center text-xs uppercase tracking-widest">
                  {t('pending')}
                </div>
              ) : profile?.monetizationStatus === 'approved' ? (
                <div className="w-full py-4 bg-green-500 text-white rounded-2xl font-bold text-center text-xs uppercase tracking-widest">
                  {t('active')}
                </div>
              ) : (
                <button 
                  onClick={applyForMonetization}
                  disabled={!isEligible || loading}
                  className="w-full bg-brand text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-brand/20 disabled:opacity-30 disabled:shadow-none hover:scale-[1.02] active:scale-95 transition-all"
                >
                  {loading ? t('applying') : t('apply_now')}
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
