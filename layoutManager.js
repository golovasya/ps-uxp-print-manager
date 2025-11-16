/**
 * Layout Manager Module
 * Integrates with Photoshop and manages print layout
 */

const { app, core } = require('photoshop');
const batchPlay = require('photoshop').action.batchPlay;

class LayoutManager {
  constructor() {
    this.doc = null;
    this.layoutData = [];
    this.layerMap = new Map(); // Maps layer IDs to data items
  }

  /**
   * Run the layout script with the loaded data
   */
  async runLayout(xlsxData, options = {}) {
    try {
      const { 
        useSPB = false, 
        useScaling = true, 
        gaLevel = 0 
      } = options;

      // Create or get active document
      if (app.documents.length === 0) {
        await this.createDocument(useSPB);
      } else {
        this.doc = app.activeDocument;
      }

      this.layoutData = xlsxData;

      // Execute layout algorithm (simplified version)
      // In production, this would call the full script from Sborshchik-v.3.5.jsx
      await this.executeLayoutAlgorithm({
        useSPB,
        useScaling,
        gaLevel
      });

      return {
        success: true,
        message: `Раскладка завершена: ${this.layoutData.length} принтов`
      };
    } catch (error) {
      console.error('Layout error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Create new document with proper settings
   */
  async createDocument(spbMode = false) {
    const width = spbMode ? 420 : 570; // mm
    const height = 2000; // mm
    const resolution = spbMode ? 360 : 200; // DPI

    try {
      await batchPlay(
        [
          {
            _obj: 'make',
            _target: [{ _ref: 'document' }],
            width: { _unit: 'millimetersUnit', _value: width },
            height: { _unit: 'millimetersUnit', _value: height },
            resolution: resolution,
            mode: { _enum: 'mode', _value: 'RGBColorMode' },
            depth: 8,
            profile: 'sRGB IEC61966-2.1'
          }
        ],
        {}
      );

      this.doc = app.activeDocument;

      // Set background color
      await this.setBackgroundColor(91, 63, 133);

      return this.doc;
    } catch (error) {
      console.error('Error creating document:', error);
      throw error;
    }
  }

  /**
   * Set background color
   */
  async setBackgroundColor(r, g, b) {
    try {
      await batchPlay(
        [
          {
            _obj: 'set',
            _target: [{ _ref: 'color', _property: 'backgroundColor' }],
            to: {
              _obj: 'RGBColor',
              red: r,
              grain: g,
              blue: b
            }
          }
        ],
        {}
      );
    } catch (error) {
      console.error('Error setting background:', error);
    }
  }

  /**
   * Execute the layout algorithm
   * This is a simplified version - in production, integrate full script logic
   */
  async executeLayoutAlgorithm(options) {
    const { useSPB, useScaling, gaLevel } = options;

    // Size scale factors
    const scaleMap = {
      '122 - 134': 0.7,
      '140 - 152': 0.8,
      'XS-S': 0.9,
      'M-L': 1.0,
      'XL-2XL': 1.1,
      '3XL-4XL': 1.2,
      '5XL-6XL': 1.31,
      'неопределённый размер': 1.0
    };

    const sheetWidth = useSPB ? 420 : 570;
    const margin = 10;
    let currentX = margin;
    let currentY = margin;
    let currentSheet = 0;

    // Simple layout: place items sequentially
    // In production, use the full packing algorithm from the JSX script
    for (const item of this.layoutData) {
      try {
        // Create a placeholder layer for this item
        const layer = await this.createPrintLayer(item, {
          x: currentX,
          y: currentY,
          scale: useScaling ? scaleMap[this.getSizeCategory(item.size)] || 1.0 : 1.0
        });

        // Store layer mapping
        this.layerMap.set(layer.id, item);
        item.layerId = layer.id;

        // Update position for next item (simple stacking)
        currentY += 100; // Simplified spacing

        if (currentY > 1900) {
          currentY = margin;
          currentX += 200;
        }
      } catch (error) {
        console.error(`Error placing item ${item.article}:`, error);
      }
    }
  }

  /**
   * Create a print layer (placeholder)
   */
  async createPrintLayer(item, position) {
    try {
      // Create a new layer
      await batchPlay(
        [
          {
            _obj: 'make',
            _target: [{ _ref: 'layer' }],
            layerID: 0
          }
        ],
        {}
      );

      const layer = this.doc.activeLayers[0];
      layer.name = `${item.article}-${item.size}`;

      // In production: place actual file from print folder
      // For now, create a colored rectangle as placeholder
      await this.createPlaceholder(layer, position);

      return layer;
    } catch (error) {
      console.error('Error creating layer:', error);
      throw error;
    }
  }

  /**
   * Create placeholder rectangle
   */
  async createPlaceholder(layer, position) {
    // This would be replaced with actual file placement in production
    // Using batchPlay to create a shape
    try {
      const width = 150;
      const height = 150;

      await batchPlay(
        [
          {
            _obj: 'make',
            _target: [{ _ref: 'contentLayer' }],
            using: {
              _obj: 'contentLayer',
              type: {
                _obj: 'solidColorLayer',
                color: {
                  _obj: 'RGBColor',
                  red: Math.random() * 255,
                  grain: Math.random() * 255,
                  blue: Math.random() * 255
                }
              },
              shape: {
                _obj: 'rectangle',
                unitValueQuadVersion: 1,
                top: { _unit: 'millimetersUnit', _value: position.y },
                left: { _unit: 'millimetersUnit', _value: position.x },
                bottom: { _unit: 'millimetersUnit', _value: position.y + height },
                right: { _unit: 'millimetersUnit', _value: position.x + width }
              }
            }
          }
        ],
        {}
      );
    } catch (error) {
      console.error('Error creating placeholder:', error);
    }
  }

  /**
   * Select layer by ID
   */
  async selectLayer(layerId) {
    try {
      await batchPlay(
        [
          {
            _obj: 'select',
            _target: [{ _ref: 'layer', _id: layerId }],
            makeVisible: false
          }
        ],
        {}
      );
      return true;
    } catch (error) {
      console.error('Error selecting layer:', error);
      return false;
    }
  }

  /**
   * Get selected layers
   */
  async getSelectedLayers() {
    try {
      if (!this.doc) return [];
      return this.doc.activeLayers;
    } catch (error) {
      console.error('Error getting selected layers:', error);
      return [];
    }
  }

  /**
   * Update layer size
   */
  async updateLayerSize(layerId, width, height) {
    try {
      await this.selectLayer(layerId);
      
      await batchPlay(
        [
          {
            _obj: 'transform',
            _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
            width: { _unit: 'percentUnit', _value: width },
            height: { _unit: 'percentUnit', _value: height },
            interfaceIconFrameDimmed: { _enum: 'interpolationType', _value: 'bicubic' }
          }
        ],
        {}
      );

      return true;
    } catch (error) {
      console.error('Error updating layer size:', error);
      return false;
    }
  }

  /**
   * Get size category
   */
  getSizeCategory(size) {
    const sizeMap = {
      '122': '122 - 134',
      '128': '122 - 134',
      '134': '122 - 134',
      '140': '140 - 152',
      '146': '140 - 152',
      '152': '140 - 152',
      'XS': 'XS-S',
      'S': 'XS-S',
      'M': 'M-L',
      'L': 'M-L',
      'XL': 'XL-2XL',
      '2XL': 'XL-2XL',
      '3XL': '3XL-4XL',
      '4XL': '3XL-4XL',
      '5XL': '5XL-6XL',
      '6XL': '5XL-6XL'
    };
    
    return sizeMap[size] || 'неопределённый размер';
  }

  /**
   * Listen for layer selection changes
   */
  setupSelectionListener(callback) {
    // This would use Photoshop's event system in production
    // For now, it's a placeholder
    if (callback) {
      this.selectionCallback = callback;
    }
  }
}

// Export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LayoutManager;
}