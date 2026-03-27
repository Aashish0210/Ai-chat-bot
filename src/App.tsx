import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2, Phone, PhoneOff } from 'lucide-react';
import { LiveAgent } from './lib/gemini';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [agentState, setAgentState] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const agentRef = useRef<LiveAgent | null>(null);

  useEffect(() => {
    agentRef.current = new LiveAgent();
    agentRef.current.onStateChange = (state) => {
      setAgentState(state);
    };
    return () => {
      if (agentRef.current) {
        agentRef.current.disconnect();
      }
    };
  }, []);

  const handleToggleConnect = () => {
    if (agentState === 'idle' || agentState === 'error') {
      agentRef.current?.connect();
    } else {
      agentRef.current?.disconnect();
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-amber-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="z-10 flex flex-col items-center w-full max-w-md px-6">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h1 className="text-sm font-semibold tracking-[0.2em] text-amber-500/80 uppercase mb-2">
            Tech Design Nepal
          </h1>
          <h2 className="text-3xl font-light tracking-tight text-zinc-100">
            AI Voice Assistant
          </h2>
        </motion.div>

        <div className="relative w-64 h-64 flex items-center justify-center mb-16">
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
                  animate={{ 
                    scale: [1, 1.2, 1],
                    opacity: [0.3, 0.6, 0.3]
                  }}
                  transition={{ 
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="absolute w-48 h-48 bg-amber-500/20 rounded-full blur-xl"
                />
                <motion.div
                  animate={{ 
                    scale: [1, 1.1, 1],
                  }}
                  transition={{ 
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="w-32 h-32 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full shadow-[0_0_40px_rgba(245,158,11,0.3)] flex items-center justify-center"
                >
                  <Mic className="w-10 h-10 text-zinc-950" />
                </motion.div>
              </motion.div>
            ) : agentState === 'connecting' ? (
              <motion.div
                key="connecting"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-32 h-32 rounded-full border border-zinc-800 flex items-center justify-center"
              >
                <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
              </motion.div>
            ) : (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-32 h-32 rounded-full border border-zinc-800 bg-zinc-900/50 flex items-center justify-center"
              >
                <MicOff className="w-8 h-8 text-zinc-600" />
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
            flex items-center gap-3 px-8 py-4 rounded-full font-medium text-sm tracking-wide transition-all
            ${agentState === 'connected' 
              ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' 
              : 'bg-zinc-100 text-zinc-950 hover:bg-white shadow-[0_0_20px_rgba(255,255,255,0.1)]'
            }
            ${agentState === 'connecting' ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          {agentState === 'connected' ? (
            <>
              <PhoneOff className="w-4 h-4" />
              End Conversation
            </>
          ) : agentState === 'connecting' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <Phone className="w-4 h-4" />
              Start Conversation
            </>
          )}
        </motion.button>

        {agentState === 'error' && (
          <p className="mt-6 text-sm text-red-400 text-center">
            Connection failed. Please check your microphone permissions and try again.
          </p>
        )}
      </div>
    </div>
  );
}
