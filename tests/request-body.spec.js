'use strict'

/* global describe, it, before, after */
const { expect } = require('chai')
const http = require('http')
const { createHash, randomBytes } = require('crypto')
const { setTimeout: sleep } = require('timers/promises')

const md5 = data => createHash('md5').update(data).digest('hex')

describe('Request body', () => {
  const server = require('../src/server')()
  let received

  server.on('request', async (req, res) => {
    if (req.url === '/late') await sleep(20)
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      received = Buffer.concat(chunks)
      res.end()
    })
  })

  const send = async (method, path, parts = [], headers = {}) => {
    received = null
    const done = new Promise((resolve, reject) => {
      const req = http.request({ host: 'localhost', port: process.env.PORT, method, path, headers, agent: false }, res => {
        res.resume()
        res.on('end', () => resolve(received))
      })
      req.on('error', reject)
      const writeAll = async () => {
        for (const part of parts) {
          req.write(part)
          if (parts.length > 1) await sleep(10)
        }
        req.end()
      }
      writeAll()
    })
    return done
  }

  before(done => { server.listen(parseInt(process.env.PORT), () => done()) })
  after(() => server.close())

  for (const path of ['/', '/late']) {
    for (const size of [20, 200000, 3000000]) {
      it(`should deliver ${size} bytes on POST ${path}`, async () => {
        const body = randomBytes(size)
        expect(md5(await send('POST', path, [body], { 'content-length': size }))).to.equal(md5(body))
      })
    }

    it(`should deliver a slow chunked body on POST ${path}`, async () => {
      const parts = Array.from({ length: 5 }, () => randomBytes(1000))
      expect(md5(await send('POST', path, parts))).to.equal(md5(Buffer.concat(parts)))
    })

    it(`should deliver a body on GET ${path}`, async () => {
      expect((await send('GET', path, ['hello'], { 'content-length': 5 })).toString()).to.equal('hello')
    })

    for (const method of ['GET', 'HEAD', 'POST']) {
      it(`should end the stream without a body on ${method} ${path}`, async () => {
        expect(await send(method, path)).to.have.lengthOf(0)
      })
    }
  }
})
