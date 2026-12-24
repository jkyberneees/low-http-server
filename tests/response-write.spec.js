'use strict'

/* global describe, it, before, after */
const { expect } = require('chai')
const http = require('http')
const { Readable } = require('stream')

describe('Response write', () => {
  const server = require('../src/server')()
  const routes = {
    '/write': res => {
      res.write('Hello ')
      res.write('World!')
      res.end()
    },
    '/write-end': res => {
      res.write('Hello ')
      res.end('World!')
    },
    '/content-length': res => {
      res.setHeader('content-length', 12)
      res.write('Hello World!')
      res.end()
    },
    '/partial-content-length': res => {
      res.setHeader('content-length', 12)
      res.write('Hello ')
      res.end('World!')
    },
    '/pipe': res => Readable.from([Buffer.from('Hello '), Buffer.from('World!')]).pipe(res)
  }

  server.on('request', (req, res) => {
    res.statusCode = 404
    res.statusMessage = 'Not Found'
    res.setHeader('x-foo', 'bar')
    routes[req.url](res)
  })

  const get = path => new Promise((resolve, reject) => {
    http.get({ host: 'localhost', port: process.env.PORT, path, agent: false }, res => {
      let body = ''
      res.on('data', chunk => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
    }).on('error', reject)
  })

  before(done => { server.listen(parseInt(process.env.PORT), () => done()) })
  after(() => server.close())

  for (const path of Object.keys(routes)) {
    it(`should keep status, headers and body on ${path}`, async () => {
      const { status, headers, body } = await get(path)
      expect(status).to.equal(404)
      expect(headers['x-foo']).to.equal('bar')
      expect(body).to.equal('Hello World!')
    })
  }

  it('should send Content-Length if the first write is the whole body', async () => {
    expect((await get('/content-length')).headers['content-length']).to.equal('12')
  })
})
