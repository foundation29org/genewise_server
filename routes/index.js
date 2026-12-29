// backend/index.js
'use strict'

const express = require('express')
const cors = require('cors');
const config= require('../config') // Ensure config is correctly imported

// --- Controller/Service Imports ---
const langCtrl = require('../controllers/all/lang')
const docsCtrl = require('../controllers/user/patient/documents') // Assuming this handles upload logic now separate from summary
const summaryServiceCtrl = require('../services/summary')        // Import the summary service
const translationCtrl = require('../services/translation')
const serviceEmail = require('../services/email')
const { limitByIp, limitTotal } = require('../services/rateLimit')

// --- Express App Setup ---
const api = express.Router()
const myApiKey = config.Server_Key;
const whitelist = config.allowedOrigins;

// --- Middleware Definitions ---

// Custom CORS middleware
function corsWithOptions(req, res, next) {
  const corsOptions = {
    origin: function (origin, callback) {
      // console.log('Request Origin:', origin); // Debugging log
      // Allow requests with no origin (like server-to-server, Postman, curl) OR if origin is in whitelist
      if (!origin || whitelist.includes(origin)) {
        callback(null, true);
      } else {
        // Log blocked request details
        const clientIp = req.headers['x-forwarded-for'] || req.connection?.remoteAddress; // Use optional chaining for remoteAddress
        const requestInfo = {
            method: req.method,
            url: req.url,
            headers: req.headers,
            origin: origin || 'N/A',
            body: req.body, // Be cautious logging full bodies in production
            ip: clientIp || 'N/A',
            params: req.params,
            query: req.query,
          };
        console.warn(`CORS rejection for origin: ${origin}. Request details logged.`); // Log warning
        console.warn(`CORS rejected: origin=${requestInfo.origin} ${requestInfo.method} ${requestInfo.url} ip=${requestInfo.ip}`)
        callback(new Error(`Origin ${origin} not allowed by CORS`)); // Provide origin in error
      }
    },
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS", // Explicitly allow methods
    allowedHeaders: "Content-Type, Authorization, X-Requested-With, Accept, x-api-key", // Include x-api-key
    credentials: true, // If you use cookies or authorization headers
    optionsSuccessStatus: 204 // For preflight requests
  };

  cors(corsOptions)(req, res, next);
}

// Antes se exigia la cabecera x-api-key, pero esa clave viaja en el codigo del navegador y no protegia nada.
// Ahora se limita por IP (los endpoints llaman a servicios de pago).
const limitRequests = limitByIp(600, 10 * 60 * 1000)
// Tope conjunto: las cabeceras con la IP se pueden falsear
const limitPaid = [limitRequests, limitTotal(1000, 10 * 60 * 1000)]

// --- Route Definitions ---

// Apply CORS and API Key middleware globally or per route as needed
// Using it per route group here for clarity
api.use(corsWithOptions); // Apply CORS first
// Note: If express.json() middleware isn't applied globally before this router, add it here:
// api.use(express.json());


// Language endpoints (Assumed public or handled differently - check if API key is needed)
api.get('/langs/', langCtrl.getLangs); // Does this need limitRequests?

// Document handling endpoints (Require API Key)
api.post('/upload', limitPaid, docsCtrl.uploadFile); // Apply limitRequests here
api.post('/callsummary', limitPaid, summaryServiceCtrl.callSummary); // Apply limitRequests here

// Translation endpoints (Require API Key)
api.post('/getDetectLanguage', limitPaid, translationCtrl.getDetectLanguage);
api.post('/translation', limitPaid, translationCtrl.getTranslationDictionary);
api.post('/translationinvert', limitPaid, translationCtrl.getTranslationDictionaryInvert);
api.post('/translationinvertarray', limitPaid, translationCtrl.getTranslationDictionaryInvert2);
api.post('/deepltranslationinvert', limitPaid, translationCtrl.getdeeplTranslationDictionaryInvert);
api.post('/translation/segments', limitPaid, translationCtrl.getTranslationSegments);
api.post('/translation/ia', limitPaid, translationCtrl.getTranslationIA);

// Private test route (Example - might need auth/API key)
api.get('/private', limitRequests, (req, res) => { // Added limitRequests for consistency
	res.status(200).send({ message: 'You have access' });
});

module.exports = api;