const express = require('express');
const router = express.Router();

/**
 * GET /v1/trades
 * 
 * Returns normalized fills for a user.
 * 
 * Query Parameters:
 * - user (required): Wallet address (0x...)
 * - coin (optional): Filter by coin (e.g., "BTC", "ETH")
 * - fromMs (optional): Start time in milliseconds
 * - toMs (optional): End time in milliseconds
 * - builderOnly (optional): Filter by builder attribution (default: false)
 *                           NOTE: Not fully implementable with public API
 * 
 * Response:
 * Array of fill objects with: timeMs, coin, side, px, sz, fee, closedPnl, builder (if available)
 */
router.get('/', async (req, res) => {
  try {
    const { user, coin, fromMs, toMs, builderOnly } = req.query;

    // Validate required params
    if (!user) {
      return res.status(400).json({ 
        error: 'Missing required parameter: user',
        example: '/v1/trades?user=0x1234...'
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

    // Note about builderOnly limitation
    // The Hyperliquid public API does not expose builder addresses, only builderFee amounts.
    // True builder-only filtering would require access to additional data.
    const isBuilderOnly = builderOnly === 'true';
    
    // Format response
    const response = fills.map(fill => ({
      timeMs: fill.timeMs,
      coin: fill.coin,
      side: fill.side,
      px: fill.px,
      sz: fill.sz,
      fee: fill.fee,
      closedPnl: fill.closedPnl,
      // Builder info - only available as fee amount, not address
      builder: fill.builderFee ? { fee: fill.builderFee } : null
    }));

    // Add metadata if builderOnly requested
    if (isBuilderOnly) {
      return res.json({
        _warning: 'builderOnly filtering is limited. Hyperliquid public API does not expose builder addresses, only fee amounts. Full builder attribution requires Insilico-HL or HyperServe integration.',
        data: response.filter(f => f.builder !== null)
      });
    }

    res.json(response);

  } catch (error) {
    console.error('Error fetching trades:', error);
    res.status(500).json({ 
      error: 'Failed to fetch trades',
      message: error.message 
    });
  }
});

module.exports = router;
