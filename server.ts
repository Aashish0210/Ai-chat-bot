import fs from 'fs';
import express from 'express';
import { createServer as createHttpServer } from 'http';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import wavefilePkg from 'wavefile';
const { WaveFile } = wavefilePkg;
import { createServer as createViteServer } from 'vite';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const SYSTEM_PROMPT = "You are a helpful phone assistant for Tech Design Nepal International. Keep your responses brief, conversational, and suitable for a phone call. Do not use markdown or formatting.";

async function startServer() {
  const app = express();
  fs.writeFileSync('/tmp/server_is_running', 'yes');
  const server = createHttpServer(app);
  const wss = new WebSocketServer({ server, path: '/media' });

  wss.on('error', (err) => {
    console.error('WebSocket server error:', err);
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Twilio Webhook to start the stream
  app.post('/api/twiml', (req, res) => {
    const host = req.headers.host;
    const wssUrl = `wss://${host}/media`;
    const twiml = `
      <Response>
        <Connect>
          <Stream url="${wssUrl}" />
        </Connect>
      </Response>
    `;
    res.type('text/xml');
    res.send(twiml);
  });

  // WebSocket connection for Twilio Media Streams
  wss.on('connection', (ws) => {
    console.log('Twilio connected to media stream');
    let streamSid: string | null = null;
    let aiSession: any = null;
    let isDisconnected = false;

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not set.");
      ws.close();
      return;
    }
    const ai = new GoogleGenAI({ apiKey });

    const sessionPromise = ai.live.connect({
      model: "gemini-2.5-flash-native-audio-preview-12-2025",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } }
        },
        systemInstruction: SYSTEM_PROMPT
      },
      callbacks: {
        onopen: () => {
          if (isDisconnected) return;
          console.log('Connected to Gemini Live API');
          sessionPromise.then(session => {
            if (isDisconnected) {
              try { if (typeof session.close === 'function') session.close(); } catch (e) {}
              return;
            }
            aiSession = session;
            session.sendClientContent({ 
              turns: [{
                role: "user",
                parts: [{ text: "Hello" }]
              }], 
              turnComplete: true 
            });
          });
        },
        onmessage: (message: LiveServerMessage) => {
          if (isDisconnected) return;

          // Handle audio output from Gemini
          if (message.serverContent?.modelTurn?.parts) {
            for (const part of message.serverContent.modelTurn.parts) {
              if (part.inlineData && part.inlineData.data) {
                try {
                  const pcmBuffer = Buffer.from(part.inlineData.data, 'base64');
                  
                  // Convert 24kHz 16-bit PCM to 8kHz 8-bit mu-law
                  const wav = new WaveFile();
                  wav.fromScratch(1, 24000, '16', pcmBuffer);
                  wav.toSampleRate(8000);
                  wav.toMuLaw();
                  
                  const muLawBuffer = Buffer.from((wav as any).data.samples as Uint8Array);
                  const payload = muLawBuffer.toString('base64');
                  
                  if (streamSid && ws.readyState === ws.OPEN) {
                    ws.send(JSON.stringify({
                      event: 'media',
                      streamSid: streamSid,
                      media: { payload }
                    }));
                  }
                } catch (e) {
                  console.error("Error processing audio output:", e);
                }
              }
            }
          }

          // Handle interruption (stop Twilio playback)
          if (message.serverContent?.interrupted) {
            if (streamSid && ws.readyState === ws.OPEN) {
              ws.send(JSON.stringify({
                event: 'clear',
                streamSid: streamSid
              }));
            }
          }
        },
        onclose: () => {
          console.log('Gemini connection closed');
          if (ws.readyState === ws.OPEN) ws.close();
        },
        onerror: (err) => {
          console.error('Gemini error:', err);
        }
      }
    });

    ws.on('message', (message) => {
      try {
        const msg = JSON.parse(message.toString());
        if (msg.event === 'start') {
          streamSid = msg.start.streamSid;
          console.log(`Stream started: ${streamSid}`);
        } else if (msg.event === 'media') {
          if (aiSession) {
            try {
              const muLawBuffer = Buffer.from(msg.media.payload, 'base64');
              
              // Convert 8kHz 8-bit mu-law to 16kHz 16-bit PCM
              const wav = new WaveFile();
              wav.fromScratch(1, 8000, '8m', muLawBuffer);
              wav.fromMuLaw();
              wav.toSampleRate(16000);
              
              const samples = (wav as any).data.samples as Int16Array;
              const pcm16Buffer = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
              
              aiSession.sendRealtimeInput({
                audio: {
                  data: pcm16Buffer.toString('base64'),
                  mimeType: 'audio/pcm;rate=16000'
                }
              });
            } catch (e) {
              console.error("Error processing audio input:", e);
            }
          }
        } else if (msg.event === 'stop') {
          console.log('Stream stopped');
          isDisconnected = true;
          if (aiSession) {
            try { aiSession.close(); } catch(e) {}
          }
        }
      } catch (e) {
        console.error("Error parsing Twilio message:", e);
      }
    });

    ws.on('close', () => {
      console.log('Twilio disconnected');
      isDisconnected = true;
      if (aiSession) {
        try { aiSession.close(); } catch(e) {}
      }
    });
  });

  // Serve the widget bundle for integration
  app.use('/widget', express.static(path.join(process.cwd(), 'dist/widget')));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Exiting...`);
      process.exit(1);
    } else {
      console.error('HTTP server error:', err);
    }
  });

  const httpServer = server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: exiting immediately');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received: exiting immediately');
    process.exit(0);
  });
}

startServer();
