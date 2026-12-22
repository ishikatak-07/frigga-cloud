const dotenv = require('dotenv');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Room = require('../src/models/Room');
const Booking = require('../src/models/Booking');

dotenv.config();

function hasUserEmailUniqueIndex(indexes) {
  return indexes.some(
    (idx) => idx.unique === true && idx.key && idx.key.email === 1
  );
}

function hasRoomNameCaseInsensitiveUniqueIndex(indexes) {
  return indexes.some(
    (idx) =>
      idx.unique === true &&
      idx.key &&
      idx.key.name === 1 &&
      idx.collation &&
      idx.collation.locale === 'en' &&
      idx.collation.strength === 2
  );
}

function hasBookingSlotPartialUniqueIndex(indexes) {
  return indexes.some(
    (idx) =>
      idx.unique === true &&
      idx.key &&
      idx.key.room === 1 &&
      idx.key.slots === 1 &&
      idx.partialFilterExpression &&
      idx.partialFilterExpression.status === 'confirmed'
  );
}

async function checkIndexes() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/room_booking';
  await connectDB(uri);

  await Promise.all([
    User.syncIndexes(),
    Room.syncIndexes(),
    Booking.syncIndexes(),
  ]);

  const userIndexes = await User.collection.indexes();
  const roomIndexes = await Room.collection.indexes();
  const bookingIndexes = await Booking.collection.indexes();

  console.log('User indexes:', JSON.stringify(userIndexes, null, 2));
  console.log('Room indexes:', JSON.stringify(roomIndexes, null, 2));
  console.log('Booking indexes:', JSON.stringify(bookingIndexes, null, 2));

  const missing = [];
  if (!hasUserEmailUniqueIndex(userIndexes)) {
    missing.push('User unique index on { email: 1 }');
  }
  if (!hasRoomNameCaseInsensitiveUniqueIndex(roomIndexes)) {
    missing.push('Room unique case-insensitive index on { name: 1 } (en, strength 2)');
  }
  if (!hasBookingSlotPartialUniqueIndex(bookingIndexes)) {
    missing.push('Booking partial unique index on { room: 1, slots: 1 } where status = confirmed');
  }

  await disconnectDB();

  if (missing.length > 0) {
    console.error('Missing required indexes:');
    for (const item of missing) {
      console.error(`- ${item}`);
    }
    process.exit(1);
  }

  console.log('All required unique indexes are present.');
}

checkIndexes().catch(async (err) => {
  console.error('Index check failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
