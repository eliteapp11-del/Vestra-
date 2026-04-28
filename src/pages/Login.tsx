import { useState } from 'react';
import { auth, db } from '../lib/firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { LogIn, Sparkles, Globe, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';

export default function Login() {
  const { t } = useTranslation();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginWithGoogle = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          username: user.email?.split('@')[0] || `user_${Math.random().toString(36).substr(2, 5)}`,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          bio: '',
          role: 'user',
          isVerified: false,
          followersCount: 0,
          followingCount: 0,
          totalViews: 0,
          isPrivate: false,
          accountType: 'personal',
          monetizationStatus: 'none',
          followers: [],
          following: [],
          createdAt: serverTimestamp(),
        });
      }
    } catch (err: any) {
      console.error('Login Error:', err);
      if (err.code === 'auth/cancelled-popup-request') {
        setError(t('login_cancelled', { defaultValue: 'Login request cancelled or already in progress.' }));
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError(t('popup_closed', { defaultValue: 'Login popup was closed before completion.' }));
      } else {
        setError(err.message || 'An error occurred during login.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-black overflow-hidden">
      {/* Left side - Cinematic Branding */}
      <div className="hidden lg:flex flex-1 relative items-center justify-center p-20">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://images.unsplash.com/photo-1614850523296-d8c1af93d400?auto=format&fit=crop&q=80&w=2000" 
            className="w-full h-full object-cover opacity-40 mix-blend-overlay scale-110 motion-safe:animate-[zoom_60s_infinite_alternate]" 
            alt="Cinematic Background" 
          />
          <div className="absolute inset-0 bg-gradient-to-br from-brand/20 via-black to-black" />
        </div>

        <div className="relative z-10 space-y-8 max-w-2xl">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <h1 className="text-[10vw] font-display font-bold leading-[0.85] tracking-tighter text-white text-glow">
              VES<br/>TRA
            </h1>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="space-y-4"
          >
            <p className="text-2xl text-zinc-400 font-light max-w-md leading-relaxed">
              Experience the evolution of social connectivity. Where stories meet cinema.
            </p>
            <div className="flex gap-8 pt-4">
              <Feature icon={Sparkles} text="Next-Gen UI" />
              <Feature icon={Globe} text="Global Reach" />
              <Feature icon={ShieldCheck} text="Secure Logic" />
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side - Login Terminal */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-zinc-950">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md space-y-12"
        >
          <div className="lg:hidden text-center space-y-2">
            <h1 className="text-5xl font-display font-bold text-brand leading-none">{t('app_name')}</h1>
            <p className="text-zinc-500 font-medium">The ultimate social hybrid</p>
          </div>

          <div className="space-y-6">
            <div className="text-center lg:text-start space-y-2">
              <h2 className="text-3xl font-bold tracking-tight text-white">Welcome back</h2>
              <p className="text-zinc-500">Sign in to join the conversation.</p>
            </div>

            <div className="space-y-4">
              <button 
                onClick={loginWithGoogle}
                disabled={loading}
                className="group relative w-full bg-white text-black font-bold h-16 rounded-2xl flex items-center justify-center gap-4 hover:bg-zinc-200 transition-all active:scale-[0.98] overflow-hidden disabled:opacity-50"
              >
                <div className="absolute inset-0 bg-brand/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                {loading ? (
                  <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <LogIn size={22} className="group-hover:translate-x-1 transition-transform" />
                )}
                <span className="relative z-10 text-lg">{loading ? 'Connecting...' : t('login_with_google')}</span>
              </button>

              {error && (
                <motion.p 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-500 text-[10px] font-black uppercase tracking-widest text-center bg-red-500/10 p-3 rounded-xl border border-red-500/20"
                >
                  {error}
                </motion.p>
              )}
            </div>
          </div>

          <div className="pt-8 border-t border-zinc-900 grid grid-cols-2 gap-4 text-center">
            <div>
              <p className="text-white font-bold text-xl">1M+</p>
              <p className="text-zinc-600 text-xs uppercase font-bold tracking-widest">Active Creators</p>
            </div>
            <div>
              <p className="text-white font-bold text-xl">24/7</p>
              <p className="text-zinc-600 text-xs uppercase font-bold tracking-widest">Global Support</p>
            </div>
          </div>

          <div className="text-center">
             <p className="text-zinc-600 text-xs">
              By continuing, you agree to VESTRA's <br/>
              <span className="text-zinc-400 font-medium cursor-pointer hover:text-white transition-colors">Terms of Service</span> & <span className="text-zinc-400 font-medium cursor-pointer hover:text-white transition-colors">Privacy Policy</span>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Feature({ icon: Icon, text }: { icon: any, text: string }) {
  return (
    <div className="flex items-center gap-2 text-zinc-500">
      <div className="p-2 bg-zinc-900 rounded-lg text-brand">
        <Icon size={18} />
      </div>
      <span className="text-xs font-bold uppercase tracking-widest">{text}</span>
    </div>
  );
}

