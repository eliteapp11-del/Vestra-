import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { db, auth } from '../lib/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, increment, collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { Heart, MessageCircle, Share2, Download, ChevronLeft, Play, Pause, Volume2, VolumeX, Maximize, RotateCcw, RotateCw, CheckCircle2, MoreVertical, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { cn } from '../lib/utils';

export default function WatchDetail() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [video, setVideo] = useState<any>(null);
  const [author, setAuthor] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSeekFeedback, setShowSeekFeedback] = useState<'forward' | 'backward' | null>(null);

  useEffect(() => {
    if (!videoId) return;

    const fetchVideo = async () => {
      const snap = await getDoc(doc(db, 'posts', videoId));
      if (snap.exists()) {
        const data = snap.data();
        setVideo({ id: snap.id, ...data });
        setIsLiked(data.likes?.includes(auth.currentUser?.uid));
        
        // Increment views
        if (auth.currentUser && !data.views?.includes(auth.currentUser.uid)) {
          await updateDoc(doc(db, 'posts', videoId), {
            views: arrayUnion(auth.currentUser.uid),
            viewsCount: increment(1)
          });
          
          // Update total views and balance for creator
          const authorRef = doc(db, 'users', data.authorId);
          const authorSnap = await getDoc(authorRef);
          const authorData = authorSnap.data();
          
          const updates: any = {
            totalViews: increment(1)
          };
          
          if (authorData?.monetizationStatus === 'approved') {
            updates.balance = increment(0.002);
          }
          
          await updateDoc(authorRef, updates);
        }

        const authorSnap = await getDoc(doc(db, 'users', data.authorId));
        if (authorSnap.exists()) setAuthor(authorSnap.data());
      }
    };

    fetchVideo();
  }, [videoId]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else videoRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100);
    }
  };

  const seek = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime += seconds;
      setShowSeekFeedback(seconds > 0 ? 'forward' : 'backward');
      setTimeout(() => setShowSeekFeedback(null), 500);
    }
  };

  const handleDoubleTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width / 3) seek(-10);
    else if (x > (rect.width / 3) * 2) seek(10);
    else togglePlay();
  };

  const handleLike = async () => {
    if (!auth.currentUser || !video) return;
    const postRef = doc(db, 'posts', video.id);
    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);

    await updateDoc(postRef, {
      likes: newIsLiked ? arrayUnion(auth.currentUser.uid) : arrayRemove(auth.currentUser.uid),
      likesCount: increment(newIsLiked ? 1 : -1)
    });

    if (newIsLiked) {
      await addDoc(collection(db, 'notifications'), {
        recipientId: video.authorId,
        senderId: auth.currentUser.uid,
        senderName: auth.currentUser.displayName,
        senderPhoto: auth.currentUser.photoURL,
        type: 'like',
        postId: video.id,
        postMedia: video.url,
        read: false,
        createdAt: serverTimestamp()
      });
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!video) return null;

  return (
    <div className="min-h-screen bg-black text-white p-0 md:p-6 flex flex-col md:flex-row gap-6">
      <div className="flex-1 flex flex-col gap-4">
        {/* Modern Video Player */}
        <div 
          className="relative aspect-video bg-zinc-900 md:rounded-3xl overflow-hidden shadow-2xl group"
          onMouseMove={() => { setShowControls(true); }}
          onMouseLeave={() => { if (isPlaying) setShowControls(false); }}
        >
          <video
            ref={videoRef}
            src={video.url}
            className="w-full h-full object-contain"
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
            onClick={togglePlay}
          />

          {/* Large Double Tap Zones */}
          <div className="absolute inset-0 z-10 flex pointer-events-auto" onClick={handleDoubleTap} />

          {/* Seek Feedback */}
          <AnimatePresence>
            {showSeekFeedback && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.5 }}
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 z-20 bg-white/20 backdrop-blur-xl p-8 rounded-full",
                  showSeekFeedback === 'forward' ? "right-[15%]" : "left-[15%]"
                )}
              >
                {showSeekFeedback === 'forward' ? <RotateCw size={40} /> : <RotateCcw size={40} />}
                <span className="block text-center font-bold mt-2">10s</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Controls Overlay */}
          <AnimatePresence>
            {showControls && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-30 bg-gradient-to-t from-black/80 via-transparent to-black/40 flex flex-col justify-between p-6 pointer-events-none"
              >
                <div className="flex items-center justify-between pointer-events-auto">
                  <button onClick={() => navigate(-1)} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-colors backdrop-blur-md">
                    <ChevronLeft size={24} />
                  </button>
                  <button className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-colors backdrop-blur-md">
                    <MoreVertical size={24} />
                  </button>
                </div>

                <div className="space-y-4 pointer-events-auto">
                  {/* Progress Bar */}
                  <div className="relative h-1.5 bg-white/20 rounded-full overflow-hidden cursor-pointer">
                    <div 
                      className="absolute left-0 top-0 h-full bg-brand rounded-full transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6">
                      <button onClick={togglePlay} className="text-white hover:text-brand transition-colors">
                        {isPlaying ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" />}
                      </button>
                      <div className="flex items-center gap-3">
                        <button onClick={() => setIsMuted(!isMuted)}>
                          {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
                        </button>
                        <span className="text-xs font-bold tracking-widest bg-zinc-800/80 px-2 py-1 rounded-lg">
                          {formatTime(videoRef.current?.currentTime || 0)} / {formatTime(duration)}
                        </span>
                      </div>
                    </div>
                    <button className="hover:text-brand transition-all">
                      <Maximize size={24} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Video Info */}
        <div className="px-4 md:px-2 space-y-4">
          <h1 className="text-2xl font-bold tracking-tight">{video.caption}</h1>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div 
                onClick={() => navigate(`/profile/${video.authorId}`)}
                className="flex items-center gap-3 cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-zinc-800 group-hover:rotate-6 transition-transform">
                  {author?.photoURL && <img src={author.photoURL} alt={author.username} className="w-full h-full object-cover" />}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-bold tracking-tight">{author?.username}</span>
                    {author?.isVerified && <CheckCircle2 size={14} className="text-blue-500 fill-blue-500" />}
                  </div>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{(author?.followersCount || 0).toLocaleString()} {t('followers')}</p>
                </div>
              </div>
              <button className="px-6 py-2.5 bg-white text-black font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-brand hover:text-white transition-all shadow-lg active:scale-95 ms-4">
                {t('follow')}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <ActionButton 
                icon={Heart} 
                label={video.likesCount || 0} 
                active={isLiked} 
                onClick={handleLike} 
                activeColor="text-brand" 
              />
              <ActionButton icon={Share2} label={t('share')} />
              <ActionButton icon={Download} label={t('download')} />
            </div>
          </div>

          <div className="bg-zinc-900/50 p-6 rounded-3xl border border-zinc-800/50">
             <div className="flex gap-4 text-sm font-bold text-zinc-400 mb-2">
                <span>{video.viewsCount || 0} views</span>
                <span>{video.createdAt?.toDate ? formatDistanceToNow(video.createdAt.toDate()) : ''}</span>
             </div>
             <p className="text-sm leading-relaxed text-zinc-300">
                {video.caption}
                <br/><br/>
                #vestra #cinema #watch #evolved
             </p>
          </div>
        </div>

        {/* Real Comments Section */}
        <div className="px-4 md:px-2 pb-20">
          <CommentsSection postId={video.id} authorId={video.authorId} />
        </div>
      </div>

      {/* Recommended Sidebar */}
      <div className="hidden lg:block w-96 space-y-4">
         <h3 className="font-bold text-zinc-400 uppercase tracking-widest text-xs px-2">Recommended</h3>
         <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-4 group cursor-pointer hover:bg-zinc-900/30 p-2 rounded-2xl transition-all">
                <div className="w-40 aspect-video bg-zinc-800 rounded-xl overflow-hidden flex-shrink-0">
                   <img src={`https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=300&seed=${i}`} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm line-clamp-2 leading-snug group-hover:text-brand">Cinematic Journey into the Void: Volume {i+1}</h4>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">Creator Name</p>
                </div>
              </div>
            ))}
         </div>
      </div>
    </div>
  );
}

function ActionButton({ icon: Icon, label, active, activeColor, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-5 py-3 bg-zinc-900/80 hover:bg-zinc-800 rounded-2xl transition-all font-bold text-[11px] uppercase tracking-widest border border-white/5",
        active && activeColor,
        active && "border-brand/40"
      )}
    >
      <Icon size={18} fill={active ? 'currentColor' : 'none'} strokeWidth={active ? 0 : 2} />
      <span>{label}</span>
    </button>
  );
}

function CommentsSection({ postId, authorId }: { postId: string, authorId: string }) {
  const { t } = useTranslation();
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, `posts/${postId}/comments`), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [postId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !auth.currentUser) return;
    setLoading(true);
    try {
      await addDoc(collection(db, `posts/${postId}/comments`), {
        authorId: auth.currentUser.uid,
        username: auth.currentUser.displayName,
        photoURL: auth.currentUser.photoURL,
        isVerified: true, // For demo, assuming verified if they can post here or we check profile
        text: newComment,
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'posts', postId), { commentsCount: increment(1) });
      setNewComment('');

      // Notify author
      if (auth.currentUser.uid !== authorId) {
        await addDoc(collection(db, 'notifications'), {
          recipientId: authorId,
          senderId: auth.currentUser.uid,
          senderName: auth.currentUser.displayName,
          senderPhoto: auth.currentUser.photoURL,
          type: 'comment',
          postId,
          read: false,
          createdAt: serverTimestamp()
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h3 className="font-bold text-lg flex items-center gap-2">
        <MessageCircle size={20} />
        {comments.length} Comments
      </h3>
      
      <form onSubmit={handleSubmit} className="flex gap-4">
        <div className="w-10 h-10 rounded-xl bg-zinc-800 flex-shrink-0 overflow-hidden shadow-lg shadow-black/50">
          {auth.currentUser?.photoURL && <img src={auth.currentUser.photoURL} alt="Me" className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
        </div>
        <div className="flex-1 space-y-3">
          <textarea 
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a public comment..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl py-3 px-6 outline-none focus:ring-2 ring-brand resize-none font-medium transition-all"
            rows={2}
          />
          <div className="flex justify-end">
            <button 
              disabled={!newComment.trim() || loading}
              className="px-6 py-2.5 bg-brand text-white font-black text-[10px] uppercase tracking-widest rounded-xl hover:opacity-80 transition-all disabled:opacity-50"
            >
              {loading ? 'Posting...' : 'Comment'}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-6 pt-4 border-t border-zinc-800/50">
        {comments.map((comment) => (
          <div key={comment.id} className="flex gap-4 group">
            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex-shrink-0 overflow-hidden">
               {comment.photoURL && <img src={comment.photoURL} alt="User" className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight">{comment.username}</span>
                {comment.isVerified && <CheckCircle2 size={12} className="text-blue-500 fill-blue-500" />}
                <span className="text-[10px] text-zinc-500 font-bold uppercase">
                  {comment.createdAt?.toDate ? formatDistanceToNow(comment.createdAt.toDate()) : ''}
                </span>
              </div>
              <p className="text-zinc-300 text-sm leading-relaxed">{comment.text}</p>
              <div className="flex items-center gap-4 pt-1">
                <button className="text-xs text-zinc-500 font-bold hover:text-white transition-colors">Reply</button>
                <button className="text-zinc-500 hover:text-brand transition-colors"><Heart size={14} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
