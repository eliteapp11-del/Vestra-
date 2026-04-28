import { useState, useEffect } from 'react';
import { collection, query, orderBy, limit, onSnapshot, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import WatchCard from '../components/WatchCard';
import { Sparkles, Play } from 'lucide-react';

export default function Watch() {
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    // Show "YouTube style" videos (isWatch: true)
    const q = query(
      collection(db, 'posts'), 
      where('isWatch', '==', true),
      orderBy('createdAt', 'desc'), 
      limit(20)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const videoData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setVideos(videoData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="py-6 space-y-10">
      <div className="px-6 flex items-end justify-between">
        <div className="space-y-1">
          <h1 className="text-4xl font-display font-bold tracking-tighter text-glow">{t('watch')}</h1>
          <p className="text-zinc-500 font-medium text-sm tracking-tight">The cinematic experience of VESTRA</p>
        </div>
        <button className="text-xs font-bold uppercase tracking-widest text-brand hover:opacity-80 transition-opacity">
          {t('view_all')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 px-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-6">
              <div className="bg-zinc-200 dark:bg-zinc-900 aspect-video rounded-3xl animate-pulse" />
              <div className="space-y-3">
                <div className="h-5 w-3/4 bg-zinc-200 dark:bg-zinc-900 rounded-full animate-pulse" />
                <div className="h-4 w-1/2 bg-zinc-200 dark:bg-zinc-900 rounded-full animate-pulse" />
              </div>
            </div>
          ))
        ) : videos.length > 0 ? (
          videos.map((video, index) => (
            <motion.div
              key={video.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ 
                delay: index * 0.05,
                type: "spring",
                stiffness: 100,
                damping: 20
              }}
            >
              <WatchCard video={video} />
            </motion.div>
          ))
        ) : (
          <div className="col-span-full text-center py-40 space-y-6">
            <div className="w-24 h-24 bg-zinc-100 dark:bg-zinc-900 rounded-full flex items-center justify-center mx-auto shadow-2xl">
              <Play size={40} className="text-zinc-300 dark:text-zinc-700 fill-zinc-300 dark:fill-zinc-700 translate-x-1" />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-bold tracking-tight">{t('no_videos')}</h3>
              <p className="text-zinc-500 max-w-sm mx-auto text-sm leading-relaxed">
                {t('no_videos_desc')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
