import { Outlet, Link, useLocation, useNavigate } from 'react-router';
import { Home, Play, MessageCircle, User, ShieldAlert, LogOut, Sun, Moon, Languages, Zap, Film, Settings, Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import CreatePostModal from './CreatePostModal';

export default function Layout({ isAdmin }: { isAdmin: boolean }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [isDark, setIsDark] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', auth.currentUser.uid),
      where('read', '==', false)
    );
    return onSnapshot(q, (snap) => setUnreadCount(snap.size));
  }, []);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const toggleLang = () => {
    i18n.changeLanguage(i18n.language === 'en' ? 'ar' : 'en');
  };

  const menuItems = [
    { icon: Home, label: t('home'), path: '/' },
    { icon: Film, label: t('reels', { defaultValue: 'Reels' }), path: '/reels' },
    { icon: Play, label: t('watch'), path: '/watch' },
    { icon: Bell, label: t('notifications', { defaultValue: 'Notifications' }), path: '/notifications', badge: true },
    { icon: User, label: t('profile'), path: '/profile' },
  ];

  if (isAdmin) {
    menuItems.push({ icon: ShieldAlert, label: t('admin'), path: '/admin' });
  }

  return (
    <div className="flex h-screen bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-50 transition-colors selection:bg-brand/30 overflow-hidden">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-72 border-e border-zinc-200 dark:border-zinc-800/50 h-full bg-white dark:bg-zinc-950 p-8 z-[60] flex-shrink-0">
        <div 
          onClick={() => navigate('/')}
          className="flex items-center gap-4 mb-14 cursor-pointer group px-2"
        >
           <div className="w-12 h-12 bg-brand rounded-3xl flex items-center justify-center shadow-2xl shadow-brand/40 group-hover:rotate-12 transition-transform duration-500">
              <Zap size={28} fill="white" className="text-white" />
           </div>
           <h1 className="text-3xl font-display font-black tracking-tighter text-zinc-900 dark:text-white uppercase leading-none">VESTRA</h1>
        </div>
        
        <nav className="flex-1 space-y-3 overflow-y-auto no-scrollbar">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-5 px-5 py-4 rounded-[2rem] transition-all group relative",
                  isActive 
                    ? "text-brand bg-brand/5" 
                    : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                 <div className={cn(
                   "transition-all duration-300",
                   isActive ? "scale-110 drop-shadow-[0_0_8px_rgba(var(--brand-rgb),0.5)]" : "group-hover:scale-110"
                 )}>
                  <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className={cn("text-[16px] tracking-tight transition-all", isActive ? "font-black" : "font-bold")}>{item.label}</span>
                {item.badge && unreadCount > 0 && (
                  <span className="ms-auto bg-brand text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full">
                    {unreadCount}
                  </span>
                )}
                {isActive && <motion.div layoutId="sidebar-accent" className="absolute left-0 w-1.5 h-6 bg-brand rounded-full" />}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 pt-8 border-t border-zinc-100 dark:border-zinc-800/50 mt-auto">
          <button onClick={() => navigate('/settings')} className="flex items-center gap-5 px-5 py-3.5 w-full rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500 transition-all font-bold text-sm uppercase tracking-widest">
            <Settings size={20} />
            <span>{t('settings')}</span>
          </button>
          <button onClick={toggleLang} className="flex items-center gap-5 px-5 py-3.5 w-full rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500 transition-all font-bold text-sm uppercase tracking-widest">
            <Languages size={20} />
            <span>{i18n.language === 'en' ? 'Arabic' : 'English'}</span>
          </button>
          <button onClick={() => setIsDark(!isDark)} className="flex items-center gap-5 px-5 py-3.5 w-full rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500 transition-all font-bold text-sm uppercase tracking-widest">
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button onClick={() => signOut(auth)} className="flex items-center gap-5 px-5 py-3.5 w-full rounded-2xl hover:bg-red-50 dark:hover:bg-red-950/20 text-red-500 transition-all font-bold text-sm uppercase tracking-widest mt-6">
            <LogOut size={20} />
            <span>{t('logout', { defaultValue: 'Logout' })}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden h-20 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-zinc-100 dark:border-zinc-800/50 flex items-center justify-between px-8 z-50">
          <div className="flex items-center gap-5">
             <button onClick={() => navigate('/messages')} className="text-zinc-500 relative">
               <MessageCircle size={22} />
               {unreadCount > 0 && (
                 <span className="absolute -top-1 -right-1 w-4 h-4 bg-brand text-white text-[9px] font-black flex items-center justify-center rounded-full border border-white dark:border-black">
                   {unreadCount}
                 </span>
               )}
             </button>
             <button onClick={() => setIsDark(!isDark)} className="text-zinc-500">
               {isDark ? <Sun size={22} /> : <Moon size={22} />}
             </button>
          </div>
          <div className="flex items-center gap-3" onClick={() => navigate('/')}>
            <h1 className="text-2xl font-display font-black tracking-tighter text-zinc-900 dark:text-white uppercase leading-none">VESTRA</h1>
            <div className="w-10 h-10 bg-brand rounded-2xl flex items-center justify-center shadow-lg shadow-brand/20">
              <Zap size={22} fill="white" className="text-white" />
            </div>
          </div>
        </header>
        
        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto no-scrollbar scroll-smooth">
          <div className="max-w-5xl mx-auto px-4 md:px-12 py-8 md:py-12 pb-36 md:pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Bottom Nav - Mobile */}
        <nav className="md:hidden absolute bottom-8 left-8 right-8 bg-zinc-900/90 backdrop-blur-2xl h-20 rounded-[2.5rem] flex items-center justify-around z-[70] shadow-2xl border border-white/10 overflow-hidden px-4">
          {menuItems.map((item) => {
             const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
             return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 w-full h-full transition-all relative",
                  isActive ? "text-brand" : "text-white/40"
                )}
              >
                <item.icon size={26} strokeWidth={isActive ? 2.5 : 2} />
                {(item as any).badge && unreadCount > 0 && (
                  <span className="absolute top-2 right-1/4 w-4 h-4 bg-brand text-white text-[9px] font-black flex items-center justify-center rounded-full border border-zinc-900">
                    {unreadCount}
                  </span>
                )}
                {isActive && (
                  <motion.div layoutId="nav-dot-mob" className="absolute -bottom-1.5 w-1.5 h-1.5 bg-brand rounded-full" />
                )}
              </Link>
             );
          })}
        </nav>
      </div>

      <CreatePostModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
}
