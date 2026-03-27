import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2, Phone, PhoneOff, MessageSquare, X } from 'lucide-react';
import { LiveAgent } from './lib/gemini';
import { motion, AnimatePresence } from 'motion/react';

export default function Widget() {
  const [isOpen, setIsOpen] = useState(false);
  const [agentState, setAgentState] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const agentRef = useRef<LiveAgent | null>(null);

  // Expose controls to global window for external access
  useEffect(() => {
    (window as any).tdniWidget = {
      open: () => setIsOpen(true),
      close: () => {
        setIsOpen(false);
        agentRef.current?.disconnect();
      },
      toggle: () => setIsOpen(prev => !prev),
      start: () => {
        setIsOpen(true);
        if (agentRef.current) agentRef.current.connect();
      }
    };
  }, [agentRef]);

  useEffect(() => {
    agentRef.current = new LiveAgent();
    agentRef.current.onStateChange = (state) => {
      setAgentState(state);
    };

    const handleOpen = () => setIsOpen(true);
    const handleClose = () => {
      setIsOpen(false);
      if (agentState === 'connected') agentRef.current?.disconnect();
    };
    const handleToggle = () => setIsOpen(prev => !prev);

    window.addEventListener('tdni-widget-open', handleOpen);
    window.addEventListener('tdni-widget-close', handleClose);
    window.addEventListener('tdni-widget-toggle', handleToggle);

    return () => {
      if (agentRef.current) {
        agentRef.current.disconnect();
      }
      window.removeEventListener('tdni-widget-open', handleOpen);
      window.removeEventListener('tdni-widget-close', handleClose);
      window.removeEventListener('tdni-widget-toggle', handleToggle);
    };
  }, [agentState]);

  const handleToggleConnect = () => {
    if (agentState === 'idle' || agentState === 'error') {
      agentRef.current?.connect();
    } else {
      agentRef.current?.disconnect();
    }
  };

  const toggleWidget = () => {
    setIsOpen(!isOpen);
    if (isOpen && agentState === 'connected') {
      agentRef.current?.disconnect();
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999] font-sans">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="mb-4 w-[320px] bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-4 border-b border-zinc-900 bg-zinc-900/50 flex items-center justify-between">
              <div>
                <h3 className="text-zinc-100 font-medium text-sm">Tech Design Nepal</h3>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold mt-0.5">AI Voice Assistant</p>
              </div>
              <button 
                onClick={toggleWidget}
                className="p-1 hover:bg-zinc-800 rounded-lg text-zinc-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-8 flex flex-col items-center justify-center min-h-[200px]">
              <div className="relative w-32 h-32 flex items-center justify-center mb-6">
                <AnimatePresence mode="wait">
                  {agentState === 'connected' ? (
                    <motion.div
                      key="active"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="relative flex items-center justify-center"
                    >
                      <motion.div
                        animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.4, 0.2] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute w-24 h-24 bg-amber-500/20 rounded-full blur-xl"
                      />
                      <motion.div
                        animate={{ scale: [1, 1.1, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                        className="w-20 h-20 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full shadow-[0_0_20px_rgba(245,158,11,0.3)] flex items-center justify-center"
                      >
                        <Mic className="w-8 h-8 text-zinc-950" />
                      </motion.div>
                    </motion.div>
                  ) : agentState === 'connecting' ? (
                    <motion.div
                      key="connecting"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="w-20 h-20 rounded-full border border-zinc-800 flex items-center justify-center"
                    >
                      <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="w-20 h-20 rounded-full border border-zinc-800 bg-zinc-900/50 flex items-center justify-center"
                    >
                      <MicOff className="w-6 h-6 text-zinc-600" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleToggleConnect}
                disabled={agentState === 'connecting'}
                className={`
                  flex items-center gap-2 px-6 py-3 rounded-full font-medium text-xs tracking-wide transition-all
                  ${agentState === 'connected' 
                    ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' 
                    : 'bg-zinc-100 text-zinc-950 hover:bg-white shadow-lg'
                  }
                  ${agentState === 'connecting' ? 'opacity-50 cursor-not-allowed' : ''}
                `}
              >
                {agentState === 'connected' ? (
                  <>
                    <PhoneOff className="w-3 h-3" />
                    End Conversation
                  </>
                ) : agentState === 'connecting' ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <Phone className="w-3 h-3" />
                    Start Conversation
                  </>
                )}
              </motion.button>

              {agentState === 'error' && (
                <p className="mt-4 text-[10px] text-red-400 text-center px-4">
                  Connection failed. Please check mic permissions.
                </p>
              )}
            </div>
            
            <div className="p-3 text-center bg-zinc-950 border-t border-zinc-900">
               <span className="text-[10px] text-zinc-600 font-light">Powered by Tech Design Nepal</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={toggleWidget}
        className={`w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 relative group ${
          isOpen ? 'bg-white/10 text-white' : 'bg-[#FBBF24] text-[#0A1128] shadow-[0_0_20px_rgba(251,191,36,0.2)]'
        }`}
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
            >
              <X className="w-7 h-7" />
            </motion.div>
          ) : (
            <motion.div
              key="open"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              className="relative"
            >
              <MessageSquare className="w-7 h-7" />
              {agentState === 'connected' && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-amber-500 rounded-full animate-pulse" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
