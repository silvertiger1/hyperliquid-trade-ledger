/**
 * PnL Service
 * 
 * Calculates profit and loss metrics from trade fills.
 * Implements the returnPct calculation with capped normalization as per challenge spec.
 */

class PnLService {
  /**
   * Calculate PnL summary from fills
   * 
   * @param {Array} fills - Array of normalized fills
   * @param {object} options - Calculation options
   * @param {number} options.equityAtFromMs - Account equity at start of period
   * @param {number} options.maxStartCapital - Cap for relative return calculation
   * @returns {object} PnL summary
   */
  calculatePnL(fills, options = {}) {
    const { equityAtFromMs, maxStartCapital } = options;

    if (fills.length === 0) {
      return {
        realizedPnl: 0,
        returnPct: null,
        feesPaid: 0,
        tradeCount: 0,
        volume: 0
      };
    }

    // Sum up realized PnL from closedPnl field on each fill
    const realizedPnl = fills.reduce((sum, fill) => sum + (fill.closedPnl || 0), 0);
    
    // Sum up fees paid
    const feesPaid = fills.reduce((sum, fill) => sum + (fill.fee || 0), 0);
    
    // Count trades
    const tradeCount = fills.length;
    
    // Calculate total volume (notional)
    const volume = fills.reduce((sum, fill) => sum + (fill.px * fill.sz), 0);

    // Calculate relative return using capped normalization
    // Formula: effectiveCapital = min(equityAtFromMs, maxStartCapital)
    //          returnPct = realizedPnl / effectiveCapital * 100
    let returnPct = null;
    
    if (equityAtFromMs && equityAtFromMs > 0) {
      const effectiveCapital = maxStartCapital 
        ? Math.min(equityAtFromMs, maxStartCapital)
        : equityAtFromMs;
      
      if (effectiveCapital > 0) {
        returnPct = (realizedPnl / effectiveCapital) * 100;
        // Round to 4 decimal places
        returnPct = Math.round(returnPct * 10000) / 10000;
      }
    }

    return {
      realizedPnl: Math.round(realizedPnl * 100) / 100,
      returnPct,
      feesPaid: Math.round(feesPaid * 100) / 100,
      tradeCount,
      volume: Math.round(volume * 100) / 100
    };
  }

  /**
   * Calculate PnL grouped by coin
   * 
   * @param {Array} fills - Array of normalized fills
   * @returns {object} Map of coin -> PnL summary
   */
  calculatePnLByCoin(fills) {
    // Group fills by coin
    const fillsByCoin = {};
    for (const fill of fills) {
      if (!fillsByCoin[fill.coin]) {
        fillsByCoin[fill.coin] = [];
      }
      fillsByCoin[fill.coin].push(fill);
    }

    // Calculate PnL for each coin
    const result = {};
    for (const [coin, coinFills] of Object.entries(fillsByCoin)) {
      result[coin] = this.calculatePnL(coinFills);
    }

    return result;
  }

  /**
   * Calculate leaderboard metrics for multiple users
   * 
   * @param {Array} userPnLs - Array of { user, pnl } objects
   * @param {string} metric - 'volume' | 'pnl' | 'returnPct'
   * @returns {Array} Sorted and ranked leaderboard
   */
  calculateLeaderboard(userPnLs, metric = 'pnl') {
    // Sort by the selected metric (descending)
    const sorted = [...userPnLs].sort((a, b) => {
      const aValue = a.pnl[metric] || 0;
      const bValue = b.pnl[metric] || 0;
      return bValue - aValue;
    });

    // Add ranks
    return sorted.map((entry, index) => ({
      rank: index + 1,
      user: entry.user,
      metricValue: entry.pnl[metric] || 0,
      tradeCount: entry.pnl.tradeCount,
      tainted: entry.tainted || false
    }));
  }
}

module.exports = new PnLService();
