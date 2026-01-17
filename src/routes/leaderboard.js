const express = require('express');
const router = express.Router();
const pnlService = require('../services/pnlService');

/**
 * GET /v1/leaderboard
 * 
 * Returns ranked list of users by specified metric.
 * NOTE: This is a BONUS endpoint. For a real implementation, you would need
 * a list of users to rank. This endpoint provides the structure but requires
 * users to be provided as a query parameter.
 * 
 * Query Parameters:
 * - users (required): Comma-separated list of wallet addresses
 * - coin (optional): Filter by coin
 * - fromMs (optional): Start time in milliseconds
 * - toMs (optional): End time in milliseconds
 * - metric (optional): 'volume' | 'pnl' | 'returnPct' (default: 'pnl')
 * - builderOnly (optional): Filter by builder attribution (default: true for leaderboard)
 * - maxStartCapital (optional): Cap for relative return calculation
 * 
 * Response:
 * Array of: { rank, user, metricValue, tradeCount, tainted }
 */
router.get('/', async (req, res) => {
  try {
    const { 
      users, 
      coin, 
      fromMs, 
      toMs, 
      metric = 'pnl', 
      builderOnly = 'true',
      maxStartCapital 
    } = req.query;

    // Validate metric
    const validMetrics = ['volume', 'pnl', 'returnPct'];
    if (!validMetrics.includes(metric)) {
      return res.status(400).json({
        error: `Invalid metric: ${metric}`,
        validMetrics
      });
    }

    // For a real leaderboard, you'd have a predefined user list or fetch from somewhere
    // Here we require users to be provided
    if (!users) {
      return res.status(400).json({
        error: 'Missing required parameter: users',
        example: '/v1/leaderboard?users=0x1234...,0x5678...&metric=pnl',
        note: 'For a production implementation, the user list would be predefined or fetched from a competition registry.'
      });
    }

    const userList = users.split(',').map(u => u.trim());

    // Validate addresses
    for (const user of userList) {
      if (!user.match(/^0x[a-fA-F0-9]{40}$/)) {
        return res.status(400).json({
          error: `Invalid user address format: ${user}`,
          expected: '0x followed by 40 hex characters'
        });
      }
    }

    // Get data source from app context
    const dataSource = req.app.get('dataSource');

    // Calculate PnL for each user
    const userPnLs = [];
    
    for (const user of userList) {
      try {
        const fills = await dataSource.getFills(user, { coin, fromMs, toMs });
        
        // Get equity for returnPct calculation
        let equityAtFromMs = null;
        try {
          const state = await dataSource.getClearinghouseState(user);
          if (state && state.marginSummary) {
            equityAtFromMs = parseFloat(state.marginSummary.accountValue);
          }
        } catch (e) {
          // Continue without equity
        }

        const pnl = pnlService.calculatePnL(fills, {
          equityAtFromMs,
          maxStartCapital: maxStartCapital ? parseFloat(maxStartCapital) : null
        });

        userPnLs.push({
          user,
          pnl,
          tainted: builderOnly === 'true' // All marked tainted due to API limitation
        });
      } catch (e) {
        console.warn(`Failed to get PnL for ${user}:`, e.message);
        // Include user with zero values
        userPnLs.push({
          user,
          pnl: { realizedPnl: 0, returnPct: null, feesPaid: 0, tradeCount: 0, volume: 0 },
          tainted: true
        });
      }
    }

    // Calculate leaderboard
    const leaderboard = pnlService.calculateLeaderboard(userPnLs, metric);

    // Add warning about builderOnly limitation
    const isBuilderOnly = builderOnly === 'true';
    if (isBuilderOnly) {
      return res.json({
        _warning: 'All entries marked as tainted=true because Hyperliquid public API does not expose builder addresses. Full builder attribution requires Insilico-HL or HyperServe integration.',
        metric,
        data: leaderboard
      });
    }

    res.json({
      metric,
      data: leaderboard
    });

  } catch (error) {
    console.error('Error calculating leaderboard:', error);
    res.status(500).json({ 
      error: 'Failed to calculate leaderboard',
      message: error.message 
    });
  }
});

module.exports = router;
