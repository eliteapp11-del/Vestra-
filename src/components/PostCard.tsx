import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, Send, Bookmark, Download, MoreHorizontal, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { db, auth } from '../lib/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, increment, addDoc, collection, serverTimestamp, query, orderBy, onSnapshot } from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export default function PostCard({ post }: { post: any }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [author, setAuthor] = useState<any>(null);
  const [isLiked, setIsLiked] = useState(post.likes?.includes(auth.currentUser?.uid));
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [isHovered, setIsHovered] = useState(false);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    setIsLiked(post.likes?.includes(auth.currentUser?.uid));
    setLikesCount(post.likesCount || 0);
  }, [post.likes, post.likesCount]);

  useEffect(() => {
    const fetchAuthor = async () => {
      const userSnap = await getDoc(doc(db, 'users', post.authorId));
      if (userSnap.exists()) setAuthor(userSnap.data());
    };
    fetchAuthor();

    // View tracking for monetization
    const incrementView = async () => {
      if (!auth.currentUser || !post.authorId) return;
      
      const viewedKey = `viewed_${post.id}`;
      if (sessionStorage.getItem(viewedKey)) return;

      try {
        const postRef = doc(db, 'posts', post.id);
        const userRef = doc(db, 'users', post.authorId);
        
        await updateDoc(postRef, {
          viewsCount: increment(1)
        });

        // Check if author is eligible for revenue
        const userSnap = await getDoc(userRef);
        const userData = userSnap.data();
        
        const updates: any = {
          totalViews: increment(1)
        };
        
        if (userData?.monetizationStatus === 'approved') {
          updates.balance = increment(0.002);
        }

        await updateDoc(userRef, updates);
        sessionStorage.setItem(viewedKey, 'true');
      } catch (err) {
        console.log('View not counted');
      }
    };
    incrementView();
  }, [post.id, post.authorId]);

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(post.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vestra_${post.id}.${post.type === 'video' ? 'mp4' : 'jpg'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed', err);
    }
  };

  const sendNotification = async (type: 'like' | 'comment' | 'save') => {
    if (!auth.currentUser || post.authorId === auth.currentUser.uid) return;
    
    await addDoc(collection(db, 'notifications'), {
      recipientId: post.authorId,
      senderId: auth.currentUser.uid,
      senderName: auth.currentUser.displayName || 'Vestra User',
      senderPhoto: auth.currentUser.photoURL,
      type,
      postId: post.id,
      postMedia: post.url,
      read: false,
      createdAt: serverTimestamp()
    });
  };

  const handleLike = async () => {
    if (!auth.currentUser) return;
    const postRef = doc(db, 'posts', post.id);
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
    <div className="bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-3xl overflow-hidden neo-shadow transition-all hover:scale-[1.01]">
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-zinc-50 dark:border-zinc-800/50">
        <div 
          onClick={() => navigate(`/profile/${post.authorId}`)}
          className="flex items-center gap-3 cursor-pointer group/author"
        >
          <div className="w-10 h-10 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 border-2 border-zinc-50 dark:border-zinc-800 group-hover/author:rotate-6 transition-transform">
            {author?.photoURL && <img src={author.photoURL} alt={author.username} referrerPolicy="no-referrer" />}
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="font-bold text-[13px] tracking-tight group-hover/author:text-brand transition-colors">{author?.username || 'user'}</span>
              {author?.isVerified && <CheckCircle2 className="text-blue-500 fill-blue-500" size={14} />}
            </div>
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
              {post.createdAt?.toDate ? formatDistanceToNow(post.createdAt.toDate(), { 
                addSuffix: false, 
                locale: i18n.language === 'ar' ? ar : enUS 
              }) : ''}
            </span>
          </div>
        </div>
        <button className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"><MoreHorizontal size={20} /></button>
      </div>

      {/* Media Content */}
      <div 
        className="relative aspect-square bg-zinc-100 dark:bg-zinc-800"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {post.type === 'video' ? (
          <video src={post.url} className="w-full h-full object-cover" controls={isHovered} />
        ) : (
          <img src={post.url} className="w-full h-full object-cover" alt="Post" referrerPolicy="no-referrer" />
        )}

        <AnimatePresence>
          {isHovered && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              onClick={handleDownload}
              className="absolute top-4 right-4 p-3 glass-dark rounded-2xl text-white shadow-xl"
              title={t('download')}
            >
              <Download size={20} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Actions */}
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button onClick={handleLike} className={cn("transition-all active:scale-150 hover:scale-110", isLiked ? "text-brand" : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200")}>
              <Heart size={24} fill={isLiked ? "currentColor" : "none"} strokeWidth={isLiked ? 0 : 2} />
            </button>
            <button className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-all hover:scale-110"><MessageCircle size={24} /></button>
            <button className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-all hover:scale-110"><Send size={24} /></button>
          </div>
          <button className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-all hover:scale-110"><Bookmark size={24} /></button>
        </div>

        <div className="space-y-1">
          <span className="font-bold text-sm block tracking-tight">{likesCount || 0} {t('like')}</span>
          <p className="text-[13px] leading-relaxed">
            <span className="font-bold me-2 hover:text-brand cursor-pointer">{author?.username}</span>
            <span className="text-zinc-600 dark:text-zinc-400">{post.caption}</span>
          </p>
        </div>

        <button 
          onClick={() => setShowComments(!showComments)}
          className="text-brand text-xs font-bold uppercase tracking-widest pt-2 hover:opacity-80 transition-opacity"
        >
          {showComments ? t('hide_comments', { defaultValue: 'Hide comments' }) : t('view_comments', { defaultValue: 'View all comments' })}
        </button>

        <AnimatePresence>
          {showComments && (
            <CommentsSection postId={post.id} authorId={post.authorId} sendNotification={sendNotification} />
          )}
        </AnimatePresence>
      </div>
    </div>

  );
}

function CommentsSection({ postId, authorId, sendNotification }: { postId: string, authorId: string, sendNotification: (type: 'comment') => void }) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    getDoc(doc(db, 'users', auth.currentUser.uid)).then(snap => setProfile(snap.data()));
  }, []);

  useEffect(() => {
    const q = query(
      collection(db, `posts/${postId}/comments`),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !auth.currentUser) return;

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, `posts/${postId}/comments`), {
        authorId: auth.currentUser.uid,
        username: auth.currentUser.displayName || 'user',
        photoURL: auth.currentUser.photoURL,
        isVerified: profile?.isVerified || false,
        text: newComment,
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'posts', postId), {
        commentsCount: increment(1)
      });
      setNewComment('');
      sendNotification('comment');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="pt-4 border-t border-zinc-50 dark:border-zinc-800/50 space-y-4"
    >
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input 
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder={t('add_comment', { defaultValue: 'Add a comment...' })}
          className="flex-1 bg-zinc-50 dark:bg-zinc-800 rounded-xl px-4 py-2 text-xs outline-none focus:ring-1 ring-brand"
        />
        <button 
          disabled={!newComment.trim() || isSubmitting}
          className="text-brand font-bold text-xs px-2 disabled:opacity-50"
        >
          {t('post_comment', { defaultValue: 'Post' })}
        </button>
      </form>

      <div className="space-y-3 max-h-60 overflow-y-auto no-scrollbar">
        {comments.map((comment) => (
          <div key={comment.id} className="flex gap-2">
            <div className="w-6 h-6 rounded-lg bg-zinc-100 overflow-hidden flex-shrink-0">
               {comment.photoURL && <img src={comment.photoURL} alt={comment.username} className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] leading-tight flex items-center gap-1.5 flex-wrap">
                <span className="font-bold">{comment.username}</span>
                {comment.isVerified && <CheckCircle2 size={10} className="text-blue-500 fill-blue-500 flex-shrink-0" />}
                <span className="text-zinc-600 dark:text-zinc-400">{comment.text}</span>
              </p>
              {comment.createdAt?.toDate && (
                <span className="text-[9px] text-zinc-400">
                   {formatDistanceToNow(comment.createdAt.toDate(), { addSuffix: true })}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
