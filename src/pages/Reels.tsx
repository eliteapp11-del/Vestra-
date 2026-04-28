import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, orderBy, onSnapshot, limit, doc, getDoc, updateDoc, arrayUnion, arrayRemove, increment, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, MessageCircle, Share2, Music, UserCheck, Volume2, VolumeX, Eye, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { cn } from '../lib/utils';

export default function Reels() {
  const { t } = useTranslation();
  const [reels, setReels] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fetch videos marked as type: video and duration < 60 (or just all for now as demo)
    const q = query(
      collection(db, 'posts'), 
      where('type', '==', 'video'),
      orderBy('createdAt', 'desc'), 
      limit(20)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReels(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollPos = e.currentTarget.scrollTop;
    const height = e.currentTarget.clientHeight;
    const index = Math.round(scrollPos / height);
    if (index !== currentIndex) {
      setCurrentIndex(index);
    }
  };

  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      className="h-[calc(100vh-140px)] md:h-screen w-full max-w-lg mx-auto snap-y snap-mandatory overflow-y-auto no-scrollbar rounded-3xl"
    >
      {reels.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
          <div className="w-16 h-16 bg-zinc-100 dark:bg-zinc-900 rounded-full flex items-center justify-center animate-pulse">
            <Music size={24} />
          </div>
          <p className="font-bold tracking-widest text-[10px] uppercase">No Reels yet</p>
        </div>
      ) : (
        reels.map((reel, idx) => (
          <ReelItem key={reel.id} reel={reel} isActive={idx === currentIndex} />
        ))
      )}
    </div>
  );
}

function ReelItem({ reel, isActive }: { reel: any, isActive: boolean, key?: any }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isLiked, setIsLiked] = useState(reel.likes?.includes(auth.currentUser?.uid));
  const [likesCount, setLikesCount] = useState(reel.likesCount || 0);
  const [author, setAuthor] = useState<any>(null);

  useEffect(() => {
    setIsLiked(reel.likes?.includes(auth.currentUser?.uid));
    setLikesCount(reel.likesCount || 0);
  }, [reel.likes, reel.likesCount]);

  useEffect(() => {
    if (isActive) {
      videoRef.current?.play().catch(() => {});
    } else {
      videoRef.current?.pause();
      if (videoRef.current) videoRef.current.currentTime = 0;
    }
  }, [isActive]);

  useEffect(() => {
    const fetchAuthor = async () => {
      const snap = await getDoc(doc(db, 'users', reel.authorId));
      if (snap.exists()) setAuthor(snap.data());
    };
    fetchAuthor();
  }, [reel.authorId]);

  const sendNotification = async (type: 'like' | 'comment') => {
    if (!auth.currentUser || reel.authorId === auth.currentUser.uid) return;
    
    await addDoc(collection(db, 'notifications'), {
      recipientId: reel.authorId,
      senderId: auth.currentUser.uid,
      senderName: auth.currentUser.displayName || 'Vestra User',
      senderPhoto: auth.currentUser.photoURL,
      type,
      postId: reel.id,
      postMedia: reel.url,
      read: false,
      createdAt: serverTimestamp()
    });
  };

  const handleLike = async () => {
    if (!auth.currentUser) return;
    const postRef = doc(db, 'posts', reel.id);
    const newIsLiked = !isLiked;
    
    setIsLiked(newIsLiked);
    setLikesCount(prev => newIsLiked ? prev + 1 : prev - 1);

    await updateDoc(postRef, {
      likes: newIsLiked ? arrayUnion(auth.currentUser.uid) : arrayRemove(auth.currentUser.uid),
      likesCount: increment(newIsLiked ? 1 : -1)
    });

    if (newIsLiked) {
      sendNotification('like');
    }
  };

  return (
    <div className="h-full w-full snap-start relative bg-black overflow-hidden group">
      <video 
        ref={videoRef}
        src={reel.url}
        className="w-full h-full object-cover"
        loop
        playsInline
        muted={isMuted}
        onClick={() => setIsMuted(!isMuted)}
      />

      {/* Overlay Info */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none">
        <div className="absolute bottom-8 left-6 right-16 pointer-events-auto space-y-4">
          <div 
            onClick={() => navigate(`/profile/${reel.authorId}`)}
            className="flex items-center gap-3 cursor-pointer group/author"
          >
            <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-white shadow-lg transition-transform group-hover/author:scale-110">
               {author?.photoURL && <img src={author.photoURL} alt={author.username} referrerPolicy="no-referrer" />}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-white font-bold text-sm tracking-tight">{author?.username || 'user'}</span>
              {author?.isVerified && <CheckCircle2 size={14} className="text-blue-400 fill-blue-400" />}
              <button className="text-[10px] text-white font-black uppercase tracking-widest px-3 py-1 bg-white/20 backdrop-blur-md rounded-lg border border-white/10 hover:bg-white/40 transition-colors">Follow</button>
            </div>
          </div>
          <p className="text-white text-sm line-clamp-2 pr-4">{reel.caption}</p>
          <div className="flex items-center gap-2 text-white/80 font-bold uppercase tracking-tighter text-[10px]">
             <Music size={14} className="animate-spin-slow" />
             <span className="text-xs">{t('original_audio', { defaultValue: 'Original Audio' })} - {author?.username}</span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="absolute right-4 bottom-20 flex flex-col items-center gap-6 pointer-events-auto">
          <button 
             onClick={handleLike}
             className="flex flex-col items-center gap-1 group/btn"
          >
            <div className={cn(
              "p-3 rounded-2xl backdrop-blur-xl transition-all duration-300 drop-shadow-lg",
              isLiked ? "bg-brand text-white scale-110" : "bg-white/10 text-white hover:bg-white/20"
            )}>
              <Heart size={26} fill={isLiked ? "currentColor" : "none"} strokeWidth={2.5} />
            </div>
            <span className="text-white text-[10px] font-bold">{likesCount || 0}</span>
          </button>

          <button className="flex flex-col items-center gap-1 group/btn">
            <div className="p-3 bg-white/10 hover:bg-white/20 backdrop-blur-xl rounded-2xl text-white transition-all drop-shadow-lg">
              <MessageCircle size={26} strokeWidth={2.5} />
            </div>
            <span className="text-white text-[10px] font-bold">{reel.commentsCount || 0}</span>
          </button>

          <button className="flex flex-col items-center gap-1 group/btn">
            <div className="p-3 bg-white/10 hover:bg-white/20 backdrop-blur-xl rounded-2xl text-white transition-all drop-shadow-lg">
              <Share2 size={26} strokeWidth={2.5} />
            </div>
          </button>

          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="p-3 bg-white/10 hover:bg-white/20 backdrop-blur-xl rounded-2xl text-white transition-all drop-shadow-lg"
          >
            {isMuted ? <VolumeX size={26} /> : <Volume2 size={26} />}
          </button>
        </div>
      </div>

      {isMuted && isActive && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 p-10 bg-black/40 backdrop-blur-sm rounded-full pointer-events-none animate-ping-once">
          <VolumeX size={40} className="text-white" />
        </div>
      )}
    </div>
  );
}
