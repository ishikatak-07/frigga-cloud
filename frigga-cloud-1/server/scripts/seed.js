const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Room = require('../src/models/Room');

dotenv.config();

const MAX_ROOMS_PER_FLOOR = 10;
const MAX_FLOORS = 10;

function getRoomTypeConfig(roomNum) {
  if (roomNum <= 3) {
    return {
      type: 'meeting_room',
      capacity: 8,
      amenities: ['tv-screen', 'whiteboard', 'video-conferencing'],
    };
  }
  if (roomNum <= 5) {
    return {
      type: 'boardroom',
      capacity: 12,
      amenities: ['projector', 'whiteboard', 'video-conferencing', 'conference-phone'],
    };
  }
  if (roomNum <= 7) {
    return {
      type: 'focus_pod',
      capacity: 1,
      amenities: ['power-outlet', 'acoustic-panel'],
    };
  }
  if (roomNum <= 9) {
    return {
      type: 'individual_room',
      capacity: 1,
      amenities: ['desk', 'monitor', 'power-outlet'],
    };
  }
  return {
    type: 'call_room',
    capacity: 2,
    amenities: ['conference-phone', 'acoustic-panel', 'power-outlet'],
  };
}

function buildRooms() {
  const rooms = [];
  for (let floor = 1; floor <= MAX_FLOORS; floor += 1) {
    for (let roomNum = 1; roomNum <= MAX_ROOMS_PER_FLOOR; roomNum += 1) {
      const { type, capacity, amenities } = getRoomTypeConfig(roomNum);
      rooms.push({
        name: `ROOM-${roomNum}-FLOOR-${floor}`,
        type,
        floor,
        capacity,
        location: `Floor ${floor}`,
        amenities,
        isActive: true,
      });
    }
  }
  return rooms;
}

async function seed() {
  await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/room_booking');

  const adminEmail = 'admin@example.com';
  const userEmail = 'user@example.com';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin User',
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`Created admin user: ${adminEmail}`);
  }

  const existingUser = await User.findOne({ email: userEmail });
  if (!existingUser) {
    const passwordHash = await bcrypt.hash('UserPass123!', 10);
    await User.create({
      name: 'Regular User',
      email: userEmail,
      passwordHash,
      role: 'user',
    });
    console.log(`Created regular user: ${userEmail}`);
  }

  const rooms = buildRooms();
  const operations = rooms.map((roomData) => ({
    updateOne: {
      filter: { name: roomData.name },
      update: {
        $set: {
          type: roomData.type,
          floor: roomData.floor,
          location: roomData.location,
          capacity: roomData.capacity,
          amenities: roomData.amenities,
          isActive: roomData.isActive,
        },
        $setOnInsert: {
          name: roomData.name,
        },
      },
      upsert: true,
    },
  }));

  await Room.bulkWrite(operations);

  const expectedNames = rooms.map((r) => r.name);
  const existingCount = await Room.countDocuments({ name: { $in: expectedNames } });

  if (existingCount !== expectedNames.length) {
    throw new Error(
      `Room seed verification failed: expected ${expectedNames.length} rooms, found ${existingCount}`
    );
  }

  const countsByType = await Room.aggregate([
    { $match: { name: { $in: expectedNames } } },
    { $group: { _id: '$type', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  console.log(
    `Verified ${existingCount}/${expectedNames.length} rooms (ROOM-1-FLOOR-1 to ROOM-10-FLOOR-10).`
  );
  console.log('Rooms by type:', countsByType.map((item) => `${item._id}: ${item.count}`).join(', '));

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
