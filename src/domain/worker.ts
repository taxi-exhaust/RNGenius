import { run, type Job } from './engine'
let timer: ReturnType<typeof setTimeout>
// While a large floor finishes, coalesce queued edits into a single calculation.
self.onmessage = (message: MessageEvent<Job & { id: number }>) => {
  clearTimeout(timer)
  timer = setTimeout(() => self.postMessage({ id: message.data.id, data: run(message.data) }), 0)
}
