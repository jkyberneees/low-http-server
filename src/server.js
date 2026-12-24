const uWS = require('uWebSockets.js')
const EventEmitter = require('events')
require('./utils/os-compat-check')
const REQUEST_EVENT = 'request'

const HttpRequest = require('./request')
const HttpResponse = require('./response')

module.exports = (config = {}) => {
  let appType = 'App'

  if (config.cert_file_name && config.key_file_name) {
    appType = 'SSLApp'
  }

  let handler = (req, res) => {
    res.statusCode = 404
    res.statusMessage = 'Not Found'

    res.end()
  }

  const uServer = uWS[appType](config).any('/*', (res, req) => {
    res.finished = false

    const reqWrapper = new HttpRequest(req)
    const resWrapper = new HttpResponse(res, uServer, config)

    reqWrapper.res = resWrapper
    resWrapper.req = reqWrapper

    reqWrapper.socket = resWrapper.socket

    const { method, headers } = reqWrapper
    // GET requests may carry a body too, so rely on the headers that announce one
    const hasBody = headers['content-length'] !== undefined || headers['transfer-encoding'] !== undefined
    if (hasBody && method !== 'HEAD') {
      res.onData((bytes, isLast) => {
        // uWebSockets.js detaches `bytes` when this callback returns, so it has to be copied
        if (bytes.byteLength) reqWrapper._chunks.push(Buffer.from(new Uint8Array(bytes)))
        if (isLast && !res.finished) handler(reqWrapper, resWrapper)
      })
    } else if (!res.finished) {
      handler(reqWrapper, resWrapper)
    }
  })

  class Facade extends EventEmitter {
    constructor () {
      super()

      const oldThisOn = this.on.bind(this)
      const oldThisOnce = this.once.bind(this)

      this.once = function (eventName, listener) {
        return oldThisOnce(eventName, listener)
      }

      this.on = function (eventName, listener) {
        if (eventName === REQUEST_EVENT) {
          handler = listener
          return
        }
        return oldThisOn(eventName, listener)
      }
    }

    close (cb) {
      uWS.us_listen_socket_close(uServer._socket)
      if (!cb) return
      return cb()
    }

    start (host, port, cb) {
      let args
      const callbackFunction = function (socket) {
        uServer._socket = socket

        if (cb) cb(socket)
      }
      if (host && port && cb) {
        args = [host, port, callbackFunction]
      }
      if (!cb && (!port || typeof port === 'function')) {
        cb = port
        port = host
        args = [port, callbackFunction]
      }
      return uServer.listen(...args)
    }

    listen (host, port, cb) {
      if (typeof host === 'object') {
        const listenOptions = host
        port = listenOptions.port
        cb = listenOptions.cb
        host = listenOptions.host
        return this.start(host, port, socket => {
          uServer._socket = socket

          if (cb) cb(socket)
        })
      }
      if ((!port || typeof port === 'function') && !cb) {
        cb = port
        port = host
        return this.start(port, cb)
      } else {
        return this.start(host, port, cb)
      }
    }

    get uwsApp () {
      return uServer
    }
  }

  const facade = new Facade()

  facade[Symbol('IncomingMessage')] = HttpRequest
  facade[Symbol('ServerResponse')] = HttpResponse

  return facade
}
