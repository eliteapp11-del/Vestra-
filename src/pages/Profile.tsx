import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { db, auth } from '../lib/firebase';
import { doc, collection, query, where, orderBy, onSnapshot, updateDoc, getDocs, limit, serverTimestamp, addDoc, arrayUnion, arrayRemove, increment, setDoc } from 'firebase/firestore';
import { Settings, Grid, Play, Bookmark, CheckCircle2, UserPlus, Plus, MessageCircle, Loader2, Heart, Camera, Film, X, AlertCircle, Zap, Shield } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import CreatePostModal from '../components/CreatePostModal';

function CreatorStatCard({ label, value, icon: Icon }: any) {
  return (
    <div className="bg-zinc-50 dark:bg-zinc-800/50 p-6 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-sm transition-all hover:bg-white dark:hover:bg-zinc-800">
      <div className="flex items-center justify-between mb-2">
        <div className="p-2 bg-brand/10 rounded-xl">
          <Icon size={20} className="text-brand" />
        </div>
      </div>
      <p className="text-2xl font-black tracking-tight">{value}</p>
      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-1">{label}</p>
    </div>
  );
}

function MonetizationStatus({ status, stats }: { status: string, stats: { followers: number, views: number } }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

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
        username: auth.currentUser.displayName,
        stats,
        status: 'pending',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const isEligible = stats.followers >= 1000 && stats.views >= 200000;

  return (
    <div className="bg-zinc-50 dark:bg-zinc-800/50 p-6 rounded-3xl border border-zinc-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between group hover:border-brand/30 transition-all">
      <div>
        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">{t('monetization')}</p>
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-2 h-2 rounded-full",
            status === 'approved' ? "bg-green-500 animate-pulse" : status === 'pending' ? "bg-yellow-500 animate-pulse" : "bg-zinc-400"
          )} />
          <p className="font-black text-xs uppercase tracking-widest">
            {status === 'approved' ? t('active') : status === 'pending' ? t('pending') : t('not_enabled')}
          </p>
        </div>
      </div>
      
      {status === 'none' && (
        <button 
          onClick={() => isEligible ? applyForMonetization() : navigate('/settings')}
          disabled={loading}
          className={cn(
            "mt-4 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-95",
            isEligible ? "bg-brand text-white shadow-lg shadow-brand/20" : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500"
          )}
        >
          {loading ? t('applying') : isEligible ? t('apply_now') : t('view_requirements', { defaultValue: 'Requirements' })}
        </button>
      )}
    </div>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { userId } = useParams();
  const navigate = useNavigate();
  const targetId = userId || auth.currentUser?.uid;
  const isOwnProfile = targetId === auth.currentUser?.uid;
  
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'reels' | 'watch' | 'saved'>('posts');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [followRequest, setFollowRequest] = useState<any>(null);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);

  const isFollowing = profile?.followers?.includes(auth.currentUser?.uid);
  const canSeeContent = isOwnProfile || !profile?.isPrivate || isFollowing;

  const toggleFollow = async () => {
    if (!auth.currentUser || !profile || targetId === auth.currentUser.uid) return;
    
    const contextId = [auth.currentUser.uid, targetId].sort().join('_');
    const userRef = doc(db, 'users', targetId);
    const currentUserRef = doc(db, 'users', auth.currentUser.uid);

    try {
      if (isFollowing) {
        // Unfollow
        await updateDoc(userRef, {
          followers: arrayRemove(auth.currentUser.uid),
          followersCount: increment(-1)
        });
        await updateDoc(currentUserRef, {
          following: arrayRemove(targetId),
          followingCount: increment(-1)
        });
      } else if (profile.isPrivate) {
        // Private account -> Send Follow Request
        if (followRequest) {
          // Cancel request
          await updateDoc(doc(db, 'followRequests', contextId), { status: 'cancelled' });
        } else {
          await setDoc(doc(db, 'followRequests', contextId), {
            requesterId: auth.currentUser.uid,
            targetId: targetId,
            status: 'pending',
            createdAt: serverTimestamp()
          });
        }
      } else {
        // Public account -> Direct Follow
        await updateDoc(userRef, {
          followers: arrayUnion(auth.currentUser.uid),
          followersCount: increment(1)
        });
        await updateDoc(currentUserRef, {
          following: arrayUnion(targetId),
          followingCount: increment(1)
        });
        
        // Notify
        await addDoc(collection(db, 'notifications'), {
          recipientId: targetId,
          senderId: auth.currentUser.uid,
          senderName: auth.currentUser.displayName,
          senderPhoto: auth.currentUser.photoURL,
          type: 'follow',
          read: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!targetId || !auth.currentUser) return;

    // Profile listener
    const unsubProfile = onSnapshot(doc(db, 'users', targetId), (snap) => {
      if (snap.exists()) setProfile(snap.data());
    });

    // Follow request listener
    const contextId = [auth.currentUser.uid, targetId].sort().join('_');
    const unsubRequest = onSnapshot(doc(db, 'followRequests', contextId), (snap) => {
       if (snap.exists() && snap.data()?.status === 'pending') {
         setFollowRequest(snap.data());
       } else {
         setFollowRequest(null);
       }
    });

    // Pending requests count listener
    let unsubPendingCount = () => {};
    if (isOwnProfile) {
      const qPending = query(collection(db, 'followRequests'), where('targetId', '==', auth.currentUser.uid), where('status', '==', 'pending'));
      unsubPendingCount = onSnapshot(qPending, (snap) => {
        setPendingRequestsCount(snap.size);
      });
    }

    return () => {
      unsubProfile();
      unsubRequest();
      unsubPendingCount();
    };
  }, [targetId, auth.currentUser?.uid, isOwnProfile]);

  useEffect(() => {
    if (!targetId || !profile || !canSeeContent) {
      setPosts([]);
      return;
    }

    const q = query(collection(db, 'posts'), where('authorId', '==', targetId), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error(err));

    return () => unsubPosts();
  }, [targetId, profile?.isPrivate, isFollowing, isOwnProfile, canSeeContent]);

  if (!profile) return (
    <div className="h-96 flex items-center justify-center">
      <Loader2 className="animate-spin text-brand" size={40} />
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-12 pb-24">
      {/* Header Actions */}
      <div className="flex items-center justify-between px-8 relative z-50">
        <div className="flex items-center gap-3">
          {isOwnProfile && (
            <button 
              onClick={() => navigate('/settings')}
              className="p-3 bg-white dark:bg-zinc-900 text-zinc-500 rounded-2xl hover:bg-brand hover:text-white transition-all shadow-xl border border-zinc-100 dark:border-zinc-800"
              title={t('settings')}
            >
              <Settings size={20} />
            </button>
          )}
        </div>

        {isOwnProfile && (
          <div className="flex items-center gap-3">
             {pendingRequestsCount > 0 && (
               <button 
                 onClick={() => navigate('/notifications')}
                 className="px-4 py-2 bg-yellow-500/10 text-yellow-600 rounded-xl font-bold text-[10px] uppercase tracking-widest flex items-center gap-2 animate-pulse shadow-sm border border-yellow-500/20"
               >
                 <UserPlus size={14} />
                 {pendingRequestsCount} {t('pending')}
               </button>
             )}
            <button 
              onClick={() => setIsCreateOpen(true)}
              className="p-3 bg-zinc-900 text-white rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 px-6 border border-white/5"
            >
              <Plus size={20} strokeWidth={3} />
              <span className="font-bold text-xs uppercase tracking-widest whitespace-nowrap">{t('create')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Profile Info Card */}
      <div className="bg-white dark:bg-zinc-950 rounded-[3rem] p-8 md:p-12 neo-shadow border border-zinc-100 dark:border-zinc-800 relative overflow-hidden">
        <div className="flex flex-col md:flex-row gap-12 items-center md:items-start relative z-10">
          <div className="relative group">
            <div className="w-32 h-32 md:w-44 md:h-44 rounded-[2.5rem] p-1.5 bg-gradient-to-tr from-brand via-orange-500 to-yellow-400 rotate-3 transition-transform group-hover:rotate-6">
              <div className="w-full h-full rounded-[2.2rem] bg-white dark:bg-zinc-950 p-1">
                <div className="w-full h-full rounded-[1.8rem] overflow-hidden bg-zinc-100 dark:bg-zinc-800 shadow-inner">
                  <img src={profile.photoURL} alt={profile.displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>
            {profile.accountType === 'creator' && (
              <div className="absolute -top-2 -right-2 bg-brand text-white p-2 rounded-xl shadow-lg border-2 border-white dark:border-zinc-900 rotate-12">
                <Zap size={16} fill="white" />
              </div>
            )}
          </div>

          <div className="flex-1 space-y-6 text-center md:text-start">
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row items-center gap-4">
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-display font-bold tracking-tighter">
                    @{profile.username}
                  </h1>
                  {profile.isVerified && <CheckCircle2 className="text-blue-500 fill-blue-500" size={20} />}
                  {profile.isPrivate && <Shield size={16} className="text-zinc-400" />}
                </div>
                
                <div className="flex gap-2">
                  {!isOwnProfile ? (
                    <>
                      <button 
                        onClick={toggleFollow}
                        className={cn(
                          "px-8 py-2.5 font-bold rounded-2xl transition-all active:scale-95 text-xs uppercase tracking-widest",
                          isFollowing 
                            ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200" 
                            : followRequest 
                              ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
                              : "bg-brand text-white hover:bg-brand-hover shadow-lg shadow-brand/20"
                        )}
                      >
                        {isFollowing ? t('unfollow') : followRequest ? t('status_pending') : t('follow')}
                      </button>
                      <button 
                        onClick={() => navigate(`/messages/${[auth.currentUser?.uid, targetId].sort().join('_')}`)}
                        className="px-8 py-2.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all active:scale-95 text-xs uppercase tracking-widest"
                      >
                        {t('messages')}
                      </button>
                    </>
                  ) : (
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setIsEditOpen(true)}
                        className="px-8 py-2.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all active:scale-95 text-xs uppercase tracking-widest"
                      >
                        {t('edit_profile')}
                      </button>
                      {!profile.accountType || profile.accountType === 'personal' ? (
                        <button 
                          onClick={() => navigate('/settings')}
                          className="px-4 py-2.5 bg-brand text-white font-bold rounded-2xl hover:opacity-90 transition-all active:scale-95 text-[10px] uppercase tracking-widest"
                        >
                          {t('creator_studio')}
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-center md:justify-start gap-10">
                <div className="text-center group cursor-pointer">
                  <p className="text-xl font-display font-black group-hover:text-brand transition-colors tracking-tight">{posts.length}</p>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t('posts')}</p>
                </div>
                <div className="text-center group cursor-pointer">
                  <p className="text-xl font-display font-black group-hover:text-brand transition-colors tracking-tight">
                    {(!canSeeContent && !isOwnProfile) ? '—' : (profile.followersCount || 0)}
                  </p>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t('followers')}</p>
                </div>
                <div className="text-center group cursor-pointer">
                  <p className="text-xl font-display font-black group-hover:text-brand transition-colors tracking-tight">
                    {(!canSeeContent && !isOwnProfile) ? '—' : (profile.followingCount || 0)}
                  </p>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{t('following')}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-bold text-zinc-900 dark:text-zinc-100 text-lg">{profile.displayName}</p>
                <p className="text-sm text-zinc-500 font-medium leading-relaxed max-w-md italic">{profile.bio || `Welcome to ${profile.username}'s vibe.`}</p>
              </div>
            </div>
          </div>
        </div>

        {isOwnProfile && profile.accountType === 'creator' && (
          <div className="mt-8 pt-8 border-t border-zinc-100 dark:border-zinc-800/50">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2">
                <Zap size={14} className="text-brand fill-brand" />
                {t('creator_studio')}
              </h3>
              <button 
                onClick={() => navigate('/settings')}
                className="text-[10px] font-bold text-brand uppercase tracking-widest hover:underline"
              >
                {t('view_insights', { defaultValue: 'View Insights' })}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content Section */}
      {!canSeeContent ? (
        <div className="py-24 text-center space-y-6 bg-zinc-50 dark:bg-zinc-900/30 rounded-[3rem] border border-dashed border-zinc-200 dark:border-zinc-800">
          <div className="w-24 h-24 bg-white dark:bg-zinc-800 rounded-[2.5rem] mx-auto flex items-center justify-center shadow-xl border border-zinc-100 dark:border-zinc-700">
             <Shield size={40} className="text-zinc-300" />
          </div>
          <div className="space-y-2">
            <p className="font-black text-zinc-900 dark:text-white uppercase tracking-[0.2em] text-sm">{t('private_account', { defaultValue: 'Private Account' })}</p>
            <p className="text-xs text-zinc-400 font-bold max-w-xs mx-auto leading-relaxed">{t('private_message', { defaultValue: 'Follow @' + profile.username + ' to see their photos and videos.' })}</p>
          </div>
          {(!followRequest && !isFollowing) && (
            <button 
              onClick={toggleFollow}
              className="px-10 py-3 bg-brand text-white font-black rounded-2xl hover:scale-105 transition-all shadow-xl shadow-brand/20 uppercase text-[10px] tracking-widest"
            >
              {t('follow_to_see', { defaultValue: 'Follow to see content' })}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Tabs */}
          <div className="flex items-center justify-center gap-10 border-b border-zinc-100 dark:border-zinc-800/50 pb-4">
            {[
              { id: 'posts', icon: Grid, label: t('posts') },
              { id: 'reels', icon: Film, label: t('reels', { defaultValue: 'Reels' }) },
              { id: 'watch', icon: Play, label: t('watch') },
              { id: 'saved', icon: Bookmark, label: t('saved') }
            ].map((tab) => (
              <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 pb-2 transition-all relative font-bold text-[10px] uppercase tracking-[0.2em]",
                  activeTab === tab.id ? "text-brand" : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                )}
              >
                <tab.icon size={16} />
                <span>{tab.label}</span>
                {activeTab === tab.id && <motion.div layoutId="tab-line" className="absolute -bottom-[1px] inset-x-0 h-0.5 bg-brand rounded-full" />}
              </button>
            ))}
          </div>

          {/* Posts Grid */}
          <div className="grid grid-cols-3 gap-1 md:gap-4 px-1 md:px-0">
            {posts.filter(p => {
               if (activeTab === 'posts') return !p.isReel && !p.isWatch;
               if (activeTab === 'reels') return p.isReel;
               if (activeTab === 'watch') return p.isWatch;
               return true;
            }).map((post) => (
              <motion.div 
                key={post.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -4 }}
                onClick={() => navigate(post.isWatch ? `/watch/${post.id}` : '#')}
                className="aspect-square bg-zinc-100 dark:bg-zinc-800 rounded-2xl md:rounded-[2rem] overflow-hidden relative group cursor-pointer border border-zinc-100 dark:border-zinc-800 shadow-sm"
              >
                {post.type === 'video' ? (
                  <video src={post.url} className="w-full h-full object-cover" />
                ) : (
                  <img src={post.url} alt="Post" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                )}
                {post.isWatch && <div className="absolute top-3 right-3 p-1.5 bg-black/40 backdrop-blur-md rounded-lg text-white"><Play size={12} fill="white" /></div>}
                {post.isReel && <div className="absolute top-3 right-3 p-1.5 bg-black/40 backdrop-blur-md rounded-lg text-white"><Film size={12} /></div>}
                
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6 text-white font-display text-lg">
                  <div className="flex items-center gap-4">
                     <div className="flex items-center gap-1.5"><Heart size={18} fill="white" /> <span>{post.likesCount || 0}</span></div>
                     <div className="flex items-center gap-1.5"><MessageCircle size={18} fill="white" /> <span>{post.commentsCount || 0}</span></div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <CreatePostModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <AnimatePresence>
        {isEditOpen && <EditProfileModal profile={profile} onClose={() => setIsEditOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

function EditProfileModal({ profile, onClose }: { profile: any, onClose: () => void }) {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [username, setUsername] = useState(profile.username || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [photoURL, setPhotoURL] = useState(profile.photoURL || '');
  const [isChecking, setIsChecking] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let timeout: any;
    if (username !== profile.username && username.length >= 3) {
      setIsChecking(true);
      timeout = setTimeout(async () => {
        try {
          const q = query(collection(db, 'users'), where('username', '==', username), limit(1));
          const snap = await getDocs(q);
          if (!snap.empty) {
            setUsernameError('Username is already taken');
          } else {
            setUsernameError(null);
          }
        } catch (err) {
          console.error(err);
        } finally {
          setIsChecking(false);
        }
      }, 500);
    } else {
      setUsernameError(null);
    }
    return () => clearTimeout(timeout);
  }, [username, profile.username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (usernameError || !auth.currentUser) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        displayName,
        username,
        bio,
        photoURL,
        updatedAt: serverTimestamp()
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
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
        <div className="p-8 space-y-8 max-h-[80vh] overflow-y-auto no-scrollbar">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-display font-black tracking-tight uppercase">{t('edit_profile', { defaultValue: 'Edit Profile' })}</h2>
            <button onClick={onClose} className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors">
              <X size={24} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="flex justify-center">
              <div className="relative group cursor-pointer" onClick={() => {
                const url = prompt('Enter image URL:');
                if (url) setPhotoURL(url);
              }}>
                <div className="w-24 h-24 rounded-[2rem] bg-zinc-100 dark:bg-zinc-800 overflow-hidden ring-4 ring-brand/10 transition-all group-hover:ring-brand/20">
                  <img src={photoURL} alt="Preview" className="w-full h-full object-cover" />
                </div>
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-[2rem]">
                  <Camera size={20} className="text-white" />
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2">Display Name</label>
                  <input 
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-800 border-none rounded-2xl p-4 font-bold text-sm outline-none focus:ring-2 ring-brand transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2">Username</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">@</span>
                    <input 
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))}
                      className={cn(
                        "w-full bg-zinc-50 dark:bg-zinc-800 border-none rounded-2xl p-4 ps-10 font-bold text-sm outline-none focus:ring-2 ring-brand transition-all",
                        usernameError ? "ring-2 ring-red-500" : ""
                      )}
                    />
                    {isChecking && <Loader2 size={14} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-brand" />}
                  </div>
                  {usernameError && <p className="text-[10px] text-red-500 font-bold uppercase px-2 mt-1">{usernameError}</p>}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-2">Bio</label>
                <textarea 
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-800 border-none rounded-2xl p-4 font-bold text-sm outline-none focus:ring-2 ring-brand transition-all min-h-[100px]"
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={isSubmitting || !!usernameError}
              className="w-full bg-brand text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-brand/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="animate-spin mx-auto" /> : 'Save Changes'}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
