'use strict'

/* global describe, it, before, after */
const { expect } = require('chai')
const http = require('http')
const https = require('https')
const { Readable } = require('stream')

const dateHeaders = (client, path) => new Promise((resolve, reject) => {
  client.get({ host: 'localhost', port: process.env.PORT, path, rejectUnauthorized: false, agent: false }, res => {
    res.resume()
    res.on('end', () => resolve(res.rawHeaders.filter((value, i) => i % 2 === 0 && value.toLowerCase() === 'date')))
  }).on('error', reject)
})

const suite = (name, client, config) => describe(`Date header - ${name}`, () => {
  const server = require('../src/server')(config)
  server.on('request', (req, res) => {
    if (req.url === '/stream') return Readable.from([Buffer.from('Hello '), Buffer.from('World!')]).pipe(res)
    if (req.url === '/error') res.statusCode = 500
    res.end('Hello World!')
  })

  before(done => { server.listen(parseInt(process.env.PORT), () => done()) })
  after(() => server.close())

  for (const path of ['/', '/error', '/stream']) {
    it(`should be sent exactly once on ${path}`, async () => {
      expect(await dateHeaders(client, path)).to.have.lengthOf(1)
    })
  }
})

suite('HTTP', http)
suite('HTTPS', https, {
  cert_file_name: './demos/test.crt',
  key_file_name: './demos/test.key',
  passphrase: 'test'
})
