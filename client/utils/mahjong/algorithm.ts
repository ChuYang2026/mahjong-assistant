/**
 * 麻将核心算法
 * 支持癞子（红中）规则
 * - 红中可以作为任何牌使用
 * - 计算最优出牌建议
 */

import { Tile, TileSuit, TileValue, Meld, DiscardSuggestion, AIAnalysis } from './types';

// 牌计数器类型
type TileCounter = Record<string, number>;

// 将手牌转换为计数器
export function tilesToCounter(tiles: Tile[]): { counter: TileCounter; laiziCount: number } {
  const counter: TileCounter = {};
  let laiziCount = 0;
  
  for (const tile of tiles) {
    if (tile.suit === 'jian') {
      laiziCount++;
    } else {
      const key = `${tile.suit}-${tile.value}`;
      counter[key] = (counter[key] || 0) + 1;
    }
  }
  
  return { counter, laiziCount };
}

// 从计数器获取牌列表
export function counterToTiles(counter: TileCounter): { suit: TileSuit; value: TileValue; count: number }[] {
  const tiles: { suit: TileSuit; value: TileValue; count: number }[] = [];
  for (const [key, count] of Object.entries(counter)) {
    const [suit, valueStr] = key.split('-');
    const suitOrder: Record<string, number> = { wan: 0, tiao: 1, tong: 2 };
    tiles.push({
      suit: suit as TileSuit,
      value: parseInt(valueStr) as TileValue,
      count,
    });
  }
  return tiles.sort((a, b) => {
    const suitOrder: Record<string, number> = { wan: 0, tiao: 1, tong: 2 };
    if (suitOrder[a.suit] !== suitOrder[b.suit]) {
      return (suitOrder[a.suit] || 0) - (suitOrder[b.suit] || 0);
    }
    return a.value - b.value;
  });
}

// 深拷贝计数器
function cloneCounter(counter: TileCounter): TileCounter {
  return { ...counter };
}

// 检查是否可以组成顺子（使用癞子）
function canFormSequenceWithLaizi(
  suit: TileSuit, 
  value: TileValue, 
  counter: TileCounter, 
  laiziAvailable: number
): { canForm: boolean; laiziUsed: number } {
  if (suit === 'jian') return { canForm: false, laiziUsed: 0 };
  if (value > 7) return { canForm: false, laiziUsed: 0 };
  
  const key1 = `${suit}-${value}`;
  const key2 = `${suit}-${value + 1}`;
  const key3 = `${suit}-${value + 2}`;
  
  const count1 = counter[key1] || 0;
  const count2 = counter[key2] || 0;
  const count3 = counter[key3] || 0;
  
  // 计算需要多少癞子
  let laiziNeeded = 0;
  if (count1 < 1) laiziNeeded++;
  if (count2 < 1) laiziNeeded++;
  if (count3 < 1) laiziNeeded++;
  
  if (laiziNeeded <= laiziAvailable) {
    return { canForm: true, laiziUsed: laiziNeeded };
  }
  
  return { canForm: false, laiziUsed: 0 };
}

// 检查是否可以组成刻子（使用癞子）
function canFormTripletWithLaizi(
  key: string, 
  counter: TileCounter, 
  laiziAvailable: number
): { canForm: boolean; laiziUsed: number } {
  const count = counter[key] || 0;
  const laiziNeeded = Math.max(0, 3 - count);
  
  if (laiziNeeded <= laiziAvailable) {
    return { canForm: true, laiziUsed: laiziNeeded };
  }
  
  return { canForm: false, laiziUsed: 0 };
}

// 移除顺子
function removeSequence(suit: TileSuit, value: TileValue, counter: TileCounter): void {
  const key1 = `${suit}-${value}`;
  const key2 = `${suit}-${value + 1}`;
  const key3 = `${suit}-${value + 2}`;
  
  if (counter[key1] > 0) counter[key1]--;
  if (counter[key2] > 0) counter[key2]--;
  if (counter[key3] > 0) counter[key3]--;
  
  if (counter[key1] === 0) delete counter[key1];
  if (counter[key2] === 0) delete counter[key2];
  if (counter[key3] === 0) delete counter[key3];
}

// 移除刻子
function removeTriplet(key: string, counter: TileCounter): void {
  counter[key] -= 3;
  if (counter[key] <= 0) delete counter[key];
}

// 移除对子
function removePair(key: string, counter: TileCounter): void {
  counter[key] -= 2;
  if (counter[key] <= 0) delete counter[key];
}

// 检查剩余牌是否可以组成有效的面子（递归，支持癞子）
function canFormValidSets(
  counter: TileCounter, 
  setsNeeded: number, 
  laiziAvailable: number
): { canForm: boolean; laiziUsed: number } {
  // 如果需要的面子数为0，检查是否还有剩余牌
  if (setsNeeded === 0) {
    const remaining = Object.values(counter).reduce((sum, c) => sum + c, 0);
    // 剩余牌必须能被3整除（或者全是癞子）
    return { canForm: remaining === 0, laiziUsed: 0 };
  }
  
  const keys = Object.keys(counter);
  if (keys.length === 0) {
    // 没有普通牌了，检查癞子是否足够
    return { canForm: setsNeeded * 3 <= laiziAvailable, laiziUsed: setsNeeded * 3 };
  }
  
  const firstKey = keys[0];
  const [suit, valueStr] = firstKey.split('-');
  const value = parseInt(valueStr) as TileValue;
  const count = counter[firstKey];
  
  // 尝试组成刻子（含癞子）
  const tripletResult = canFormTripletWithLaizi(firstKey, counter, laiziAvailable);
  if (tripletResult.canForm) {
    const newCounter = cloneCounter(counter);
    removeTriplet(firstKey, newCounter);
    const result = canFormValidSets(newCounter, setsNeeded - 1, laiziAvailable - tripletResult.laiziUsed);
    if (result.canForm) {
      return { canForm: true, laiziUsed: tripletResult.laiziUsed + result.laiziUsed };
    }
  }
  
  // 如果有2张，尝试作为对子（后面会用癞子补）
  if (count >= 2 && laiziAvailable >= 1) {
    const newCounter = cloneCounter(counter);
    removePair(firstKey, newCounter);
    // 用1个癞子补成刻子
    const result = canFormValidSets(newCounter, setsNeeded - 1, laiziAvailable - 1);
    if (result.canForm) {
      return { canForm: true, laiziUsed: 1 + result.laiziUsed };
    }
  }
  
  // 尝试组成顺子（万条筒，含癞子）
  if (suit !== 'jian' && value <= 7) {
    const seqResult = canFormSequenceWithLaizi(suit as TileSuit, value, counter, laiziAvailable);
    if (seqResult.canForm) {
      const newCounter = cloneCounter(counter);
      removeSequence(suit as TileSuit, value, newCounter);
      const result = canFormValidSets(newCounter, setsNeeded - 1, laiziAvailable - seqResult.laiziUsed);
      if (result.canForm) {
        return { canForm: true, laiziUsed: seqResult.laiziUsed + result.laiziUsed };
      }
    }
  }
  
  return { canForm: false, laiziUsed: 0 };
}

// 检查是否可以胡牌（标准胡：4面子1对子，支持癞子）
export function canHu(tiles: Tile[], melds: Meld[] = []): { canHu: boolean; laiziUsed: number } {
  const meldCount = melds.length;
  const expectedTiles = 13 - meldCount * 3; // 吃碰杠后手牌数
  
  // 14张时检查是否可以胡
  const { counter, laiziCount } = tilesToCounter(tiles);
  const totalTiles = Object.values(counter).reduce((sum, c) => sum + c, 0) + laiziCount;
  
  if (totalTiles !== expectedTiles && totalTiles !== expectedTiles + 1) {
    return { canHu: false, laiziUsed: 0 };
  }
  
  // 尝试找出一个对子作为将牌
  const keys = Object.keys(counter);
  
  // 使用癞子作为对子
  if (laiziCount >= 2) {
    const setsNeeded = 4 - meldCount;
    const result = canFormValidSets(counter, setsNeeded, laiziCount - 2);
    if (result.canForm) {
      return { canHu: true, laiziUsed: 2 + result.laiziUsed };
    }
  }
  
  // 使用普通牌作为对子
  for (const [key, count] of Object.entries(counter)) {
    if (count >= 2) {
      const newCounter = cloneCounter(counter);
      removePair(key, newCounter);
      const setsNeeded = 4 - meldCount;
      const result = canFormValidSets(newCounter, setsNeeded, laiziCount);
      if (result.canForm) {
        return { canHu: true, laiziUsed: result.laiziUsed };
      }
    }
  }
  
  // 使用1张癞子 + 1张普通牌作为对子
  if (laiziCount >= 1) {
    for (const [key, count] of Object.entries(counter)) {
      if (count >= 1) {
        const newCounter = cloneCounter(counter);
        newCounter[key]--;
        if (newCounter[key] === 0) delete newCounter[key];
        const setsNeeded = 4 - meldCount;
        const result = canFormValidSets(newCounter, setsNeeded, laiziCount - 1);
        if (result.canForm) {
          return { canHu: true, laiziUsed: 1 + result.laiziUsed };
        }
      }
    }
  }
  
  return { canHu: false, laiziUsed: 0 };
}

// 检查是否听牌
export function isTing(
  tiles: Tile[], 
  melds: Meld[] = []
): { isTing: boolean; waitingTiles: Tile[]; laiziUsed: number } {
  const meldCount = melds.length;
  const expectedTiles = 13 - meldCount * 3;
  const { counter, laiziCount } = tilesToCounter(tiles);
  const totalTiles = Object.values(counter).reduce((sum, c) => sum + c, 0) + laiziCount;
  
  if (totalTiles !== expectedTiles) {
    return { isTing: false, waitingTiles: [], laiziUsed: 0 };
  }
  
  const waitingTiles: Tile[] = [];
  let minLaiziUsed = 0;
  
  // 尝试添加每一张牌，看是否能胡
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      const key = `${suit}-${value}`;
      // 检查这张牌是否还能出现（最多4张）
      if ((counter[key] || 0) < 4) {
        // 添加这张牌
        const testTiles = [...tiles, { suit, value: value as TileValue, id: `test-${key}` }];
        const result = canHu(testTiles, melds);
        if (result.canHu) {
          waitingTiles.push({ suit, value: value as TileValue, id: key });
          if (minLaiziUsed === 0 || result.laiziUsed < minLaiziUsed) {
            minLaiziUsed = result.laiziUsed;
          }
        }
      }
    }
  }
  
  // 也检查红中（如果癞子还不够4张）
  if (laiziCount < 4) {
    const testTiles = [...tiles, { suit: 'jian' as TileSuit, value: 1 as TileValue, id: `test-jian-${Date.now()}`, isLaizi: true }];
    const result = canHu(testTiles, melds);
    if (result.canHu) {
      waitingTiles.push({ suit: 'jian', value: 1 as TileValue, id: `jian-wait-${Date.now()}`, isLaizi: true });
    }
  }
  
  return {
    isTing: waitingTiles.length > 0,
    waitingTiles,
    laiziUsed: minLaiziUsed,
  };
}

// 计算出牌建议
export function calculateDiscardSuggestions(
  tiles: Tile[], 
  melds: Meld[] = []
): DiscardSuggestion[] {
  const suggestions: DiscardSuggestion[] = [];
  const { counter: originalCounter, laiziCount } = tilesToCounter(tiles);
  
  for (const tile of tiles) {
    // 如果是癞子，跳过单独分析
    if (tile.suit === 'jian') continue;
    
    const key = `${tile.suit}-${tile.value}`;
    
    // 移除这张牌后的手牌
    const remainingTiles = tiles.filter(t => t.id !== tile.id);
    
    // 检查是否听牌
    const tingResult = isTing(remainingTiles, melds);
    
    // 计算分数
    let score = 0;
    let reason = '';
    
    const count = originalCounter[key] || 0;
    
    if (tingResult.isTing) {
      score = 95 + tingResult.waitingTiles.length;
      reason = `打出后听牌，听${tingResult.waitingTiles.length}张`;
      if (tingResult.laiziUsed > 0) {
        reason += `，用${tingResult.laiziUsed}个癞子`;
      }
    } else {
      // 孤张牌优先打
      if (count === 1) {
        // 边张
        if (tile.value === 1 || tile.value === 9) {
          score = 70;
          reason = '孤张边张，可以打出';
        } else if (tile.value === 2 || tile.value === 8) {
          score = 60;
          reason = '孤张次边张，可以打出';
        } else {
          score = 50;
          reason = '孤张中张，建议保留';
        }
      } else if (count === 2) {
        score = 30;
        reason = '有对子，谨慎打出';
      } else if (count >= 3) {
        score = 10;
        reason = '有刻子，不建议打出';
      }
      
      // 有癞子时，提高保留分数
      if (laiziCount > 0) {
        score = Math.max(0, score - 10);
        reason += `（有${laiziCount}个癞子可用）`;
      }
    }
    
    suggestions.push({
      tile,
      score,
      reason,
      huProbability: tingResult.isTing ? tingResult.waitingTiles.length / 27 : 0,
      waitingTiles: tingResult.waitingTiles,
      isLaiziUsed: tingResult.laiziUsed > 0,
    });
  }
  
  // 如果有癞子，添加癞子使用建议
  if (laiziCount > 0) {
    // 按分数排序
    suggestions.sort((a, b) => b.score - a.score);
  }
  
  return suggestions;
}

// AI分析手牌
export function analyzeHand(tiles: Tile[], melds: Meld[] = []): AIAnalysis {
  const { laiziCount } = tilesToCounter(tiles);
  const canHuResult = canHu(tiles, melds);
  const tingResult = isTing(tiles.filter((_, i, arr) => i < arr.length), melds);
  const suggestions = calculateDiscardSuggestions(tiles, melds);
  
  let analysis = '';
  
  if (canHuResult.canHu) {
    analysis = `可以胡牌！使用了${canHuResult.laiziUsed}个癞子`;
  } else if (tingResult.isTing) {
    analysis = `听牌中，听${tingResult.waitingTiles.length}张`;
    if (tingResult.laiziUsed > 0) {
      analysis += `，用${tingResult.laiziUsed}个癞子`;
    }
  } else {
    analysis = `未听牌，有${laiziCount}个癞子可用`;
    if (suggestions.length > 0) {
      analysis += `，建议打${suggestions[0].tile.suit === 'jian' ? '红中' : suggestions[0].tile.value + suggestions[0].tile.suit}`;
    }
  }
  
  return {
    suggestions: suggestions.slice(0, 5),
    isTing: tingResult.isTing,
    isHu: canHuResult.canHu,
    tingTiles: tingResult.waitingTiles,
    huProbability: tingResult.isTing ? tingResult.waitingTiles.length / 27 : 0,
    analysis,
    laiziCount,
  };
}
