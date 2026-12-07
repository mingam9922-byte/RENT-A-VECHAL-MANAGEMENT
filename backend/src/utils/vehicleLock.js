const activeVehicleQueues = new Map();

/**
 * Serializes asynchronous operations targeting the same physical vehicle ID
 * within this Node.js process, while allowing different vehicles to run concurrently.
 *
 * @template T
 * @param {number} vehicleId
 * @param {() => Promise<T>} taskFn
 * @returns {Promise<T>}
 */
async function acquireVehicleLock(vehicleId, taskFn) {
  const previous = activeVehicleQueues.get(vehicleId) || Promise.resolve();

  let releaseCurrent;
  const current = new Promise((resolve) => {
    releaseCurrent = resolve;
  });

  const chained = previous.then(() => current);
  activeVehicleQueues.set(vehicleId, chained);

  await previous;
  try {
    return await taskFn();
  } finally {
    releaseCurrent();
    if (activeVehicleQueues.get(vehicleId) === chained) {
      activeVehicleQueues.delete(vehicleId);
    }
  }
}

module.exports = {
  acquireVehicleLock,
};
