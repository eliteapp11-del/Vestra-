import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { db, auth } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, getDoc } from 'firebase/firestore';
import { Send, Image, Mic, MoreVertical, Search, Check, CheckCheck, MessageCircle, ChevronLeft, Phone, Video, Info, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function Messages() {
  const { t } = useTranslation();
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [chats, setChats] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentChat, setCurrentChat] = useState<any>(null);
  const [partner, setPartner] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch all chats for the user
  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', auth.currentUser.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChats(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsubscribe();
  }, []);

  // Fetch messages and partner profile for the active chat
  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      setCurrentChat(null);
      setPartner(null);
      return;
    }

    const fetchChatAndPartner = async () => {
      const snap = await getDoc(doc(db, 'chats', chatId));
      if (snap.exists()) {
        const chatData = snap.data();
        setCurrentChat(chatData);
        
        const partnerId = chatData.participants.find((id: string) => id !== auth.currentUser?.uid);
        if (partnerId) {
          const uSnap = await getDoc(doc(db, 'users', partnerId));
          if (uSnap.exists()) setPartner(uSnap.data());
        }
      }
    };
    fetchChatAndPartner();

    const q = query(
      collection(db, `chats/${chatId}/messages`),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [chatId]);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !chatId || !auth.currentUser) return;

    const text = inputText;
    setInputText('');

    await addDoc(collection(db, `chats/${chatId}/messages`), {
      senderId: auth.currentUser.uid,
      text,
      type: 'text',
      status: 'sent',
      createdAt: serverTimestamp()
    });

    await updateDoc(doc(db, 'chats', chatId), {
      lastMessage: { text, senderId: auth.currentUser.uid },
      updatedAt: serverTimestamp()
    });
  };

  return (
    <div className="h-full flex bg-black overflow-hidden md:rounded-3xl border border-zinc-800">
      {/* Chat List */}
      <div className={cn(
        "w-full md:w-96 border-e border-zinc-800 flex flex-col bg-black",
        chatId ? "hidden md:flex" : "flex"
      )}>
        <div className="p-6 border-b border-zinc-800">
          <h1 className="text-xl font-black mb-4 tracking-tight">{auth.currentUser?.displayName}</h1>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
            <input 
              type="text" 
              placeholder={t('search')} 
              className="w-full bg-zinc-900 rounded-xl py-2 ps-10 pe-4 focus:ring-1 ring-zinc-700 outline-none text-sm text-white"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          {chats.map((chat) => (
            <ChatListItem key={chat.id} chat={chat} isActive={chatId === chat.id} />
          ))}
        </div>
      </div>

      {/* Chat View */}
      <div className={cn(
        "flex-1 flex flex-col relative bg-black",
        !chatId ? "hidden md:flex items-center justify-center" : "flex"
      )}>
        {!chatId ? (
          <div className="text-center space-y-6">
            <div className="w-24 h-24 rounded-full border border-zinc-800 flex items-center justify-center mx-auto text-white">
              <MessageCircle size={48} strokeWidth={1.5} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold">Your Messages</h2>
              <p className="text-zinc-500 text-sm max-w-xs mx-auto">Send private photos and messages to a friend or group.</p>
            </div>
            <button className="bg-brand text-white px-6 py-2 rounded-xl font-bold text-sm">Send message</button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="h-16 border-b border-zinc-800 flex items-center justify-between px-4">
              <div className="flex items-center gap-3">
                <button onClick={() => navigate('/messages')} className="md:hidden text-white"><ChevronLeft size={24} /></button>
                <div className="relative">
                  <div className="w-9 h-9 rounded-full bg-zinc-800 overflow-hidden">
                    {partner?.photoURL && <img src={partner.photoURL} alt={partner.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-sm">{partner?.displayName || partner?.username || 'User'}</span>
                    {partner?.isVerified && <CheckCircle2 className="text-blue-500 fill-blue-500" size={12} />}
                  </div>
                  <span className="text-[10px] text-zinc-500 font-medium">{partner?.username}</span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-white">
                <button className="hover:text-zinc-400"><Phone size={20} /></button>
                <button className="hover:text-zinc-400"><Video size={20} /></button>
                <button className="hover:text-zinc-400"><Info size={20} /></button>
              </div>
            </div>

            {/* Messages Area */}
            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-2 no-scrollbar"
            >
              {messages.map((msg, index) => {
                const isMine = msg.senderId === auth.currentUser?.uid;
                const prevMsg = messages[index - 1];
                const isFirstInGroup = !prevMsg || prevMsg.senderId !== msg.senderId;
                
                return (
                  <div 
                    key={msg.id}
                    className={cn(
                      "flex flex-col group",
                      isMine ? "items-end" : "items-start",
                      isFirstInGroup ? "mt-4" : "mt-0.5"
                    )}
                  >
                    <div className={cn(
                      "max-w-[70%] px-4 py-2.5 text-sm transition-all",
                      isMine 
                        ? "bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] text-white rounded-[20px] rounded-br-none shadow-sm" 
                        : "bg-zinc-800 text-white rounded-[20px] rounded-bl-none"
                    )}>
                      {msg.type === 'story_reply' && (
                        <div className="bg-white/10 rounded-xl p-2 mb-2 flex gap-3 items-center border-l-2 border-brand">
                          {msg.storyUrl && (
                            <img 
                              src={msg.storyUrl} 
                              alt="Story" 
                              className="w-10 h-14 object-cover rounded-lg flex-shrink-0" 
                            />
                          )}
                          <div className="min-w-0">
                             <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest">{t('replied_to_story', { defaultValue: 'Replied to story' })}</p>
                             <p className="text-[10px] text-white/40 truncate">{msg.storyAuthorName}'s story</p>
                          </div>
                        </div>
                      )}
                      {msg.text}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Input Area */}
            <form onSubmit={sendMessage} className="p-4 bg-black">
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-4 py-2 flex items-center gap-3">
                  <input 
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    type="text" 
                    placeholder="Message..." 
                    className="flex-1 bg-transparent py-1 text-sm outline-none text-white placeholder:text-zinc-500"
                  />
                  <button type="button" className="text-white hover:text-zinc-400"><Image size={20} /></button>
                </div>
                {inputText.trim() && (
                  <button 
                    type="submit" 
                    className="text-blue-500 font-bold text-sm px-2 animate-in fade-in slide-in-from-right-2 duration-300"
                  >
                    Send
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function ChatListItem({ chat, isActive }: { chat: any, isActive: boolean, key?: string }) {
  const [partner, setPartner] = useState<any>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPartner = async () => {
      const partnerId = chat.participants.find((id: string) => id !== auth.currentUser?.uid);
      if (partnerId) {
        const snap = await getDoc(doc(db, 'users', partnerId));
        if (snap.exists()) setPartner(snap.data());
      }
    };
    fetchPartner();
  }, [chat]);

  return (
    <div 
      onClick={() => navigate(`/messages/${chat.id}`)}
      className={cn(
        "p-4 px-6 flex gap-3 cursor-pointer hover:bg-zinc-900 transition-colors",
        isActive && "bg-zinc-900"
      )}
    >
      <div className="w-14 h-14 rounded-full bg-zinc-800 overflow-hidden flex-shrink-0">
        {partner?.photoURL && <img src={partner.photoURL} alt={partner.username} className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <div className="flex items-center gap-1">
          <span className="font-bold text-sm text-white truncate">{partner?.displayName || partner?.username || 'User'}</span>
          {partner?.isVerified && <CheckCircle2 className="text-blue-500 fill-blue-500" size={12} />}
        </div>
        <div className="flex justify-between items-center">
          <p className={cn(
            "text-xs truncate",
            chat.lastMessage?.status === 'sent' && chat.lastMessage?.senderId !== auth.currentUser?.uid 
              ? "text-white font-bold" 
              : "text-zinc-500 font-medium"
          )}>
            {chat.lastMessage?.text || 'Sent a photo'}
          </p>
          <span className="text-[10px] text-zinc-500 ml-2">
            {chat.updatedAt?.toDate ? format(chat.updatedAt.toDate(), 'h:mm a') : ''}
          </span>
        </div>
      </div>
    </div>
  );
}

