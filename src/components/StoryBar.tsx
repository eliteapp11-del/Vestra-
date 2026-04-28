import { useState, useEffect } from 'react';
import { Plus, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { collection, query, orderBy, onSnapshot, limit, where, getDoc, doc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import StoryOverlay from './StoryOverlay';

export default function StoryBar() {
  const { t } = useTranslation();
  const [groupedStories, setGroupedStories] = useState<any[]>([]);
  const [selectedGroupIndex, setSelectedGroupIndex] = useState<number | null>(null);

  useEffect(() => {
    // Only stories from last 24h
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(db, 'stories'), 
      where('createdAt', '>=', yesterday),
      orderBy('createdAt', 'asc') // Oldest first as requested
    );
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const allStories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      
      // Group by authorId
      const groups: Record<string, any[]> = {};
      allStories.forEach((story: any) => {
        if (!groups[story.authorId]) groups[story.authorId] = [];
        groups[story.authorId].push(story);
      });

      // Fetch authors for each group
      const groupsWithProfiles = await Promise.all(
        Object.entries(groups).map(async ([authorId, stories]) => {
          const userSnap = await getDoc(doc(db, 'users', authorId));
          return {
            authorId,
            author: userSnap.exists() ? userSnap.data() : { username: 'User', photoURL: '' },
            stories,
            hasUnseen: stories.some(s => !s.viewers?.includes(auth.currentUser?.uid))
          };
        })
      );

      setGroupedStories(groupsWithProfiles);
    });
    return () => unsubscribe();
  }, []);

  return (
    <>
      <div className="flex items-center gap-6 overflow-x-auto pb-6 px-4 md:px-0 no-scrollbar relative">
        {/* Add Story */}
        <motion.div 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex flex-col items-center gap-2 flex-shrink-0 cursor-pointer group"
        >
          <div className="relative w-16 h-16 rounded-2xl p-0.5 border-2 border-zinc-200 dark:border-zinc-800 flex items-center justify-center bg-white dark:bg-zinc-900 shadow-sm transition-all group-hover:border-brand/50 group-hover:rotate-3">
            <div className="w-full h-full rounded-xl bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              {auth.currentUser?.photoURL ? (
                <img src={auth.currentUser.photoURL} alt="Me" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-zinc-200 dark:bg-zinc-700">
                   <Plus size={16} className="text-zinc-400" />
                </div>
              )}
            </div>
            <div className="absolute -bottom-1 -right-1 p-1.5 bg-brand text-white rounded-xl border-2 border-white dark:border-zinc-950 shadow-lg group-hover:scale-110 transition-transform">
              <Plus size={10} strokeWidth={4} />
            </div>
          </div>
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{t('your_story', { defaultValue: 'My Story' })}</span>
        </motion.div>

        {groupedStories.map((group, index) => (
          <motion.div 
            key={group.authorId} 
            onClick={() => setSelectedGroupIndex(index)}
            whileHover={{ scale: 1.05 }}
            className="flex flex-col items-center gap-2 flex-shrink-0 cursor-pointer group"
          >
            <div className={cn(
              "relative w-16 h-16 rounded-2xl p-0.5 transition-transform group-hover:rotate-3 flex items-center justify-center",
              group.hasUnseen 
                ? "bg-gradient-to-tr from-brand via-orange-500 to-yellow-400 p-[2px]"
                : "bg-zinc-200 dark:bg-zinc-800"
            )}>
              <div className="w-full h-full rounded-2xl bg-white dark:bg-zinc-950 p-[2px]">
                <div className="w-full h-full rounded-[14px] bg-zinc-100 dark:bg-zinc-800 overflow-hidden border border-zinc-100 dark:border-zinc-900/50">
                  <img src={group.author.photoURL} alt={group.author.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
              </div>
              {group.author.isVerified && (
                <div className="absolute -top-1 -right-1 p-0.5 bg-white dark:bg-zinc-900 rounded-full shadow-md z-10">
                   <CheckCircle2 size={12} className="text-blue-500 fill-blue-500" />
                </div>
              )}
            </div>
            <span className="text-[10px] font-bold text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors uppercase tracking-widest truncate w-14 text-center">
              {group.author.username}
            </span>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {selectedGroupIndex !== null && (
          <StoryOverlay 
            stories={groupedStories[selectedGroupIndex].stories} 
            initialIndex={0} 
            onClose={() => setSelectedGroupIndex(null)} 
          />
        )}
      </AnimatePresence>
    </>
  );
}
