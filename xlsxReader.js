/**
 * XLSX Reader Module
 * Handles reading and parsing XLSX files
 */

class XLSXReader {
  constructor() {
    this.workbook = null;
    this.data = [];
    this.fileName = '';
  }

  /**
   * Read XLSX file from user selection
   */
  async readFile() {
    try {
      const uxpfs = require('uxp').storage.localFileSystem;
      const file = await uxpfs.getFileForOpening({
        types: ['xlsx', 'xls'],
        allowMultiple: false
      });

      if (!file) {
        throw new Error('Файл не выбран');
      }

      this.fileName = file.name;
      const arrayBuffer = await file.read({ format: uxpfs.formats.binary });
      
      // Parse XLSX using SheetJS
      this.workbook = XLSX.read(arrayBuffer, { type: 'array' });
      
      // Get first sheet
      const firstSheetName = this.workbook.SheetNames[0];
      const worksheet = this.workbook.Sheets[firstSheetName];
      
      // Convert to JSON with header row
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: ''
      });

      // Parse data with proper column mapping
      this.data = this.parseData(jsonData);
      
      return {
        success: true,
        fileName: this.fileName,
        recordCount: this.data.length,
        data: this.data
      };
    } catch (error) {
      console.error('Error reading XLSX:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Parse raw data into structured format
   * Columns: A (Photo), B (Size), C (OrderID), D (Name), E (Color), F (Article)
   */
  parseData(rawData) {
    const parsed = [];
    
    // Skip header row (index 0)
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      
      if (!row || row.length === 0) continue;
      
      const item = {
        id: i,
        photo: row[0] || null,  // Column A - Photo (may be embedded)
        size: this.parseSize(row[1] || ''),  // Column B - Size
        orderId: row[2] || '',  // Column C - Order ID
        name: row[3] || '',     // Column D - Name
        color: row[4] || '',    // Column E - Color
        article: row[5] || '',  // Column F - Article
        physicalWidth: null,    // Will be set after layout
        physicalHeight: null,   // Will be set after layout
        layerId: null,          // Photoshop layer ID
        selected: false
      };
      
      // Only add if article exists
      if (item.article) {
        parsed.push(item);
      }
    }
    
    return parsed;
  }

  /**
   * Parse size string to normalized format
   * Examples: "S (44-46)" -> "S", "140" -> "140"
   */
  parseSize(sizeStr) {
    if (!sizeStr) return '';
    
    const str = String(sizeStr).trim();
    
    // Extract size before parentheses
    const match = str.match(/^([^(]+)/);
    if (match) {
      return match[1].trim();
    }
    
    return str;
  }

  /**
   * Get size category for the layout script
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
   * Extract embedded images from XLSX
   */
  async extractImages() {
    if (!this.workbook) return [];
    
    try {
      const images = [];
      const firstSheet = this.workbook.Sheets[this.workbook.SheetNames[0]];
      
      // Check for embedded media
      if (firstSheet['!images']) {
        for (const img of firstSheet['!images']) {
          images.push({
            data: img.data,
            type: img.type,
            position: img.position
          });
        }
      }
      
      return images;
    } catch (error) {
      console.error('Error extracting images:', error);
      return [];
    }
  }

  /**
   * Get data by article
   */
  getByArticle(article) {
    return this.data.filter(item => item.article === article);
  }

  /**
   * Get data by size
   */
  getBySize(size) {
    return this.data.filter(item => item.size === size);
  }

  /**
   * Search data
   */
  search(query) {
    if (!query) return this.data;
    
    const q = query.toLowerCase();
    return this.data.filter(item => 
      item.article.toLowerCase().includes(q) ||
      item.size.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.color.toLowerCase().includes(q)
    );
  }
}

// Export for use in main.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = XLSXReader;
}