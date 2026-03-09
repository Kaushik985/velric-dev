import { Blueprint } from '@/types/blueprint';

export const virtualListRenderer: Blueprint = {
  id: 'bp_virtual_list_001',
  name: 'Virtual List Renderer',
  slug: 'virtual-list-renderer',
  description: 'A virtualized list that renders only visible items for performance. Tests window calculations, scroll handling, and memory efficiency.',

  category: 'frontend',
  subcategory: 'performance',
  language: 'javascript',
  framework: undefined,
  difficulty: 'advanced',

  code: `/**
 * Virtual List Renderer
 * Only renders visible items for performance with large lists
 */

class VirtualList {
  constructor(options = {}) {
    this.container = options.container;
    this.itemHeight = options.itemHeight || 50;
    this.overscan = options.overscan || 3; // Extra items to render above/below
    this.items = [];
    this.scrollTop = 0;

    this.onRenderItem = options.onRenderItem || ((item, index) => \`<div>\${item}</div>\`);

    // Create inner container for scrollable content
    this.innerContainer = document.createElement('div');
    this.innerContainer.style.position = 'relative';
    this.container.appendChild(this.innerContainer);

    // Bind scroll handler
    this.handleScroll = this.handleScroll.bind(this);
    this.container.addEventListener('scroll', this.handleScroll);
  }

  /**
   * Set items to render
   */
  setItems(items) {
    this.items = items;
    this.updateInnerHeight();
    this.render();
  }

  /**
   * Update the inner container height based on total items
   */
  updateInnerHeight() {
    const totalHeight = this.items.length * this.itemHeight;
    this.innerContainer.style.height = \`\${totalHeight}px\`;
  }

  /**
   * Handle scroll events
   */
  handleScroll() {
    this.scrollTop = this.container.scrollTop;
    this.render();
  }

  /**
   * Calculate visible range of items
   */
  getVisibleRange() {
    const containerHeight = this.container.clientHeight;

    // Calculate first visible item
    const startIndex = Math.floor(this.scrollTop / this.itemHeight);

    // Calculate number of visible items
    const visibleCount = Math.ceil(containerHeight / this.itemHeight);

    // Apply overscan
    const overscanStart = Math.max(0, startIndex - this.overscan);
    const overscanEnd = Math.min(
      this.items.length - 1,
      startIndex + visibleCount + this.overscan
    );

    return {
      start: overscanStart,
      end: overscanEnd,
      visibleStart: startIndex,
      visibleEnd: startIndex + visibleCount,
    };
  }

  /**
   * Render visible items
   */
  render() {
    const range = this.getVisibleRange();

    // Clear current items (except inner container structure)
    const existingItems = this.innerContainer.querySelectorAll('.virtual-item');
    existingItems.forEach(el => el.remove());

    // Render items in range
    for (let i = range.start; i <= range.end; i++) {
      const item = this.items[i];
      if (item === undefined) continue;

      const element = document.createElement('div');
      element.className = 'virtual-item';
      element.style.position = 'absolute';
      element.style.top = \`\${i * this.itemHeight}px\`;
      element.style.height = \`\${this.itemHeight}px\`;
      element.style.width = '100%';
      element.innerHTML = this.onRenderItem(item, i);

      this.innerContainer.appendChild(element);
    }
  }

  /**
   * Scroll to specific index
   */
  scrollToIndex(index) {
    if (index < 0 || index >= this.items.length) return;

    const targetScrollTop = index * this.itemHeight;
    this.container.scrollTop = targetScrollTop;
  }

  /**
   * Scroll to specific item (by predicate)
   */
  scrollToItem(predicate) {
    const index = this.items.findIndex(predicate);
    if (index !== -1) {
      this.scrollToIndex(index);
    }
    return index;
  }

  /**
   * Get currently visible items
   */
  getVisibleItems() {
    const range = this.getVisibleRange();
    return this.items.slice(range.visibleStart, range.visibleEnd + 1);
  }

  /**
   * Get rendered item count (for debugging/testing)
   */
  getRenderedCount() {
    return this.innerContainer.querySelectorAll('.virtual-item').length;
  }

  /**
   * Update single item
   */
  updateItem(index, newItem) {
    if (index < 0 || index >= this.items.length) return;

    this.items[index] = newItem;

    // Re-render if item is visible
    const range = this.getVisibleRange();
    if (index >= range.start && index <= range.end) {
      this.render();
    }
  }

  /**
   * Add item to end
   */
  addItem(item) {
    this.items.push(item);
    this.updateInnerHeight();

    // Render if new item would be visible
    const range = this.getVisibleRange();
    if (this.items.length - 1 <= range.end) {
      this.render();
    }
  }

  /**
   * Remove item by index
   */
  removeItem(index) {
    if (index < 0 || index >= this.items.length) return;

    this.items.splice(index, 1);
    this.updateInnerHeight();
    this.render();
  }

  /**
   * Cleanup and destroy
   */
  destroy() {
    this.container.removeEventListener('scroll', this.handleScroll);
    this.innerContainer.remove();
    this.items = [];
  }

  /**
   * Get total height
   */
  getTotalHeight() {
    return this.items.length * this.itemHeight;
  }

  /**
   * Get visible percentage
   */
  getVisiblePercentage() {
    if (this.items.length === 0) return 100;
    const range = this.getVisibleRange();
    const visibleCount = range.end - range.start + 1;
    return Math.round((visibleCount / this.items.length) * 100);
  }
}

module.exports = { VirtualList };`,

  codeFilename: 'virtualList.js',

  testCode: `/**
 * @jest-environment jsdom
 */

const { VirtualList } = require('./virtualList');

describe('VirtualList', () => {
  let container;
  let virtualList;

  beforeEach(() => {
    // Create container with fixed height
    container = document.createElement('div');
    container.style.height = '200px';
    container.style.overflow = 'auto';
    Object.defineProperty(container, 'clientHeight', { value: 200, configurable: true });
    document.body.appendChild(container);

    virtualList = new VirtualList({
      container,
      itemHeight: 50,
      overscan: 2,
    });
  });

  afterEach(() => {
    virtualList.destroy();
    document.body.removeChild(container);
  });

  describe('Initialization', () => {
    test('should create inner container', () => {
      expect(container.querySelector('div')).toBeTruthy();
    });

    test('should start with empty items', () => {
      expect(virtualList.items).toEqual([]);
    });
  });

  describe('setItems', () => {
    test('should set items and render', () => {
      virtualList.setItems(['A', 'B', 'C', 'D', 'E']);

      expect(virtualList.items.length).toBe(5);
      expect(virtualList.getTotalHeight()).toBe(250);
    });

    test('should only render visible items plus overscan', () => {
      // 200px height / 50px items = 4 visible items
      // Plus 2 overscan = 6 items max rendered
      virtualList.setItems(Array(100).fill(null).map((_, i) => \`Item \${i}\`));

      const renderedCount = virtualList.getRenderedCount();
      expect(renderedCount).toBeLessThanOrEqual(6 + 2); // 4 visible + 2 overscan each side
    });
  });

  describe('getVisibleRange', () => {
    test('should calculate correct range at top', () => {
      virtualList.setItems(Array(100).fill('item'));

      const range = virtualList.getVisibleRange();

      expect(range.start).toBe(0); // No negative overscan
      expect(range.visibleStart).toBe(0);
      expect(range.visibleEnd).toBe(4); // 200px / 50px = 4 items
    });

    test('should calculate correct range when scrolled', () => {
      virtualList.setItems(Array(100).fill('item'));

      // Scroll down 250px (5 items)
      virtualList.scrollTop = 250;

      const range = virtualList.getVisibleRange();

      expect(range.visibleStart).toBe(5);
      expect(range.start).toBe(3); // 5 - 2 overscan
    });

    test('should not exceed item count', () => {
      virtualList.setItems(Array(10).fill('item'));

      virtualList.scrollTop = 500; // Scroll past all items

      const range = virtualList.getVisibleRange();

      expect(range.end).toBe(9); // Last item index
    });
  });

  describe('Scroll Handling', () => {
    test('should re-render on scroll', () => {
      virtualList.setItems(Array(100).fill(null).map((_, i) => \`Item \${i}\`));

      const renderSpy = jest.spyOn(virtualList, 'render');

      virtualList.handleScroll();

      expect(renderSpy).toHaveBeenCalled();
    });

    test('scrollToIndex should scroll to correct position', () => {
      virtualList.setItems(Array(100).fill('item'));

      virtualList.scrollToIndex(10);

      expect(container.scrollTop).toBe(500); // 10 * 50px
    });

    test('scrollToItem should find and scroll to item', () => {
      virtualList.setItems(['apple', 'banana', 'cherry']);

      const index = virtualList.scrollToItem(item => item === 'banana');

      expect(index).toBe(1);
      expect(container.scrollTop).toBe(50);
    });
  });

  describe('Item Management', () => {
    test('updateItem should update item at index', () => {
      virtualList.setItems(['A', 'B', 'C']);

      virtualList.updateItem(1, 'Updated');

      expect(virtualList.items[1]).toBe('Updated');
    });

    test('addItem should add to end', () => {
      virtualList.setItems(['A', 'B']);

      virtualList.addItem('C');

      expect(virtualList.items.length).toBe(3);
      expect(virtualList.items[2]).toBe('C');
    });

    test('removeItem should remove at index', () => {
      virtualList.setItems(['A', 'B', 'C']);

      virtualList.removeItem(1);

      expect(virtualList.items).toEqual(['A', 'C']);
    });
  });

  describe('Performance', () => {
    test('should render fraction of large list', () => {
      virtualList.setItems(Array(10000).fill('item'));

      const percentage = virtualList.getVisiblePercentage();

      expect(percentage).toBeLessThan(1); // Less than 1% rendered
    });

    test('should handle empty list', () => {
      virtualList.setItems([]);

      expect(virtualList.getVisiblePercentage()).toBe(100);
      expect(virtualList.getRenderedCount()).toBe(0);
    });
  });

  describe('Custom Rendering', () => {
    test('should use custom render function', () => {
      virtualList = new VirtualList({
        container,
        itemHeight: 50,
        onRenderItem: (item, index) => \`<span>\${index}: \${item}</span>\`,
      });

      virtualList.setItems(['A', 'B']);

      const items = container.querySelectorAll('.virtual-item span');
      expect(items[0].textContent).toBe('0: A');
    });
  });

  describe('Cleanup', () => {
    test('destroy should clean up', () => {
      virtualList.setItems(['A', 'B', 'C']);

      virtualList.destroy();

      expect(virtualList.items).toEqual([]);
      expect(container.querySelector('.virtual-item')).toBeNull();
    });
  });
});`,

  testFilename: 'virtualList.test.js',
  testFramework: 'jest',
  expectedTestCount: 16,
  testDependencies: {},

  targetFunctions: [
    {
      name: 'getVisibleRange',
      startLine: 57,
      endLine: 75,
      sabotageIdeas: [
        'Wrong start index calculation (off by one)',
        'Not applying overscan correctly',
        'Using wrong Math function (floor vs ceil)',
        'Not clamping end index to items.length',
      ]
    },
    {
      name: 'render',
      startLine: 80,
      endLine: 100,
      sabotageIdeas: [
        'Wrong top position calculation',
        'Not clearing previous items',
        'Using wrong range boundary (< instead of <=)',
        'Memory leak by not removing old elements',
      ]
    },
    {
      name: 'scrollToIndex',
      startLine: 105,
      endLine: 110,
      sabotageIdeas: [
        'Not checking bounds',
        'Wrong scroll position calculation',
        'Setting scrollTop on wrong element',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the performance bug in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s list is slow and laggy. The virtualization isn't working correctly - either rendering too many items or showing wrong items when scrolling.",
    contextTemplate: `You're a frontend engineer at {{companyName}}, a {{industry}} company.

Your {{systemType}} displays a long list of {{itemType}}, but performance is terrible:
- The page lags when scrolling
- Items jump around or disappear
- Memory usage keeps growing

The virtual list should only render visible items, but the calculation is broken. Fix the windowing logic.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['ListPro', 'ScrollMaster', 'VirtualView', 'FastList', 'RenderFlow']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['activity feed', 'data table', 'file browser', 'chat history', 'product catalog']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['social media', 'enterprise', 'e-commerce', 'productivity', 'developer tools']
      },
      {
        name: 'itemType',
        type: 'custom',
        options: ['posts', 'rows', 'files', 'messages', 'products']
      }
    ]
  },

  skills: ['JavaScript', 'DOM Manipulation', 'Performance', 'Virtualization', 'Scroll Handling'],
  industries: ['Technology', 'Social Media', 'Enterprise', 'E-commerce'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
