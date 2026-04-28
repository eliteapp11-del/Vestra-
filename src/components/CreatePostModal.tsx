import React, { useState, useRef } from 'react';
import { X, Image, Video, Send, Loader2, Camera, Film, PlayCircle, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db, auth } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

type CreationType = 'post' | 'reel' | 'story' | 'watch';

export default function CreatePostModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { t } = useTranslation();
  const [creationType, setCreationType] = useState<CreationType>('post');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [file, setFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      const isVideo = selected.type.startsWith('video');
      
      // Enforce video for Reels and Watch
      if ((creationType === 'reel' || creationType === 'watch') && !isVideo) {
        setError(t('reels_video_only', { defaultValue: 'Reels and Watch must be videos!' }));
        return;
      }

      if (selected.size > 1024 * 1024) {
        setError(t('file_too_large', { defaultValue: 'File exceeds 1MB limit. Use a URL instead or a shorter clip.' }));
        return;
      }

      setError(null);
      setFile(selected);
      setMediaUrl('');
      setPreview(URL.createObjectURL(selected));
      setMediaType(isVideo ? 'video' : 'image');
    }
  };

  const toBase64 = (file: File) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !mediaUrl) return;
    if (!auth.currentUser) return;

    setLoading(true);
    setError(null);
    try {
      let finalUrl = mediaUrl;
      
      if (file) {
        const base64 = await toBase64(file) as string;
        // Firestore document limit is 1MB. Base64 adds ~33% overhead.
        // A 1MB base64 string is roughly 1MB of storage.
        if (base64.length > 1048487) {
          setError(t('file_too_large_b64', { defaultValue: 'Converted file is too large for Firestore (>1MB after encoding). Try a smaller file or use a URL.' }));
          setLoading(false);
          return;
        }
        finalUrl = base64;
      }

      const collectionName = creationType === 'story' ? 'stories' : 'posts';
      
      const postData: any = {
        authorId: auth.currentUser.uid,
        authorName: auth.currentUser.displayName || 'User',
        authorPhoto: auth.currentUser.photoURL || '',
        type: mediaType,
        url: finalUrl,
        caption,
        isWatch: creationType === 'watch',
        isReel: creationType === 'reel',
        likesCount: 0,
        commentsCount: 0,
        viewsCount: 0,
        createdAt: serverTimestamp()
      };

      if (creationType === 'story') {
        postData.viewers = [];
      }
      
      await addDoc(collection(db, collectionName), postData);
      
      onClose();
      setFile(null);
      setMediaUrl('');
      setPreview(null);
      setCaption('');
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error uploading. Check file size.');
    } finally {
      setLoading(false);
    }
  };

  const categories: { id: CreationType; label: string; icon: any; color: string }[] = [
    { id: 'post', label: t('post', { defaultValue: 'Post' }), icon: Layers, color: 'bg-blue-500' },
    { id: 'reel', label: t('reel', { defaultValue: 'Reel' }), icon: Film, color: 'bg-pink-500' },
    { id: 'story', label: t('story', { defaultValue: 'Story' }), icon: Camera, color: 'bg-orange-500' },
    { id: 'watch', label: t('watch', { defaultValue: 'Watch' }), icon: PlayCircle, color: 'bg-red-500' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
          />
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-xl bg-white dark:bg-zinc-900 rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
          >
            <div className="p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="font-bold text-xl tracking-tight uppercase">{t('create_new', { defaultValue: 'Create New' })}</h2>
              <button onClick={onClose} className="p-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar p-6">
              <form onSubmit={handleSubmit} className="space-y-8">
                {/* Type Selection */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCreationType(cat.id)}
                      className={cn(
                        "flex flex-col items-center gap-2 p-4 rounded-3xl border-2 transition-all",
                        creationType === cat.id 
                          ? "border-brand bg-brand/5 text-brand" 
                          : "border-zinc-100 dark:border-zinc-800 text-zinc-400 opacity-60"
                      )}
                    >
                      <cat.icon size={22} strokeWidth={2.5} />
                      <span className="text-[10px] font-bold uppercase tracking-widest">{cat.label}</span>
                    </button>
                  ))}
                </div>

                {/* Media Preview / Picker */}
                <div className="space-y-4">
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square sm:aspect-video w-full bg-zinc-100 dark:bg-zinc-800/50 rounded-[2rem] border-2 border-dashed border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center cursor-pointer hover:border-brand/50 transition-all group relative overflow-hidden"
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept={creationType === 'reel' || creationType === 'watch' ? "video/*" : "image/*,video/*"}
                    />
                    
                    {preview ? (
                      mediaType === 'video' ? (
                        <video src={preview} className="w-full h-full object-cover" controls />
                      ) : (
                        <img src={preview} className="w-full h-full object-cover" alt="Preview" />
                      )
                    ) : (
                      <div className="flex flex-col items-center gap-4 text-zinc-400 group-hover:text-brand transition-colors">
                        <div className="p-5 bg-white dark:bg-zinc-800 rounded-3xl shadow-xl">
                          {creationType === 'reel' || creationType === 'watch' ? <Video size={32} /> : <Image size={32} />}
                        </div>
                        <div className="text-center">
                          <p className="font-bold text-sm text-zinc-900 dark:text-white uppercase tracking-widest">{t('pick_gallery', { defaultValue: 'Pick File' })}</p>
                          <p className="text-[10px] uppercase font-bold text-zinc-500 mt-1">{t('max_size', { defaultValue: 'Max 1MB for Firestore' })}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
                      <span className="bg-white dark:bg-zinc-900 px-4 text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none">OR USE URL</span>
                    </div>
                    <div className="h-px bg-zinc-100 dark:bg-zinc-800" />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-2">{t('media_url', { defaultValue: 'Paste Content URL (Bypasses size limit)' })}</label>
                    <input 
                      type="text"
                      value={mediaUrl}
                      onChange={(e) => {
                        setMediaUrl(e.target.value);
                        setFile(null);
                        setPreview(e.target.value);
                        setMediaType(e.target.value.match(/\.(mp4|webm|mov)(\?|$)/i) ? 'video' : 'image');
                        setError(null);
                      }}
                      placeholder="https://example.com/video.mp4"
                      className="w-full bg-zinc-100 dark:bg-zinc-800/50 rounded-2xl py-3 px-6 outline-none focus:ring-2 ring-brand transition-all font-medium text-xs"
                    />
                  </div>
                  
                  {error && (
                    <p className="text-red-500 text-[10px] font-black uppercase tracking-widest bg-red-50 dark:bg-red-900/10 p-3 rounded-xl border border-red-100 dark:border-red-900/20">{error}</p>
                  )}
                </div>

                {/* Caption / Details */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-2">{t('caption')}</label>
                    <textarea 
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Share what's on your mind..."
                      rows={3}
                      className="w-full bg-zinc-100 dark:bg-zinc-800/50 rounded-3xl py-4 px-6 outline-none focus:ring-2 ring-brand transition-all resize-none font-medium"
                    />
                  </div>
                </div>

                <button 
                  disabled={loading || (!file && !mediaUrl) || !!error}
                  className="w-full bg-brand text-white font-bold py-5 rounded-3xl flex items-center justify-center gap-3 hover:bg-brand-hover transition-all disabled:opacity-50 shadow-2xl shadow-brand/30 active:scale-95"
                >
                  {loading ? <Loader2 className="animate-spin" /> : <Send size={20} />}
                  <span className="uppercase tracking-widest">{t('post_now', { defaultValue: 'Post Now' })}</span>
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
