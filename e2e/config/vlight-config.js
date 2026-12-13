// Configuration for the E2E tests.
// Each test server listens on a random free port (see src/server.ts).

// @ts-check
/** @type {Partial<import('../../backend/src/services/config').VLightConfiguration>} */
const userConfig = {
  project: 'e2e',
  logLevel: 'warn',
  readOnly: true,
  enableUsbDmxDevices: false,
  enableVLightDevices: false,
  enableArtNetDevices: false,
  enableInputDevices: false,
}

module.exports = userConfig
