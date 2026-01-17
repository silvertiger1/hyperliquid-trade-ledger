const axios = require('axios');
const DataSource = require('./DataSource');

/**
 * Hyperliquid Public API Data Source
 * 
 * Implements the DataSource interface using Hyperliquid's public Info API.
 * API Docs: https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint
 */
class HyperliquidDataSource extends DataSource {
  constructor(config = {}) {
    super(config);
    this.baseUrl = config.baseUrl || 'https://api.hyperliquid.xyz';
    this.maxFillsPerRequest = 2000; // API limit
  }

  /**
   * Make a POST request to the Hyperliquid Info API
   */
  async _request(body) {
    try {
      const response = await axios.post(`${this.baseUrl}/info`, body, {
        headers: { 'Content-Type': 'application/json' }
      });
      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(`Hyperliquid API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
      }
      throw error;
    }
  }

  /**
   * Get user's trade fills with optional time filtering
   * Uses userFillsByTime if time params provided, otherwise userFills
   */
  async getFills(user, options = {}) {
    const { coin, fromMs, toMs } = options;
    
    let fills;
    
    if (fromMs) {
      // Use time-based query
      const body = {
        type: 'userFillsByTime',
        user: user,
        startTime: parseInt(fromMs),
        aggregateByTime: true
      };
      if (toMs) {
        body.endTime = parseInt(toMs);
      }
      fills = await this._request(body);
    } else {
      // Get most recent fills
      fills = await this._request({
        type: 'userFills',
        user: user,
        aggregateByTime: true
      });
    }

    // Normalize all fills
    let normalizedFills = fills.map(f => this.normalizeFill(f));
    
    // Filter by coin if specified
    if (coin) {
      normalizedFills = normalizedFills.filter(f => f.coin === coin);
    }

    // Filter by time range if toMs provided but we used userFills
    if (!fromMs && toMs) {
      normalizedFills = normalizedFills.filter(f => f.timeMs <= parseInt(toMs));
    }
    if (fromMs && !toMs) {
      // Already handled by API
    }

    // Sort by time ascending (oldest first) for position reconstruction
    normalizedFills.sort((a, b) => a.timeMs - b.timeMs);

    return normalizedFills;
  }

  /**
   * Get user's clearing house state (account value, positions, etc.)
   */
  async getClearinghouseState(user) {
    const response = await this._request({
      type: 'clearinghouseState',
      user: user
    });
    return response;
  }

  /**
   * Get current mid prices for all coins
   */
  async getAllMids() {
    return await this._request({ type: 'allMids' });
  }

  /**
   * Get user's portfolio history (for equity at specific times)
   */
  async getPortfolio(user) {
    return await this._request({
      type: 'portfolio',
      user: user
    });
  }

  /**
   * Normalize a Hyperliquid fill into our standard format
   * 
   * Raw fill structure from Hyperliquid:
   * {
   *   closedPnl, coin, crossed, dir, hash, oid, px, side, 
   *   startPosition, sz, time, fee, feeToken, builderFee?, tid
   * }
   */
  normalizeFill(rawFill) {
    return {
      timeMs: rawFill.time,
      coin: rawFill.coin,
      side: rawFill.side === 'B' ? 'buy' : 'sell',
      px: parseFloat(rawFill.px),
      sz: parseFloat(rawFill.sz),
      fee: parseFloat(rawFill.fee || '0'),
      closedPnl: parseFloat(rawFill.closedPnl || '0'),
      
      // Builder info - NOTE: Hyperliquid public API only provides builderFee amount,
      // NOT the builder address. This is a known limitation acknowledged in the challenge.
      // Builder-only filtering cannot be fully implemented with public API.
      builderFee: rawFill.builderFee ? parseFloat(rawFill.builderFee) : null,
      
      // Additional metadata
      hash: rawFill.hash,
      oid: rawFill.oid,
      tid: rawFill.tid,
      dir: rawFill.dir,
      startPosition: parseFloat(rawFill.startPosition || '0'),
      crossed: rawFill.crossed,
      feeToken: rawFill.feeToken || 'USDC'
    };
  }
}

module.exports = HyperliquidDataSource;
