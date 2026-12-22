const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const app = require('./app');

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;

async function startServer() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is required');
  }
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  await connectDB(MONGODB_URI);
  console.log('Connected to MongoDB');

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
