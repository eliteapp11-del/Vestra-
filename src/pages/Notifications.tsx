import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc, writeBatch, deleteDoc, arrayUnion, increment, addDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import { Heart, MessageCircle, UserPlus, Bookmark, CheckCircle2, BellOff, ArrowRight, X, Check } from 'lucide-react';
import { useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';

export default function Notifications() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [followRequests, setFollowRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    const qRequests = query(
      collection(db, 'followRequests'),
      where('targetId', '==', auth.currentUser.uid),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeRequests = onSnapshot(qRequests, async (snapshot) => {
      const requests = await Promise.all(snapshot.docs.map(async (d) => {
        const data = d.data();
        const userSnap = await getDoc(doc(db, 'users', data.requesterId));
        return { 
          id: d.id, 
          ...data, 
          requester: userSnap.exists() ? userSnap.data() : null 
        };
      }));
      setFollowRequests(requests);
    });

    return () => {
      unsubscribe();
      unsubscribeRequests();
    };
  }, []);

  const acceptRequest = async (request: any) => {
    if (!auth.currentUser) return;
    try {
      const batch = writeBatch(db);
      
      // Update follow request status
      batch.update(doc(db, 'followRequests', request.id), { status: 'accepted' });
      
      // Update both user profiles
      batch.update(doc(db, 'users', auth.currentUser.uid), {
        followers: arrayUnion(request.requesterId),
        followersCount: increment(1)
      });
      batch.update(doc(db, 'users', request.requesterId), {
        following: arrayUnion(auth.currentUser.uid),
        followingCount: increment(1)
      });

      // Add a notification for the requester
      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        recipientId: request.requesterId,
        senderId: auth.currentUser.uid,
        senderName: auth.currentUser.displayName,
        senderPhoto: auth.currentUser.photoURL,
        type: 'follow_accept',
        read: false,
        createdAt: serverTimestamp()
      });

      await batch.commit();
    } catch (err) {
      console.error(err);
    }
  };

  const declineRequest = async (requestId: string) => {
    try {
      await updateDoc(doc(db, 'followRequests', requestId), { status: 'declined' });
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    if (!auth.currentUser) return;
    const batch = writeBatch(db);
    notifications.forEach(notif => {
      if (!notif.read) {
        batch.update(doc(db, 'notifications', notif.id), { read: true });
      }
    });
    await batch.commit();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'like': return <Heart size={16} className="text-red-500 fill-red-500" />;
      case 'comment': return <MessageCircle size={16} className="text-blue-500 fill-blue-500" />;
      case 'follow': 
      case 'follow_accept': return <UserPlus size={16} className="text-green-500 fill-green-500" />;
      case 'save': return <Bookmark size={16} className="text-orange-500 fill-orange-500" />;
      default: return <BellOff size={16} />;
    }
  };

  const getMessage = (notif: any) => {
    switch (notif.type) {
      case 'like': return t('notif_like', { defaultValue: 'liked your post' });
      case 'comment': return t('notif_comment', { defaultValue: 'commented on your post' });
      case 'follow': return t('notif_follow', { defaultValue: 'started following you' });
      case 'follow_accept': return t('notif_follow_accept', { defaultValue: 'accepted your follow request' });
      case 'save': return t('notif_save', { defaultValue: 'saved your post' });
      case 'message': return t('notif_message', { defaultValue: 'sent you a message' });
      default: return '';
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-12 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-display font-bold tracking-tighter text-glow">{t('notifications', { defaultValue: 'Notifications' })}</h1>
          <p className="text-zinc-500 font-medium">{t('notif_subtitle', { defaultValue: 'Stay updated with your social circle' })}</p>
        </div>
        <button 
          onClick={markAllAsRead}
          className="text-xs font-black uppercase tracking-widest text-brand hover:opacity-80 px-4 py-2 bg-brand/5 rounded-xl transition-all"
        >
          {t('mark_read', { defaultValue: 'Mark all read' })}
        </button>
      </div>

      {/* Follow Requests */}
      <AnimatePresence>
        {followRequests.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-2">{t('follow_requests', { defaultValue: 'Follow Requests' })}</h2>
            <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-[2rem] p-6 space-y-4 shadow-xl shadow-yellow-500/5">
              {followRequests.map((request) => (
                <div key={request.id} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-zinc-100">
                      {request.requester?.photoURL && <img src={request.requester.photoURL} alt="User" className="w-full h-full object-cover" />}
                    </div>
                    <div>
                      <p className="text-sm font-bold tracking-tight">@{request.requester?.username}</p>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest italic">{request.requester?.displayName}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => acceptRequest(request)}
                      className="p-2 bg-green-500 text-white rounded-xl hover:scale-105 transition-all shadow-lg shadow-green-500/20"
                    >
                      <Check size={18} strokeWidth={3} />
                    </button>
                    <button 
                      onClick={() => declineRequest(request.id)}
                      className="p-2 bg-zinc-200 dark:bg-zinc-800 text-zinc-500 rounded-xl hover:scale-105 transition-all"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-3">
        {loading ? (
          Array(5).fill(0).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-zinc-900 rounded-3xl animate-pulse" />
          ))
        ) : notifications.length === 0 && followRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-20 text-zinc-500 space-y-4">
            <div className="w-20 h-20 bg-zinc-100 dark:bg-zinc-900 rounded-full flex items-center justify-center">
              <BellOff size={32} />
            </div>
            <p className="font-bold tracking-widest text-xs uppercase">{t('no_notifs', { defaultValue: 'Nothing yet' })}</p>
          </div>
        ) : (
          <AnimatePresence>
            {notifications.map((notif) => (
              <motion.div
                key={notif.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                onClick={() => {
                  if (!notif.read) updateDoc(doc(db, 'notifications', notif.id), { read: true });
                  if (notif.postId) navigate(`/watch/${notif.postId}`);
                  else navigate(`/profile/${notif.senderId}`);
                }}
                className={`p-4 rounded-3xl flex items-center gap-4 transition-all hover:scale-[1.01] cursor-pointer ${
                  notif.read ? 'bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800/50' : 'bg-brand/5 border border-brand/20 dark:bg-brand/10 shadow-lg shadow-brand/5'
                }`}
              >
                <div className="relative">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-neo">
                    {notif.senderPhoto && <img src={notif.senderPhoto} alt="User" className="w-full h-full object-cover" />}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-white dark:bg-zinc-900 rounded-lg flex items-center justify-center shadow-md">
                    {getIcon(notif.type)}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium tracking-tight">
                    <span className="font-bold text-zinc-900 dark:text-white me-1.5 focus:text-brand transition-colors">{notif.senderName}</span>
                    <span className="text-zinc-500 dark:text-zinc-400">{getMessage(notif)}</span>
                  </p>
                  <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest mt-1 block">
                    {notif.createdAt?.toDate ? formatDistanceToNow(notif.createdAt.toDate(), { 
                      addSuffix: true,
                      locale: i18n.language === 'ar' ? ar : enUS 
                    }) : ''}
                  </span>
                </div>

                {notif.postMedia && (
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex-shrink-0">
                    <img src={notif.postMedia} alt="Post" className="w-full h-full object-cover" />
                  </div>
                )}
                
                {!notif.read && (
                  <div className="w-2 h-2 bg-brand rounded-full animate-pulse shadow-[0_0_8px_rgba(var(--brand-rgb),0.8)]" />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
