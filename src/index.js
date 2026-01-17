require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createDataSource } = require('./datasources');

// Import routes
const tradesRouter = require('./routes/trades');
const positionsRouter = require('./routes/positions');
const pnlRouter = require('./routes/pnl');
const leaderboardRouter = require('./routes/leaderboard');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize data source
const dataSourceType = process.env.DATASOURCE_TYPE || 'hyperliquid';
const dataSourceConfig = {
  baseUrl: process.env.HYPERLIQUID_API_URL || 'https://api.hyperliquid.xyz'
};

const dataSource = createDataSource(dataSourceType, dataSourceConfig);
app.set('dataSource', dataSource);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    dataSource: dataSourceType
  });
});

// API info endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'Hyperliquid Trade Ledger API',
    version: '1.0.0',
    description: 'Dockerized service providing trade history, position timelines, and PnL calculations for Hyperliquid users',
    endpoints: {
      'GET /health': 'Health check',
      'GET /v1/trades': 'Get user trade fills',
      'GET /v1/positions/history': 'Get reconstructed position history',
      'GET /v1/pnl': 'Get PnL summary',
      'GET /v1/leaderboard': 'Get ranked leaderboard (bonus)'
    },
    parameters: {
      user: 'Wallet address (0x...) - required for all endpoints',
      coin: 'Filter by coin (e.g., BTC, ETH) - optional',
      fromMs: 'Start time in milliseconds - optional',
      toMs: 'End time in milliseconds - optional',
      builderOnly: 'Filter by builder attribution - optional (limited by public API)'
    },
    limitations: {
      builderOnly: 'Hyperliquid public API does not expose builder addresses, only fee amounts. Full builder attribution requires Insilico-HL or HyperServe integration.'
    },
    dataSource: dataSourceType
  });
});

// Mount routes
app.use('/v1/trades', tradesRouter);
app.use('/v1/positions', positionsRouter);
app.use('/v1/pnl', pnlRouter);
app.use('/v1/leaderboard', leaderboardRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Endpoint ${req.method} ${req.path} does not exist`,
    availableEndpoints: [
      'GET /',
      'GET /health',
      'GET /v1/trades',
      'GET /v1/positions/history',
      'GET /v1/pnl',
      'GET /v1/leaderboard'
    ]
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║         Hyperliquid Trade Ledger API                          ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running on http://localhost:${PORT}                       ║
║  Data source: ${dataSourceType.padEnd(44)}║
║                                                               ║
║  Endpoints:                                                   ║
║    GET /                        API info                      ║
║    GET /health                  Health check                  ║
║    GET /v1/trades               Trade fills                   ║
║    GET /v1/positions/history    Position history              ║
║    GET /v1/pnl                  PnL summary                   ║
║    GET /v1/leaderboard          Leaderboard (bonus)           ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
