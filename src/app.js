import 'dotenv/config';
import express from 'express';
import { requestLogger, errorLogger, logger } from './middleware/logger.js';
import urlRoutes from './route/urlRoutes.js';
import prisma from './config/database.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(requestLogger);

app.use('/', urlRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found'
  });
});

app.use(errorLogger);

app.use((err, req, res, next) => {
  res.status(500).json({
    error: 'Internal server error'
  });
});

async function testDatabaseConnection() {
  try {
    await prisma.$connect();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

async function startServer() {
  try {
    await testDatabaseConnection();
    
    app.listen(PORT, () => {
      console.log(`URL Shortener Microservice running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();

export default app;
