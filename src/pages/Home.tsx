import { useState, useEffect } from 'react';
import { collection, query, orderBy, limit, onSnapshot, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles } from 'lucide-react';
import PostCard from '../components/PostCard';
import StoryBar from '../components/StoryBar';

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  useEffect(() => {
    // Only show "Instagram style" feed (isWatch: false or not present)
    const q = query(
      collection(db, 'posts'), 
      where('isWatch', '==', false),
      orderBy('createdAt', 'desc'), 
      limit(20)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(postData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="max-w-2xl mx-auto py-6 space-y-6">
      <StoryBar />
      
      <div className="space-y-6 px-4 md:px-0">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white dark:bg-zinc-900 h-[500px] rounded-2xl animate-pulse" />
          ))
        ) : posts.length > 0 ? (
          posts.map((post, index) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ 
                delay: index * 0.05,
                type: "spring",
                stiffness: 100,
                damping: 20
              }}
            >
              <PostCard post={post} />
            </motion.div>
          ))
        ) : (
          <div className="text-center py-32 space-y-4">
            <div className="w-24 h-24 bg-zinc-100 dark:bg-zinc-900 rounded-[2.5rem] flex items-center justify-center mx-auto rotate-12 border-2 border-dashed border-zinc-200 dark:border-zinc-800">
               <Sparkles size={40} className="text-zinc-300 dark:text-zinc-700" />
            </div>
            <div>
              <h3 className="text-xl font-bold tracking-tight">{t('no_posts_yet', { defaultValue: 'Your feed is empty' })}</h3>
              <p className="text-zinc-500 text-sm max-w-xs mx-auto mt-2">Follow your favorite creators to see their latest masterpieces here.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
