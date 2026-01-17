const express = require('express');
const router = express.Router();
const positionService = require('../services/positionService');

/**
 * GET /v1/positions/history
 * 
 * Returns time-ordered position states reconstructed from trade fills.
 * 
 * Query Parameters:
 * - user (required): Wallet address (0x...)
 * - coin (optional): Filter by coin (e.g., "BTC", "ETH")
 * - fromMs (optional): Start time in milliseconds
 * - toMs (optional): End time in milliseconds
 * - builderOnly (optional): Filter by builder attribution (default: false)
 * 
 * Response:
 * Array of position states with: timeMs, netSize, avgEntryPx, tainted (when builderOnly)
 * 
 * Note: Average cost method is used for avgEntryPx calculation.
 */
router.get('/history', async (req, res) => {
  try {
    const { user, coin, fromMs, toMs, builderOnly } = req.query;

    // Validate required params
    if (!user) {
      return res.status(400).json({ 
        error: 'Missing required parameter: user',
        example: '/v1/positions/history?user=0x1234...'
      });
    }

    // Validate user address format
    if (!user.match(/^0x[a-fA-F0-9]{40}$/)) {
      return res.status(400).json({ 
        error: 'Invalid user address format. Expected 0x followed by 40 hex characters.',
        received: user
      });
    }

    // Get data source from app context
    const dataSource = req.app.get('dataSource');

    // Fetch fills from data source
    const fills = await dataSource.getFills(user, {
      coin,
      fromMs,
      toMs
    });

    if (fills.length === 0) {
      return res.json([]);
    }

    // Reconstruct position history from fills
    const positionHistory = positionService.reconstructPositionHistory(fills, coin);

    // Filter by time range if specified
    let filteredHistory = positionHistory;
    if (fromMs) {
      const fromTime = parseInt(fromMs);
      filteredHistory = filteredHistory.filter(p => p.timeMs >= fromTime);
    }
    if (toMs) {
      const toTime = parseInt(toMs);
      filteredHistory = filteredHistory.filter(p => p.timeMs <= toTime);
    }

    // Format response
    const isBuilderOnly = builderOnly === 'true';
    
    const response = filteredHistory.map(pos => {
      const entry = {
        timeMs: pos.timeMs,
        coin: pos.coin,
        netSize: pos.netSize,
        avgEntryPx: pos.avgEntryPx
      };

      // Add tainted flag for builderOnly mode
      // Since we can't fully determine builder attribution, mark as potentially tainted
      if (isBuilderOnly) {
        entry.tainted = true; // Conservatively mark as tainted due to API limitation
      }

      return entry;
    });

    // Add warning if builderOnly requested
    if (isBuilderOnly) {
      return res.json({
        _warning: 'All positions marked as tainted=true because Hyperliquid public API does not expose builder addresses. Full builder attribution requires Insilico-HL or HyperServe integration.',
        data: response
      });
    }

    res.json(response);

  } catch (error) {
    console.error('Error fetching position history:', error);
    res.status(500).json({ 
      error: 'Failed to fetch position history',
      message: error.message 
    });
  }
});

module.exports = router;
