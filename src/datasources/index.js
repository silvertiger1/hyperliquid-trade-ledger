const HyperliquidDataSource = require('./HyperliquidDataSource');

/**
 * Data Source Factory
 * 
 * Creates the appropriate data source based on configuration.
 * This allows swapping between Hyperliquid public API, Insilico-HL, 
 * or HyperServe with minimal code changes.
 * 
 * To add a new data source:
 * 1. Create a class extending DataSource
 * 2. Add it to this factory
 * 3. Set DATASOURCE_TYPE env variable
 */

const dataSources = {
  hyperliquid: HyperliquidDataSource,
  // Future implementations:
  // insilico: InsilicoDataSource,
  // hyperserve: HyperServeDataSource,
};

/**
 * Create a data source instance based on configuration
 * @param {string} type - Data source type (default: 'hyperliquid')
 * @param {object} config - Configuration options
 * @returns {DataSource} Configured data source instance
 */
function createDataSource(type = 'hyperliquid', config = {}) {
  const DataSourceClass = dataSources[type.toLowerCase()];
  
  if (!DataSourceClass) {
    const available = Object.keys(dataSources).join(', ');
    throw new Error(`Unknown data source type: ${type}. Available: ${available}`);
  }

  return new DataSourceClass(config);
}

module.exports = {
  createDataSource,
  DataSource: require('./DataSource'),
  HyperliquidDataSource
};
