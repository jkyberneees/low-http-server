/* global Bun */

// run with: bun demos/basic-bun.js
Bun.serve({
  port: 3000,
  fetch () {
    return new Response('Hello World!')
  }
})

console.log('Server listening on http://0.0.0.0:3000')
