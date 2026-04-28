import React, { useState, useEffect } from 'react';
import { Play, MoreVertical, CheckCircle2, ThumbsUp, MessageSquare, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { db, auth } from '../lib/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, increment, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { motion } from 'motion/react';

export default function WatchCard({ video }: { video: any }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [author, setAuthor] = useState<any>(null);
  const [isLiked, setIsLiked] = useState(video.likes?.includes(auth.currentUser?.uid));
  const [likesCount, setLikesCount] = useState(video.likesCount || 0);
  const [viewsCount, setViewsCount] = useState(video.viewsCount || 0);
  const [duration, setDuration] = useState(video.duration || '--:--');

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const onLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    if (!video.duration) {
      setDuration(formatDuration(e.currentTarget.duration));
    }
  };

  useEffect(() => {
    setIsLiked(video.likes?.includes(auth.currentUser?.uid));
    setLikesCount(video.likesCount || 0);
    setViewsCount(video.viewsCount || 0);
  }, [video.likes, video.likesCount, video.viewsCount]);

  useEffect(() => {
    const fetchAuthor = async () => {
      const userSnap = await getDoc(doc(db, 'users', video.authorId));
      if (userSnap.exists()) setAuthor(userSnap.data());
    };
    fetchAuthor();
  }, [video.authorId]);

  const sendNotification = async (type: 'like' | 'comment') => {
    if (!auth.currentUser || video.authorId === auth.currentUser.uid) return;
    
    await addDoc(collection(db, 'notifications'), {
      recipientId: video.authorId,
      senderId: auth.currentUser.uid,
      senderName: auth.currentUser.displayName || 'Vestra User',
      senderPhoto: auth.currentUser.photoURL,
      type,
      postId: video.id,
      postMedia: video.url,
      read: false,
      createdAt: serverTimestamp()
    });
  };

  const handleInteraction = async (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/watch/${video.id}`);
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!auth.currentUser) return;
    const postRef = doc(db, 'posts', video.id);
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

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(video.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vestra_watch_${video.id}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed', err);
    }
  };

  return (
    <div className="group space-y-4 cursor-pointer" onClick={handleInteraction}>
      <div className="relative aspect-video bg-zinc-200 dark:bg-zinc-800 rounded-3xl overflow-hidden neo-shadow transition-all duration-500 hover:scale-[1.02]">
        <video 
          src={video.url} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
          poster={video.thumbnail}
          onLoadedMetadata={onLoadedMetadata}
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
          <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/30 transform scale-90 group-hover:scale-100 transition-transform shadow-2xl">
            <Play size={32} className="text-white fill-white translate-x-1" />
          </div>
        </div>
        <div className="absolute bottom-3 right-3 glass-dark text-white text-[10px] px-2 py-1 rounded-lg font-bold tracking-widest uppercase shadow-lg">
          {duration}
        </div>
        
        {/* Download Button on Hover */}
        <button 
          onClick={handleDownload}
          className="absolute top-3 right-3 p-2.5 glass-dark rounded-xl text-white opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all hover:bg-brand shadow-lg"
        >
          <Download size={18} />
        </button>
      </div>

      <div className="flex gap-4 px-1">
        <div 
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/profile/${video.authorId}`);
          }}
          className="w-11 h-11 rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex-shrink-0 border-2 border-white dark:border-zinc-800 shadow-neo transition-transform hover:rotate-6 hover:scale-110"
        >
          {author?.photoURL && <img src={author.photoURL} alt={author.username} referrerPolicy="no-referrer" />}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-[15px] line-clamp-2 leading-tight mb-2 group-hover:text-brand transition-colors tracking-tight">{video.caption}</h3>
          <div className="flex items-center gap-2 text-[11px] text-zinc-500 font-bold uppercase tracking-wider">
            <span 
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/profile/${video.authorId}`);
              }}
              className="flex items-center gap-1 text-zinc-900 dark:text-zinc-100 hover:text-brand"
            >
              {author?.username}
              {author?.isVerified && <CheckCircle2 size={12} className="text-blue-500 fill-blue-500" />}
            </span>
            <span className="opacity-30">•</span>
            <span>{author?.followersCount || 0} followers</span>
            <span className="opacity-30">•</span>
            <span>{viewsCount || 0} views</span>
            <span className="opacity-30">•</span>
            <span>
              {video.createdAt?.toDate ? formatDistanceToNow(video.createdAt.toDate(), { 
                addSuffix: false, 
                locale: i18n.language === 'ar' ? ar : enUS 
              }) : ''}
            </span>
          </div>
        </div>
        <button className="text-zinc-400 hover:text-brand transition-colors self-start p-1"><MoreVertical size={18} /></button>
      </div>
    </div>
  );
}
