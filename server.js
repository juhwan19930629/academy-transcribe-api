import express from 'express';
import multer from 'multer';
import cors from 'cors';
import { randomBytes } from 'crypto';

const app = express();

app.use(cors({
  origin: [
    'https://academy-score-manager.vercel.app',
    'http://localhost:3000',
  ],
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/transcribe', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: '파일이 없습니다.' });
    }

    console.log('[transcribe] name:', file.originalname, '| size:', file.size, '| mime:', file.mimetype);
    console.log('[transcribe] magic bytes:', file.buffer.slice(0, 16).toString('hex'));

    const boundary = randomBytes(16).toString('hex');
    const filename = file.originalname || 'audio.m4a';
    const mimeType = 'audio/mp4';

    const header = Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
    );
    const footer = Buffer.from(
      `\r\n--${boundary}\r\n` +
      `Content-Disposition: form-data; name="model"\r\n\r\nwhisper-1` +
      `\r\n--${boundary}\r\n` +
      `Content-Disposition: form-data; name="language"\r\n\r\nko` +
      `\r\n--${boundary}--\r\n`
    );
    const body = Buffer.concat([header, file.buffer, footer]);

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body,
    });

    const result = await response.json();
    console.log('[transcribe] whisper response:', JSON.stringify(result));
    res.json(result);
  } catch (err) {
    console.error('[transcribe] error:', err);
    res.status(500).json({ error: String(err) });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`transcribe server listening on port ${PORT}`));
