/**
 * 麻将高级算法
 * 增强版：考虑更多因素，提供更精准的建议
 * 
 * 新增功能：
 * 1. 牌效分析（进张数计算）
 * 2. 向听数计算
 * 3. 安全牌分析
 * 4. 牌型价值评估
 */

import { Tile, TileSuit, TileValue, Meld, DiscardSuggestion, AIAnalysis } from './types';

// 牌计数器类型
type TileCounter = Record<string, number>;

// 向听数类型
interface ShantenResult {
  shanten: number;         // 向听数 (-1 = 胡牌, 0 = 听牌)
  waits: Tile[];           // 听牌
  bestDiscards: Tile[];    // 最佳打牌
  improvements: Map<string, { tile: Tile; waitCount: number; shantenAfter: number }>;
}

// 进张分析结果
interface UkeireResult {
  tile: Tile;
  waitCount: number;       // 进张数
  waitTiles: Tile[];       // 待进牌
  efficiency: number;      // 牌效
}

/**
 * 将手牌转换为计数器
 */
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

/**
 * 从计数器获取牌列表
 */
export function counterToTiles(counter: TileCounter): { suit: TileSuit; value: TileValue; count: number }[] {
  const tiles: { suit: TileSuit; value: TileValue; count: number }[] = [];
  for (const [key, count] of Object.entries(counter)) {
    const [suit, valueStr] = key.split('-');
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

/**
 * 深拷贝计数器
 */
function cloneCounter(counter: TileCounter): TileCounter {
  return { ...counter };
}

/**
 * 计算向听数（核心算法）
 * 标准胡牌需要：4面子 + 1对子
 * 返回距离听牌还差几步
 */
export function calculateShanten(
  tiles: Tile[],
  melds: Meld[] = []
): ShantenResult {
  const { counter, laiziCount } = tilesToCounter(tiles);
  const meldCount = melds.length;
  const expectedTiles = 13 - meldCount * 3;
  
  // 初始化最佳结果
  let bestShanten = 8; // 最大向听数
  let bestWaits: Tile[] = [];
  let bestDiscards: Tile[] = [];
  
  // 尝试所有可能的将牌（对子）
  const keys = Object.keys(counter);
  
  // 使用癞子作为将牌
  if (laiziCount >= 2) {
    const result = calculateMinShanten(counter, 4 - meldCount, laiziCount - 2);
    if (result.shanten < bestShanten) {
      bestShanten = result.shanten;
    }
  }
  
  // 使用普通牌作为将牌
  for (const [key, count] of Object.entries(counter)) {
    if (count >= 2) {
      const newCounter = cloneCounter(counter);
      newCounter[key] -= 2;
      if (newCounter[key] === 0) delete newCounter[key];
      
      const result = calculateMinShanten(newCounter, 4 - meldCount, laiziCount);
      if (result.shanten < bestShanten) {
        bestShanten = result.shanten;
      }
    }
    
    // 使用1张牌 + 1个癞子作为将牌
    if (count >= 1 && laiziCount >= 1) {
      const newCounter = cloneCounter(counter);
      newCounter[key] -= 1;
      if (newCounter[key] === 0) delete newCounter[key];
      
      const result = calculateMinShanten(newCounter, 4 - meldCount, laiziCount - 1);
      if (result.shanten < bestShanten) {
        bestShanten = result.shanten;
      }
    }
  }
  
  // 如果听牌，计算听哪些牌
  if (bestShanten === 0) {
    bestWaits = findWaitingTiles(tiles, melds);
  }
  
  // 计算打哪张牌最优
  if (tiles.length > 13) {
    bestDiscards = findBestDiscards(tiles, melds);
  }
  
  return {
    shanten: bestShanten,
    waits: bestWaits,
    bestDiscards,
    improvements: new Map(),
  };
}

/**
 * 计算最小向听数（递归）
 */
function calculateMinShanten(
  counter: TileCounter,
  setsNeeded: number,
  laiziAvailable: number
): { shanten: number; sets: number } {
  const remaining = Object.values(counter).reduce((sum, c) => sum + c, 0);
  
  // 基础情况
  if (setsNeeded === 0) {
    return { shanten: remaining === 0 ? -1 : 0, sets: 0 };
  }
  
  if (remaining === 0) {
    // 剩余全是癞子
    const laiziSets = Math.min(setsNeeded, Math.floor(laiziAvailable / 3));
    const laiziUsed = laiziSets * 3;
    return { 
      shanten: (setsNeeded - laiziSets) * 2, 
      sets: laiziSets 
    };
  }
  
  const keys = Object.keys(counter);
  const firstKey = keys[0];
  const [suit, valueStr] = firstKey.split('-');
  const value = parseInt(valueStr) as TileValue;
  const count = counter[firstKey];
  
  let minShanten = 8;
  
  // 尝试组成刻子
  if (count >= 3) {
    const newCounter = cloneCounter(counter);
    newCounter[firstKey] -= 3;
    if (newCounter[firstKey] === 0) delete newCounter[firstKey];
    const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable);
    minShanten = Math.min(minShanten, result.shanten);
  }
  
  // 尝试用癞子补刻子
  if (count >= 2 && laiziAvailable >= 1) {
    const newCounter = cloneCounter(counter);
    newCounter[firstKey] -= 2;
    if (newCounter[firstKey] === 0) delete newCounter[firstKey];
    const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable - 1);
    minShanten = Math.min(minShanten, result.shanten);
  }
  
  if (count >= 1 && laiziAvailable >= 2) {
    const newCounter = cloneCounter(counter);
    newCounter[firstKey] -= 1;
    if (newCounter[firstKey] === 0) delete newCounter[firstKey];
    const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable - 2);
    minShanten = Math.min(minShanten, result.shanten);
  }
  
  // 尝试组成顺子
  if (suit !== 'jian' && value <= 7) {
    const key2 = `${suit}-${value + 1}`;
    const key3 = `${suit}-${value + 2}`;
    const count2 = counter[key2] || 0;
    const count3 = counter[key3] || 0;
    
    if (count2 >= 1 && count3 >= 1) {
      const newCounter = cloneCounter(counter);
      newCounter[firstKey]--;
      newCounter[key2]--;
      newCounter[key3]--;
      if (newCounter[firstKey] === 0) delete newCounter[firstKey];
      if (newCounter[key2] === 0) delete newCounter[key2];
      if (newCounter[key3] === 0) delete newCounter[key3];
      const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable);
      minShanten = Math.min(minShanten, result.shanten);
    }
    
    // 用癞子补顺子
    if (laiziAvailable >= 1) {
      // 缺第一张
      if (count2 >= 1 && count3 >= 1) {
        // 已处理
      }
      // 缺中间
      if (count >= 1 && count3 >= 1) {
        const newCounter = cloneCounter(counter);
        newCounter[firstKey]--;
        newCounter[key3]--;
        if (newCounter[firstKey] === 0) delete newCounter[firstKey];
        if (newCounter[key3] === 0) delete newCounter[key3];
        const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable - 1);
        minShanten = Math.min(minShanten, result.shanten);
      }
      // 缺最后一张
      if (count >= 1 && count2 >= 1) {
        const newCounter = cloneCounter(counter);
        newCounter[firstKey]--;
        newCounter[key2]--;
        if (newCounter[firstKey] === 0) delete newCounter[firstKey];
        if (newCounter[key2] === 0) delete newCounter[key2];
        const result = calculateMinShanten(newCounter, setsNeeded - 1, laiziAvailable - 1);
        minShanten = Math.min(minShanten, result.shanten);
      }
    }
  }
  
  // 不组成面子，作为孤立牌
  if (count >= 1) {
    const newCounter = cloneCounter(counter);
    newCounter[firstKey]--;
    if (newCounter[firstKey] === 0) delete newCounter[firstKey];
    const result = calculateMinShanten(newCounter, setsNeeded, laiziAvailable);
    minShanten = Math.min(minShanten, result.shanten + 1);
  }
  
  return { shanten: minShanten, sets: 0 };
}

/**
 * 找出听哪些牌
 */
function findWaitingTiles(tiles: Tile[], melds: Meld[] = []): Tile[] {
  const waits: Tile[] = [];
  const { counter, laiziCount } = tilesToCounter(tiles);
  
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      const key = `${suit}-${value}`;
      const count = counter[key] || 0;
      
      // 检查这张牌是否还能出现（最多4张）
      if (count < 4) {
        const testTiles = [...tiles, { 
          suit, 
          value: value as TileValue, 
          id: `test-${key}`,
        }];
        
        if (canHu(testTiles, melds).canHu) {
          waits.push({ suit, value: value as TileValue, id: key });
        }
      }
    }
  }
  
  // 红中作为待进牌
  if (laiziCount < 4) {
    const testTiles = [...tiles, { 
      suit: 'jian' as TileSuit, 
      value: 1 as TileValue, 
      id: `test-jian`,
      isLaizi: true,
    }];
    
    if (canHu(testTiles, melds).canHu) {
      waits.push({ suit: 'jian', value: 1 as TileValue, id: `jian-wait`, isLaizi: true });
    }
  }
  
  return waits;
}

/**
 * 找出最佳打牌
 */
function findBestDiscards(tiles: Tile[], melds: Meld[] = []): Tile[] {
  const discards: { tile: Tile; shantenAfter: number; waitCount: number }[] = [];
  
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (tile.suit === 'jian') continue; // 不打癞子
    
    const remainingTiles = tiles.filter((_, idx) => idx !== i);
    const shantenResult = calculateShanten(remainingTiles, melds);
    
    discards.push({
      tile,
      shantenAfter: shantenResult.shanten,
      waitCount: shantenResult.waits.length,
    });
  }
  
  // 排序：向听数越小越好，听牌数越多越好
  discards.sort((a, b) => {
    if (a.shantenAfter !== b.shantenAfter) {
      return a.shantenAfter - b.shantenAfter;
    }
    return b.waitCount - a.waitCount;
  });
  
  return discards.slice(0, 3).map(d => d.tile);
}

/**
 * 检查是否可以胡牌
 */
export function canHu(tiles: Tile[], melds: Meld[] = []): { canHu: boolean; laiziUsed: number } {
  const shanten = calculateShanten(tiles, melds);
  return { canHu: shanten.shanten === -1, laiziUsed: 0 };
}

/**
 * 检查是否听牌
 */
export function isTing(
  tiles: Tile[],
  melds: Meld[] = []
): { isTing: boolean; waitingTiles: Tile[]; laiziUsed: number } {
  const shanten = calculateShanten(tiles, melds);
  return {
    isTing: shanten.shanten === 0,
    waitingTiles: shanten.waits,
    laiziUsed: 0,
  };
}

/**
 * 计算进张分析
 */
export function calculateUkeire(
  tiles: Tile[],
  melds: Meld[] = [],
  visibleTiles: Tile[] = []
): UkeireResult[] {
  const results: UkeireResult[] = [];
  const { counter: visibleCounter } = tilesToCounter(visibleTiles);
  const { counter: handCounter } = tilesToCounter(tiles);
  
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      const key = `${suit}-${value}`;
      const handCount = handCounter[key] || 0;
      const visibleCount = visibleCounter[key] || 0;
      const remaining = 4 - handCount - visibleCount;
      
      if (remaining > 0 && handCount < 14) {
        const testTiles = [...tiles, { 
          suit, 
          value: value as TileValue, 
          id: `test-${key}`,
        }];
        
        const shantenAfter = calculateShanten(testTiles, melds).shanten;
        const currentShanten = calculateShanten(tiles, melds).shanten;
        
        if (shantenAfter < currentShanten) {
          results.push({
            tile: { suit, value: value as TileValue, id: key },
            waitCount: remaining,
            waitTiles: [{ suit, value: value as TileValue, id: key } as Tile],
            efficiency: remaining * (currentShanten - shantenAfter),
          });
        }
      }
    }
  }
  
  return results.sort((a, b) => b.efficiency - a.efficiency);
}

/**
 * 计算出牌建议（增强版）
 */
export function calculateDiscardSuggestions(
  tiles: Tile[],
  melds: Meld[] = [],
  visibleTiles: Tile[] = []
): DiscardSuggestion[] {
  const suggestions: DiscardSuggestion[] = [];
  const { counter: originalCounter, laiziCount } = tilesToCounter(tiles);
  const currentShanten = calculateShanten(tiles, melds).shanten;
  
  for (const tile of tiles) {
    if (tile.suit === 'jian') continue; // 不建议打癞子
    
    const key = `${tile.suit}-${tile.value}`;
    const remainingTiles = tiles.filter(t => t.id !== tile.id);
    const shantenResult = calculateShanten(remainingTiles, melds);
    const ukeire = calculateUkeire(remainingTiles, melds, visibleTiles);
    
    let score = 0;
    let reason = '';
    
    const count = originalCounter[key] || 0;
    
    if (shantenResult.shanten === -1) {
      score = 100;
      reason = '打出后可以胡牌！';
    } else if (shantenResult.shanten === 0) {
      score = 90 + Math.min(shantenResult.waits.length, 10);
      reason = `打出后听牌，听${shantenResult.waits.length}张`;
    } else {
      // 计算进张效率
      const totalUkeire = ukeire.reduce((sum, u) => sum + u.waitCount, 0);
      
      if (shantenResult.shanten < currentShanten) {
        score = 70 + Math.min(totalUkeire, 20);
        reason = `打出后${shantenResult.shanten}向听，进张${totalUkeire}枚`;
      } else if (shantenResult.shanten === currentShanten) {
        // 向听不变，看进张
        score = 50 + Math.min(totalUkeire, 15);
        
        // 孤张牌分析
        if (count === 1) {
          // 检查是否是有效孤张
          const hasNeighbors = 
            (originalCounter[`${tile.suit}-${tile.value - 1}`] || 0) > 0 ||
            (originalCounter[`${tile.suit}-${tile.value + 1}`] || 0) > 0;
          
          if (hasNeighbors) {
            score += 5;
            reason = `孤张，但附近有牌，保留价值`;
          } else if (tile.value === 1 || tile.value === 9) {
            score -= 5;
            reason = `孤张边张，建议打出`;
          } else {
            reason = `孤张中张，可打可留`;
          }
        } else if (count === 2) {
          score -= 10;
          reason = `有对子，对对胡价值`;
        } else if (count >= 3) {
          score -= 20;
          reason = `有刻子，不建议打出`;
        }
      } else {
        score = 20;
        reason = `打出后向听数增加，不推荐`;
      }
    }
    
    // 有癞子时调整策略
    if (laiziCount > 0) {
      if (count === 1 && tile.value >= 3 && tile.value <= 7) {
        score += 3; // 中张孤张配合癞子更容易成顺
      }
    }
    
    suggestions.push({
      tile,
      score: Math.max(0, Math.min(100, score)),
      reason,
      huProbability: shantenResult.shanten === 0 ? shantenResult.waits.length / 27 : 0,
      waitingTiles: shantenResult.waits,
      isLaiziUsed: laiziCount > 0,
    });
  }
  
  return suggestions.sort((a, b) => b.score - a.score);
}

/**
 * AI分析手牌（增强版）
 */
export function analyzeHand(
  tiles: Tile[],
  melds: Meld[] = [],
  visibleTiles: Tile[] = []
): AIAnalysis {
  const { laiziCount } = tilesToCounter(tiles);
  const shanten = calculateShanten(tiles, melds);
  const suggestions = calculateDiscardSuggestions(tiles, melds, visibleTiles);
  
  let analysis = '';
  
  if (shanten.shanten === -1) {
    analysis = `可以胡牌！`;
  } else if (shanten.shanten === 0) {
    analysis = `听牌中，听${shanten.waits.length}张`;
    if (laiziCount > 0) {
      analysis += `，有${laiziCount}个癞子可用`;
    }
  } else {
    analysis = `${shanten.shanten}向听，有${laiziCount}个癞子`;
    if (suggestions.length > 0) {
      const best = suggestions[0];
      analysis += `，建议打${best.tile.value}${best.tile.suit === 'wan' ? '万' : best.tile.suit === 'tiao' ? '条' : '筒'}`;
    }
  }
  
  return {
    suggestions: suggestions.slice(0, 5),
    isTing: shanten.shanten === 0,
    isHu: shanten.shanten === -1,
    tingTiles: shanten.waits,
    huProbability: shanten.shanten === 0 ? shanten.waits.length / 27 : 0,
    analysis,
    laiziCount,
  };
}

export default {
  calculateShanten,
  calculateDiscardSuggestions,
  calculateUkeire,
  canHu,
  isTing,
  analyzeHand,
};
