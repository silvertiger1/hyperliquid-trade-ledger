/**
 * DataSource Abstract Base Class
 * 
 * This abstraction layer allows the application to swap between different
 * data sources (Hyperliquid public API, Insilico-HL, HyperServe) with minimal changes.
 * 
 * To implement a new data source:
 * 1. Create a new class that extends DataSource
 * 2. Implement all the methods below
 * 3. Update the factory in datasources/index.js
 */

class DataSource {
  constructor(config = {}) {
    this.config = config;
    if (this.constructor === DataSource) {
      throw new Error("DataSource is an abstract class and cannot be instantiated directly");
    }
  }

  /**
   * Get user's trade fills
   * @param {string} user - Wallet address (0x...)
   * @param {object} options - { coin?, fromMs?, toMs? }
   * @returns {Promise<Array>} Array of normalized fill objects
   */
  async getFills(user, options = {}) {
    throw new Error("getFills() must be implemented by subclass");
  }

  /**
   * Get user's current clearing house state (for equity calculations)
   * @param {string} user - Wallet address (0x...)
   * @returns {Promise<object>} Clearing house state with account value
   */
  async getClearinghouseState(user) {
    throw new Error("getClearinghouseState() must be implemented by subclass");
  }

  /**
   * Get current mid prices for all coins
   * @returns {Promise<object>} Map of coin -> mid price
   */
  async getAllMids() {
    throw new Error("getAllMids() must be implemented by subclass");
  }

  /**
   * Normalize a raw fill from the source into our standard format
   * @param {object} rawFill - Raw fill from the data source
   * @returns {object} Normalized fill object
   */
  normalizeFill(rawFill) {
    throw new Error("normalizeFill() must be implemented by subclass");
  }
}

module.exports = DataSource;
