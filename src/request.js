const { Readable } = require('stream')
const { forEach } = require('./utils/object')

class HttpRequest extends Readable {
  constructor (uRequest) {
    super()

    const q = uRequest.getQuery()
    this.req = uRequest
    this._chunks = []
    this.url = uRequest.getUrl() + (q ? '?' + q : '')
    this.method = uRequest.getMethod().toUpperCase()
    this.statusCode = null
    this.statusMessage = null
    this.body = {}
    this.headers = {}
    this.socket = {}

    uRequest.forEach((header, value) => {
      this.headers[header] = value
    })
  }

  getRawHeaders () {
    const raw = []
    forEach(this.headers, (header, value) => {
      raw.push(header, value)
    })
    return raw
  }

  getRaw () {
    return this.req
  }

  // the handler only runs once the whole body was received, so it can be pushed on demand
  _read () {
    for (const chunk of this._chunks) this.push(chunk)
    this._chunks = []
    this.push(null)
  }
}

module.exports = HttpRequest
