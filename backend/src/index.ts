const startTime = Date.now()

import { AddressInfo } from 'node:net'

import qrcode from 'qrcode-terminal'
import sourceMapSupport from 'source-map-support'
import { setLogLevel, logger, LogLevel } from '@vlight/utils'

import { initApi } from './services/api'
import { httpServer } from './services/http/express'
import { httpPort, logLevel } from './services/config'
import { initControls } from './controls'
import { initDatabase } from './services/database'
import { initDevices } from './devices'
import { initInputs } from './inputs'
import { isDevelopment } from './services/env'
import { initHttpServer } from './services/http'
import { initMasterData } from './services/masterdata'
import { initPersistedState } from './services/state'
import { initProjectSettings } from './services/project-settings'
import { initUniverse } from './services/universe'
import { getLocalNetworkIp } from './util/network'

sourceMapSupport.install()

// we want to keep the process running under all circumstances

process.on('uncaughtException', err => {
  logger.error('UNCAUGHT EXCEPTION', err)
})

process.on('unhandledRejection', err => {
  logger.error('UNHANDLED REJECTION', err)
})

// ...except for when we actually want to kill it

if (!isDevelopment) {
  process.on('SIGINT', () => {
    logger.warn('SIGINT received, exiting...')
    process.exit()
  })
}

setLogLevel(logLevel as LogLevel)

// actual initialization

async function init() {
  await initDatabase()

  initPersistedState()
  await initProjectSettings()
  await initMasterData()

  await initUniverse()

  await Promise.all([
    initHttpServer(),
    initApi(),
    initControls(),
    initDevices(),
  ])

  // the inputs depend on the controls
  initInputs()

  await new Promise<void>(resolve => httpServer.listen(httpPort, resolve))
  // differs from the configured port if that is 0 (random free port)
  const { port } = httpServer.address() as AddressInfo
  // e.g. for the E2E tests to know where to connect to
  process.send?.({ type: 'listening', port })

  const startDuration = (Date.now() - startTime) / 1000
  logger.info(
    `vLight started on http://127.0.0.1:${port} (took ${startDuration}s)`
  )

  const networkIp = getLocalNetworkIp()
  // the QR code is only useful when someone is watching the console
  if (networkIp && process.stdout.isTTY) {
    const networkAddress = `http://${networkIp}:${port}`
    logger.info(`Network address: ${networkAddress}`)

    qrcode.generate(networkAddress, { small: true }, url => {
      console.log(url)
    })
  }
}

void init()
