import { ChildProcess, spawn } from 'node:child_process'
import { join } from 'node:path'

const rootDirectory = join(__dirname, '../..')
const backendEntry = join(rootDirectory, 'backend/dist/index.js')
const configDirectory = join(__dirname, '../config')

const startupTimeout = 10_000

export interface VLightServer {
  baseURL: string
  /** Everything the server wrote to stdout/stderr. */
  output: () => string
  stop: () => Promise<void>
}

/**
 * Waits for the server to report the port it listens on.
 */
function waitForPort(serverProcess: ChildProcess): Promise<number> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () =>
        reject(new Error(`Server did not start within ${startupTimeout}ms`)),
      startupTimeout
    )
    serverProcess.on('message', (message: { type?: string; port?: number }) => {
      if (message.type === 'listening' && message.port) {
        clearTimeout(timeout)
        resolve(message.port)
      }
    })
    serverProcess.once('exit', code => {
      clearTimeout(timeout)
      reject(new Error(`Server exited with code ${code}`))
    })
  })
}

/**
 * Starts a read-only vLight server with the E2E config.
 *
 * The server listens on a random free port, so that multiple test runs
 * (e.g. from different worktrees) do not interfere with each other.
 */
export async function startServer(): Promise<VLightServer> {
  let output = ''
  const serverProcess = spawn(process.execPath, [backendEntry], {
    cwd: rootDirectory,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      VLIGHT_CONFIG_DIR: configDirectory,
      VLIGHT_HTTP_PORT: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  serverProcess.stdout?.on('data', data => (output += data))
  serverProcess.stderr?.on('data', data => (output += data))

  const exited = new Promise<void>(resolve =>
    serverProcess.once('exit', () => resolve())
  )

  const stop = async () => {
    if (serverProcess.exitCode === null) serverProcess.kill('SIGKILL')
    await exited
  }

  try {
    const port = await waitForPort(serverProcess)
    return { baseURL: `http://127.0.0.1:${port}`, output: () => output, stop }
  } catch (error) {
    await stop()
    throw new Error(`${(error as Error).message}\n\n${output}`)
  }
}
