/**
 * Position Service
 * 
 * Reconstructs position history from trade fills.
 * Handles position lifecycle tracking (when netSize goes from 0 -> non-zero -> 0)
 */

class PositionService {
  /**
   * Reconstruct position history from fills
   * 
   * @param {Array} fills - Array of normalized fills, sorted by time ascending
   * @param {string} coin - Coin to filter (optional, if fills already filtered)
   * @returns {Array} Array of position states over time
   * 
   * Position lifecycle:
   * - Starts when netSize moves from 0 to non-zero
   * - Ends when netSize returns to 0
   */
  reconstructPositionHistory(fills, coin = null) {
    // Filter by coin if specified
    const relevantFills = coin 
      ? fills.filter(f => f.coin === coin)
      : fills;

    if (relevantFills.length === 0) {
      return [];
    }

    // Group fills by coin
    const fillsByCoin = {};
    for (const fill of relevantFills) {
      if (!fillsByCoin[fill.coin]) {
        fillsByCoin[fill.coin] = [];
      }
      fillsByCoin[fill.coin].push(fill);
    }

    const positionHistory = [];

    // Process each coin separately
    for (const [coinName, coinFills] of Object.entries(fillsByCoin)) {
      let netSize = 0;
      let totalCost = 0; // For average entry calculation

      for (const fill of coinFills) {
        const prevNetSize = netSize;
        const sizeDelta = fill.side === 'buy' ? fill.sz : -fill.sz;
        netSize += sizeDelta;
        
        // Round to avoid floating point issues
        netSize = Math.round(netSize * 1e8) / 1e8;

        // Calculate average entry price using average cost method
        let avgEntryPx;
        
        if (fill.side === 'buy' && netSize > 0) {
          // Adding to long position or opening long
          if (prevNetSize >= 0) {
            totalCost += fill.sz * fill.px;
            avgEntryPx = totalCost / netSize;
          } else {
            // Closing short and potentially opening long
            if (netSize > 0) {
              totalCost = netSize * fill.px;
              avgEntryPx = fill.px;
            } else {
              avgEntryPx = null;
            }
          }
        } else if (fill.side === 'sell' && netSize < 0) {
          // Adding to short position or opening short
          if (prevNetSize <= 0) {
            totalCost += fill.sz * fill.px;
            avgEntryPx = totalCost / Math.abs(netSize);
          } else {
            // Closing long and potentially opening short
            if (netSize < 0) {
              totalCost = Math.abs(netSize) * fill.px;
              avgEntryPx = fill.px;
            } else {
              avgEntryPx = null;
            }
          }
        } else if (netSize === 0) {
          // Position closed
          totalCost = 0;
          avgEntryPx = null;
        } else {
          // Reducing position, average entry doesn't change
          if (netSize > 0) {
            totalCost = totalCost * (netSize / prevNetSize);
            avgEntryPx = totalCost / netSize;
          } else if (netSize < 0) {
            totalCost = totalCost * (Math.abs(netSize) / Math.abs(prevNetSize));
            avgEntryPx = totalCost / Math.abs(netSize);
          }
        }

        positionHistory.push({
          timeMs: fill.timeMs,
          coin: coinName,
          netSize: netSize,
          avgEntryPx: avgEntryPx ? Math.round(avgEntryPx * 1e8) / 1e8 : null,
          fillPx: fill.px,
          fillSz: fill.sz,
          fillSide: fill.side,
          closedPnl: fill.closedPnl
        });
      }
    }

    // Sort final result by time
    positionHistory.sort((a, b) => a.timeMs - b.timeMs);

    return positionHistory;
  }

  /**
   * Get the position state at a specific time
   * 
   * @param {Array} positionHistory - Full position history
   * @param {number} timeMs - Target timestamp
   * @returns {object|null} Position state at that time
   */
  getPositionAtTime(positionHistory, timeMs) {
    // Find the last position state before or at the given time
    let result = null;
    for (const pos of positionHistory) {
      if (pos.timeMs <= timeMs) {
        result = pos;
      } else {
        break;
      }
    }
    return result;
  }

  /**
   * Identify position lifecycles (for tainted flag logic)
   * 
   * @param {Array} positionHistory - Full position history
   * @returns {Array} Array of lifecycle objects with start/end times
   */
  identifyLifecycles(positionHistory) {
    const lifecycles = [];
    let currentLifecycle = null;

    for (const pos of positionHistory) {
      const wasFlat = currentLifecycle === null;
      const isFlat = pos.netSize === 0;

      if (wasFlat && !isFlat) {
        // Starting new lifecycle
        currentLifecycle = {
          coin: pos.coin,
          startTimeMs: pos.timeMs,
          endTimeMs: null,
          fills: [pos]
        };
      } else if (!wasFlat && isFlat) {
        // Ending lifecycle
        currentLifecycle.endTimeMs = pos.timeMs;
        currentLifecycle.fills.push(pos);
        lifecycles.push(currentLifecycle);
        currentLifecycle = null;
      } else if (currentLifecycle) {
        // Continuing lifecycle
        currentLifecycle.fills.push(pos);
      }
    }

    // Handle open position (lifecycle not yet ended)
    if (currentLifecycle) {
      lifecycles.push(currentLifecycle);
    }

    return lifecycles;
  }
}

module.exports = new PositionService();
