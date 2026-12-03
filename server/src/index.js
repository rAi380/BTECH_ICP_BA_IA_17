import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { MODULES } from './catalogue/modules.js';
import { validateCatalogue } from './generator/resolve.js';
import { notFound, errorHandler } from './middlewares/error.js';
import authRoutes from './routes/auth.routes.js';
import moduleRoutes from './routes/module.routes.js';
import buildRoutes from './routes/build.routes.js';
import generateRoutes from './routes/generate.routes.js';

// Fail fast on startup if the module catalogue contains cycles or missing dependencies.
validateCatalogue(MODULES);

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL === '*' ? true : env.CLIENT_URL.split(',').map((s) => s.trim()),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/api/v1/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', service: 'ecom-builder' } });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1', moduleRoutes);
app.use('/api/v1/builds', buildRoutes);
app.use('/api/v1', generateRoutes);

app.use(notFound);
app.use(errorHandler);

connectDB().then(() => {
  app.listen(env.PORT, () => {
    console.log(`Builder server running on http://localhost:${env.PORT}`);
  });
});
