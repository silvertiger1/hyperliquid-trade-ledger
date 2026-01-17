const express = require('express');
const router = express.Router();
const pnlService = require('../services/pnlService');

/**
 * GET /v1/pnl
 * 
 * Returns PnL summary for a user.
 * 
 * Query Parameters:
 * - user (required): Wallet address (0x...)
 * - coin (optional): Filter by coin (e.g., "BTC", "ETH")
 * - fromMs (optional): Start time in milliseconds
 * - toMs (optional): End time in milliseconds
 * - builderOnly (optional): Filter by builder attribution (default: false)
 * - maxStartCapital (optional): Cap for relative return calculation
 * 
 * Response:
 * {
 *   realizedPnl: number (absolute USD value),
 *   returnPct: number (relative return percentage),
 *   feesPaid: number,
 *   tradeCount: number,
 *   tainted: boolean (when builderOnly)
 * }
 * 
 * Relative PnL Calculation (capped normalization):
 *   effectiveCapital = min(equityAtFromMs, maxStartCapital)
 *   returnPct = realizedPnl / effectiveCapital * 100
 */
router.get('/', async (req, res) => {
  try {
    const { user, coin, fromMs, toMs, builderOnly, maxStartCapital } = req.query;

    // Validate required params
    if (!user) {
      return res.status(400).json({ 
        error: 'Missing required parameter: user',
        example: '/v1/pnl?user=0x1234...'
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

    // Try to get equity at start time for relative return calculation
    let equityAtFromMs = null;
    try {
      // Get clearing house state for current equity
      // Note: Getting historical equity would require portfolio endpoint
      const state = await dataSource.getClearinghouseState(user);
      if (state && state.marginSummary) {
        equityAtFromMs = parseFloat(state.marginSummary.accountValue);
      }
    } catch (e) {
      console.warn('Could not fetch equity:', e.message);
    }

    // Calculate PnL
    const pnlResult = pnlService.calculatePnL(fills, {
      equityAtFromMs,
      maxStartCapital: maxStartCapital ? parseFloat(maxStartCapital) : null
    });

    // Format response
    const isBuilderOnly = builderOnly === 'true';
    
    const response = {
      realizedPnl: pnlResult.realizedPnl,
      returnPct: pnlResult.returnPct,
      feesPaid: pnlResult.feesPaid,
      tradeCount: pnlResult.tradeCount
    };

    // Add tainted flag for builderOnly mode
    if (isBuilderOnly) {
      response.tainted = true; // Conservatively mark as tainted
      response._warning = 'PnL marked as tainted=true because Hyperliquid public API does not expose builder addresses. Full builder attribution requires Insilico-HL or HyperServe integration.';
    }

    res.json(response);

  } catch (error) {
    console.error('Error calculating PnL:', error);
    res.status(500).json({ 
      error: 'Failed to calculate PnL',
      message: error.message 
    });
  }
});

module.exports = router;
