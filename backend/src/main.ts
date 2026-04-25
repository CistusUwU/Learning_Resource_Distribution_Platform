import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

function normalizeOrigin(url: string): string | null {
  try {
    return new URL(url.trim()).origin;
  } catch {
    return null;
  }
}

/** Tunnel phổ biến khi dev — trình duyệt origin là https://xxx.ngrok… còn API vẫn gọi localhost:3001. */
function isDevTunnelOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname.endsWith('.ngrok-free.app') ||
      hostname.endsWith('.ngrok-free.dev') ||
      hostname.endsWith('.ngrok.app') ||
      hostname.endsWith('.ngrok.io')
    );
  } catch {
    return false;
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');

  const corsExtra =
    process.env.CORS_ALLOWED_ORIGINS?.split(',')
      .map((s) => normalizeOrigin(s) || s.trim().replace(/\/+$/, ''))
      .filter(Boolean) ?? [];

  const isDevelopment = process.env.NODE_ENV !== 'production';

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        callback(null, true);
        return;
      }
      if (corsExtra.includes(origin)) {
        callback(null, true);
        return;
      }
      const feOrigin = process.env.FRONTEND_URL ? normalizeOrigin(process.env.FRONTEND_URL) : null;
      if (feOrigin && origin === feOrigin) {
        callback(null, true);
        return;
      }
      if (isDevelopment && isDevTunnelOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
  }));

  // Serve static files from uploads directory
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads/',
  });

  const port = process.env.PORT || 3001;
  await app.listen(port);

  // Tăng HTTP server timeout để tránh Node.js reset socket giữa request dài (Studio chờ Gradio queue + SSE).
  // Mặc định 720s: chat GRADIO_CHAT_TOTAL_TIMEOUT_MS mặc định 660s; flashcard GRADIO_CALL_TIMEOUT_MS mặc định 240s.
  const httpServer = app.getHttpServer();
  const HTTP_REQUEST_TIMEOUT_MS = Number(process.env.HTTP_REQUEST_TIMEOUT_MS ?? 720_000);
  httpServer.requestTimeout = HTTP_REQUEST_TIMEOUT_MS;
  httpServer.headersTimeout = Math.max(HTTP_REQUEST_TIMEOUT_MS + 5_000, 65_000);

  console.log(`🚀 Backend server is running on: http://localhost:${port}`);
}
bootstrap();
