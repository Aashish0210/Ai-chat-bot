import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { PCMPlayer, AudioRecorder } from "./audio";
import { SYSTEM_PROMPT } from "./prompt";

export class LiveAgent {
  private ai: GoogleGenAI;
  private session: any = null;
  private player: PCMPlayer | null = null;
  private recorder: AudioRecorder | null = null;
  private isDisconnected: boolean = false;
  
  public onMessage: (msg: { role: 'user' | 'agent', text: string }) => void = () => {};
  public onStateChange: (state: 'idle' | 'connecting' | 'connected' | 'error') => void = () => {};

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not set. Please set it in your environment.");
      // Initialize with a dummy key to prevent immediate crash, but it will fail on connect
      this.ai = new GoogleGenAI({ apiKey: "missing-api-key" });
    } else {
      this.ai = new GoogleGenAI({ apiKey });
    }
  }

  async connect() {
    this.isDisconnected = false;
    this.onStateChange('connecting');
    try {
      let activeSession: any = null;
      
      this.player = new PCMPlayer(24000);
      
      // Start connecting to the API immediately
      const sessionPromise = this.ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-12-2025",
        callbacks: {
          onopen: () => {
            if (this.isDisconnected) return;
            this.onStateChange('connected');
            
            // Send an initial message to trigger the greeting immediately
            sessionPromise.then((session) => {
              if (this.isDisconnected) {
                try {
                  if (typeof session.close === 'function') session.close();
                } catch (e) {}
                return;
              }
              activeSession = session;
              this.session = session;
              session.sendClientContent({
                turns: [{
                  role: "user",
                  parts: [{ text: "Hello" }]
                }],
                turnComplete: true
              });
            });
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle audio output
            if (message.serverContent?.modelTurn?.parts) {
              for (const part of message.serverContent.modelTurn.parts) {
                if (part.inlineData && part.inlineData.data) {
                  if (this.player) {
                    this.player.play(part.inlineData.data);
                  }
                }
              }
            }
            
            // Handle interruption
            if (message.serverContent?.interrupted && this.player) {
              this.player.stop();
            }

            // Handle transcription
            if (message.serverContent?.modelTurn?.parts) {
              const textParts = message.serverContent.modelTurn.parts.filter(p => p.text);
              if (textParts.length > 0) {
                this.onMessage({ role: 'agent', text: textParts.map(p => p.text).join('') });
              }
            }
          },
          onerror: (error) => {
            console.error("Live API Error:", error);
            this.onStateChange('error');
            this.disconnect();
          },
          onclose: () => {
            this.onStateChange('idle');
            this.disconnect();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: SYSTEM_PROMPT,
        },
      });

      // Request microphone permission and initialize recorder in parallel
      this.recorder = new AudioRecorder((base64Data) => {
        if (activeSession) {
          activeSession.sendRealtimeInput({
            audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
          });
        }
      });
      
      await Promise.all([
        this.recorder.start(),
        sessionPromise
      ]);

      this.session = await sessionPromise;
    } catch (error) {
      console.error("Failed to connect:", error);
      this.onStateChange('error');
      this.disconnect();
    }
  }

  disconnect() {
    this.isDisconnected = true;
    if (this.recorder) {
      this.recorder.stop();
      this.recorder = null;
    }
    if (this.player) {
      this.player.close();
      this.player = null;
    }
    if (this.session) {
      try {
        // session.close() might not exist depending on SDK version, but usually it does
        if (typeof this.session.close === 'function') {
          this.session.close();
        }
      } catch (e) {}
      this.session = null;
    }
    this.onStateChange('idle');
  }
}
