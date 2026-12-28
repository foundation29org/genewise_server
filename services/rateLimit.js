'use strict'

// Limite de peticiones por IP en memoria (una instancia). Una sola instancia: cada replica cuenta por separado.
function clientIp (req) {
  return String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim()
}

function limitByIp (max, windowMs) {
  const hits = new Map()
  return function (req, res, next) {
    const ip = clientIp(req)
    const now = Date.now()
    const recent = (hits.get(ip) || []).filter(t => now - t < windowMs)
    if (recent.length >= max) {
      hits.set(ip, recent)
      return res.status(429).send({ message: 'Too many requests' })
    }
    recent.push(now)
    hits.set(ip, recent)
    if (hits.size > 5000) {
      for (const [k, v] of hits) { if (!v.some(t => now - t < windowMs)) hits.delete(k) }
    }
    next()
  }
}

// Tope conjunto para todos los clientes. La IP llega en cabeceras que se pueden falsear, asi que
// el limite por IP no basta para acotar el gasto en IA.
function limitTotal (max, windowMs) {
  let count = 0
  let reset = 0
  return function (req, res, next) {
    const now = Date.now()
    if (now >= reset) {
      count = 0
      reset = now + windowMs
    }
    if (++count > max) return res.status(429).send({ message: 'Too many requests' })
    next()
  }
}

module.exports = { limitByIp, limitTotal }
