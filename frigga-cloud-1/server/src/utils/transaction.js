const mongoose = require('mongoose');
const AppError = require('./AppError');

function isReplicaSetError(err) {
  if (!err || !err.message) {
    return false;
  }
  return (
    err.code === 20 ||
    err.message.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    err.message.includes('replica set')
  );
}

async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await work(session);
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      }
    );
    return result;
  } catch (err) {
    if (isReplicaSetError(err)) {
      throw new AppError(
        'MongoDB transactions require a replica set or mongos deployment',
        500
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
