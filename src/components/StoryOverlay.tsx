import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Send, Eye, MoreHorizontal, CheckCircle2, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { db, auth } from '../lib/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, setDoc, serverTimestamp, collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { cn } from '../lib/utils';

export default function StoryOverlay({ stories, initialIndex, onClose }: { stories: any[], initialIndex: number, onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showViewers, setShowViewers] = useState(false);
  const [viewersData, setViewersData] = useState<any[]>([]);
  const [author, setAuthor] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [isLiked, setIsLiked] = useState(false);
  
  const currentStory = stories[currentIndex];
  const isMine = currentStory?.authorId === auth.currentUser?.uid;

  useEffect(() => {
    if (!currentStory) return;
    
    // Fetch author
    const fetchAuthor = async () => {
      const snap = await getDoc(doc(db, 'users', currentStory.authorId));
      if (snap.exists()) setAuthor(snap.data());
    };
    fetchAuthor();

    // Mark as seen
    const markSeen = async () => {
      if (auth.currentUser && !currentStory.viewers?.includes(auth.currentUser.uid)) {
        await updateDoc(doc(db, 'stories', currentStory.id), {
          viewers: arrayUnion(auth.currentUser.uid)
        });
      }
    };
    markSeen();

    setIsLiked(currentStory.likes?.includes(auth.currentUser?.uid));
    setProgress(0);
  }, [currentIndex]);

  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 100;
        return prev + 1;
      });
    }, 50); // 5 seconds total (100 * 50ms)

    return () => clearInterval(timer);
  }, [currentIndex, isPaused]);

  useEffect(() => {
    if (progress >= 100) {
      handleNext();
    }
  }, [progress]);

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const sendNotification = async (type: 'notif_like' | 'notif_comment') => {
    if (!auth.currentUser || currentStory.authorId === auth.currentUser.uid) return;
    
    await addDoc(collection(db, 'notifications'), {
      recipientId: currentStory.authorId,
      senderId: auth.currentUser.uid,
      senderName: auth.currentUser.displayName || 'Vestra User',
      senderPhoto: auth.currentUser.photoURL,
      type: type === 'notif_like' ? 'like' : 'message',
      postId: currentStory.id,
      postMedia: currentStory.url,
      read: false,
      createdAt: serverTimestamp()
    });
  };

  const handleLike = async () => {
    if (!auth.currentUser) return;
    const storyId = currentStory.id;
    const storyRef = doc(db, 'stories', storyId);
    const newIsLiked = !isLiked;
    
    setIsLiked(newIsLiked);
    await updateDoc(storyRef, {
      likes: newIsLiked ? arrayUnion(auth.currentUser.uid) : arrayRemove(auth.currentUser.uid)
    });

    if (newIsLiked) {
      sendNotification('notif_like');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || !auth.currentUser) return;

    const text = reply;
    setReply('');
    
    const chatId = [auth.currentUser.uid, currentStory.authorId].sort().join('_');
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);
    
    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        participants: [auth.currentUser.uid, currentStory.authorId],
        updatedAt: serverTimestamp()
      });
    }

    await addDoc(collection(db, `chats/${chatId}/messages`), {
      senderId: auth.currentUser.uid,
      text: text,
      type: 'story_reply',
      storyUrl: currentStory.url,
      storyAuthorName: author?.username || 'User',
      createdAt: serverTimestamp()
    });

    await updateDoc(chatRef, {
      lastMessage: {
        text: `${t('replied_to_story', { defaultValue: 'Replied to story' })}: ${text}`,
        senderId: auth.currentUser.uid,
        createdAt: new Date()
      },
      updatedAt: serverTimestamp()
    });

    sendNotification('notif_comment');
  };

  const fetchViewers = async () => {
    if (!isMine) return;
    setShowViewers(true);
    const vData = [];
    for (const uid of currentStory.viewers || []) {
      const uSnap = await getDoc(doc(db, 'users', uid));
      if (uSnap.exists()) vData.push(uSnap.data());
    }
    setViewersData(vData);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black flex items-center justify-center">
      <div className="relative w-full max-w-lg h-full md:h-[90vh] md:rounded-3xl overflow-hidden shadow-2xl flex flex-col bg-zinc-900">
        
        {/* Media */}
        <div className="flex-1 relative flex items-center justify-center" onMouseDown={() => setIsPaused(true)} onMouseUp={() => setIsPaused(false)}>
          {currentStory.type === 'video' ? (
            <video src={currentStory.url} className="w-full h-full object-cover" autoPlay muted playsInline onEnded={handleNext} />
          ) : (
            <img src={currentStory.url} className="w-full h-full object-cover" alt="Story" referrerPolicy="no-referrer" />
          )}

          {/* Navigation Overlay */}
          <div className="absolute inset-x-0 h-full flex pointer-events-none">
            <div className="w-1/3 h-full pointer-events-auto cursor-pointer" onClick={handlePrev} />
            <div className="w-2/3 h-full pointer-events-auto cursor-pointer" onClick={handleNext} />
          </div>

          {/* Controls Overlay */}
          <div className="absolute inset-0 z-20 pointer-events-none">
            <div className="p-4 space-y-4 bg-gradient-to-b from-black/60 to-transparent pointer-events-auto">
              <div className="flex gap-1.5 overflow-hidden">
                {stories.map((_, i) => (
                  <div key={i} className="flex-1 h-0.5 bg-white/20 rounded-full overflow-hidden">
                    <div 
                      className={cn("h-full bg-white transition-all duration-75", i < currentIndex ? "w-full" : i === currentIndex ? "" : "w-0")} 
                      style={{ width: i === currentIndex ? `${progress}%` : undefined }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <div 
                  onClick={() => {
                    onClose();
                    navigate(`/profile/${currentStory.authorId}`);
                  }}
                  className="flex items-center gap-3 cursor-pointer group/author"
                >
                  <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white shadow-lg group-hover/author:scale-110 transition-transform">
                    {author?.photoURL && <img src={author.photoURL} alt={author.username} referrerPolicy="no-referrer" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-white text-sm tracking-tight">{author?.username}</span>
                      {author?.isVerified && <CheckCircle2 className="text-blue-400 fill-blue-400" size={14} />}
                    </div>
                    <span className="text-[10px] text-white/70 font-bold uppercase tracking-widest">
                       {currentStory.createdAt?.toDate ? formatDistanceToNow(currentStory.createdAt.toDate(), { 
                        addSuffix: true, 
                        locale: i18n.language === 'ar' ? ar : enUS 
                      }) : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={onClose} className="p-2 text-white hover:bg-white/10 rounded-full transition-colors"><X size={24} /></button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 bg-gradient-to-t from-black/80 to-transparent absolute bottom-0 inset-x-0 z-30">
          {isMine ? (
            <div 
              onClick={fetchViewers}
              className="flex items-center gap-2 text-white/80 cursor-pointer hover:text-white transition-colors p-2 bg-white/10 backdrop-blur-md rounded-2xl w-max"
            >
              <Eye size={18} />
              <span className="text-xs font-bold tracking-widest">{t('viewed_by', { defaultValue: 'Seen by' })} {currentStory.viewers?.length || 0}</span>
            </div>
          ) : (
            <form onSubmit={handleReply} className="flex items-center gap-4">
              <input 
                type="text" 
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={t('reply_story', { defaultValue: 'Send a message...' })}
                className="flex-1 bg-white/20 backdrop-blur-md border border-white/20 rounded-full py-3 px-6 text-white placeholder:text-white/60 outline-none focus:ring-2 ring-brand"
              />
              <button 
                type="button" 
                onClick={handleLike}
                className={cn("transition-all active:scale-150", isLiked ? "text-brand" : "text-white")}
              >
                <Heart size={28} fill={isLiked ? "currentColor" : "none"} strokeWidth={isLiked ? 0 : 2} />
              </button>
              <button type="submit" className="text-white hover:text-brand transition-colors">
                <Send size={28} />
              </button>
            </form>
          )}
        </div>

        {/* Viewers Panel Modal */}
        <AnimatePresence>
          {showViewers && (
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="absolute inset-x-0 bottom-0 top-[30%] bg-zinc-900 rounded-t-[2.5rem] z-50 flex flex-col overflow-hidden"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="font-bold text-lg">{t('viewers', { defaultValue: 'Viewers' })} ({currentStory.viewers?.length || 0})</h3>
                <button onClick={() => setShowViewers(false)} className="p-2 bg-zinc-800 rounded-full"><X size={20} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {viewersData.map((v) => (
                  <div key={v.uid} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl overflow-hidden bg-zinc-800">
                        <img src={v.photoURL} alt={v.username} referrerPolicy="no-referrer" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-sm tracking-tight">{v.username}</span>
                          {v.isVerified && <CheckCircle2 size={12} className="text-blue-500 fill-blue-500" />}
                        </div>
                        <p className="text-xs text-zinc-500 font-medium">{v.displayName}</p>
                      </div>
                    </div>
                    <button className="px-5 py-1.5 bg-brand text-white text-xs font-bold rounded-lg">{t('follow')}</button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
