import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import apiRouter from './routes/api.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for client
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Fine Print API',
    thesis: 'The document assistant that never says anything it cannot prove.'
  });
});

// Mount TRD API contract
app.use('/api', apiRouter);

// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'DOC_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.url} does not exist.`,
      hint: 'Refer to Part 2.7 API contract for valid endpoints.'
    }
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Server Error]:', err);
  res.status(err.status || 500).json({
    error: {
      code: err.code || 'SERVER_ERROR',
      message: err.message || 'An unexpected internal error occurred.',
      hint: 'Please try again or check server logs.'
    }
  });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`  Fine Print Backend Server running on port ${PORT}`);
  console.log(`  Thesis: "Never says anything it cannot prove."`);
  console.log(`  API Base: http://localhost:${PORT}/api`);
  console.log(`=======================================================`);
});

export default app;
