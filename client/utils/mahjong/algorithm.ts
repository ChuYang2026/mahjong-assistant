/**
 * 麻将核心算法
 * 包含牌型分析、胡牌判断、出牌建议等
 */

import { Tile, TileSuit, TileValue, Meld, PlayerHand, DiscardSuggestion, AIAnalysis } from './types';

// 牌计数器类型
type TileCounter = Record<string, number>;

// 将手牌转换为计数器
export function tilesToCounter(tiles: Tile[]): TileCounter {
  const counter: TileCounter = {};
  for (const tile of tiles) {
    const key = `${tile.suit}-${tile.value}`;
    counter[key] = (counter[key] || 0) + 1;
  }
  return counter;
}

// 从计数器获取牌列表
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
    const suitOrder = { wan: 0, tiao: 1, tong: 2, feng: 3, jian: 4 };
    if (suitOrder[a.suit] !== suitOrder[b.suit]) {
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    return a.value - b.value;
  });
}

// 检查是否可以组成顺子
function canFormSequence(suit: TileSuit, value: TileValue, counter: TileCounter): boolean {
  if (suit === 'feng' || suit === 'jian') return false;
  if (value > 7) return false;
  
  const key1 = `${suit}-${value}`;
  const key2 = `${suit}-${value + 1}`;
  const key3 = `${suit}-${value + 2}`;
  
  return (counter[key1] || 0) >= 1 && 
         (counter[key2] || 0) >= 1 && 
         (counter[key3] || 0) >= 1;
}

// 检查是否可以组成刻子
function canFormTriplet(key: string, counter: TileCounter): boolean {
  return (counter[key] || 0) >= 3;
}

// 移除顺子
function removeSequence(suit: TileSuit, value: TileValue, counter: TileCounter): void {
  const key1 = `${suit}-${value}`;
  const key2 = `${suit}-${value + 1}`;
  const key3 = `${suit}-${value + 2}`;
  counter[key1]--;
  counter[key2]--;
  counter[key3]--;
  if (counter[key1] === 0) delete counter[key1];
  if (counter[key2] === 0) delete counter[key2];
  if (counter[key3] === 0) delete counter[key3];
}

// 移除刻子
function removeTriplet(key: string, counter: TileCounter): void {
  counter[key] -= 3;
  if (counter[key] === 0) delete counter[key];
}

// 移除对子
function removePair(key: string, counter: TileCounter): void {
  counter[key] -= 2;
  if (counter[key] === 0) delete counter[key];
}

// 深拷贝计数器
function cloneCounter(counter: TileCounter): TileCounter {
  return { ...counter };
}

// 检查剩余牌是否可以组成有效的面子（递归）
function canFormValidSets(counter: TileCounter, setsNeeded: number): boolean {
  // 如果需要的面子数为0，成功
  if (setsNeeded === 0) {
    return Object.keys(counter).length === 0;
  }
  
  // 获取第一个有牌的key
  const keys = Object.keys(counter);
  if (keys.length === 0) return setsNeeded === 0;
  
  const firstKey = keys[0];
  const [suit, valueStr] = firstKey.split('-');
  const value = parseInt(valueStr) as TileValue;
  
  // 尝试组成刻子
  if (canFormTriplet(firstKey, counter)) {
    const newCounter = cloneCounter(counter);
    removeTriplet(firstKey, newCounter);
    if (canFormValidSets(newCounter, setsNeeded - 1)) {
      return true;
    }
  }
  
  // 尝试组成顺子（万条筒）
  if (suit !== 'feng' && suit !== 'jian' && value <= 7) {
    if (canFormSequence(suit as TileSuit, value, counter)) {
      const newCounter = cloneCounter(counter);
      removeSequence(suit as TileSuit, value, newCounter);
      if (canFormValidSets(newCounter, setsNeeded - 1)) {
        return true;
      }
    }
  }
  
  return false;
}

// 检查是否可以胡牌（标准胡：4面子1对子）
export function canHu(tiles: Tile[], melds: Meld[] = []): boolean {
  const totalTiles = tiles.length + melds.reduce((sum, m) => sum + m.tiles.length, 0);
  
  // 标准手牌：14张（含吃碰杠）
  // 但吃碰杠后手牌会减少，需要根据实际情况判断
  const meldCount = melds.length;
  const expectedTiles = 14 - meldCount * 3;
  
  if (tiles.length !== expectedTiles && tiles.length !== expectedTiles + 1) {
    return false;
  }
  
  const counter = tilesToCounter(tiles);
  
  // 尝试找出一个对子作为将牌
  for (const [key, count] of Object.entries(counter)) {
    if (count >= 2) {
      const newCounter = cloneCounter(counter);
      removePair(key, newCounter);
      
      // 检查剩余牌是否可以组成4-melds.length个面子
      const setsNeeded = 4 - meldCount;
      if (canFormValidSets(newCounter, setsNeeded)) {
        return true;
      }
    }
  }
  
  return false;
}

// 检查是否听牌
export function isTing(tiles: Tile[], melds: Meld[] = []): { isTing: boolean; waitingTiles: Tile[] } {
  const meldCount = melds.length;
  const expectedTiles = 13 - meldCount * 3;
  
  if (tiles.length !== expectedTiles) {
    return { isTing: false, waitingTiles: [] };
  }
  
  const counter = tilesToCounter(tiles);
  const waitingTiles: Tile[] = [];
  
  // 尝试添加每一张牌，看是否能胡
  const allSuits: TileSuit[] = ['wan', 'tiao', 'tong', 'feng', 'jian'];
  const maxValues: Record<TileSuit, number> = { wan: 9, tiao: 9, tong: 9, feng: 4, jian: 3 };
  
  for (const suit of allSuits) {
    for (let value = 1; value <= maxValues[suit]; value++) {
      const key = `${suit}-${value}`;
      // 检查这张牌是否还能出现（最多4张）
      if ((counter[key] || 0) < 4) {
        // 添加这张牌
        const testTiles = [...tiles, { suit, value: value as TileValue, id: `test-${key}` }];
        if (canHu(testTiles, melds)) {
          waitingTiles.push({ suit, value: value as TileValue, id: key });
        }
      }
    }
  }
  
  return {
    isTing: waitingTiles.length > 0,
    waitingTiles,
  };
}

// 计算出牌建议
export function calculateDiscardSuggestions(tiles: Tile[], melds: Meld[] = []): DiscardSuggestion[] {
  const suggestions: DiscardSuggestion[] = [];
  const counter = tilesToCounter(tiles);
  
  for (const tile of tiles) {
    const key = `${tile.suit}-${tile.value}`;
    
    // 移除这张牌后的手牌
    const remainingTiles = tiles.filter(t => t.id !== tile.id);
    
    // 检查是否听牌
    const tingResult = isTing(remainingTiles, melds);
    
    // 计算分数
    let score = 0;
    let reason = '';
    
    if (tingResult.isTing) {
      score = 90 + tingResult.waitingTiles.length * 2;
      reason = `打出后听牌，听${tingResult.waitingTiles.length}张`;
    } else {
      // 根据牌的价值计算分数
      // 孤张牌优先打
      const count = counter[key] || 0;
      
      if (count === 1) {
        // 孤张
        if (tile.suit === 'feng' || tile.suit === 'jian') {
          score = 50;
          reason = '孤张风牌/箭牌，可以打出';
        } else {
          // 边张或中张
          if (tile.value === 1 || tile.value === 9) {
            score = 60;
            reason = '孤张边张，可以打出';
          } else {
            score = 40;
            reason = '孤张中张，保留观察';
          }
        }
      } else if (count === 2) {
        score = 30;
        reason = '有对子，谨慎打出';
      } else if (count >= 3) {
        score = 10;
        reason = '有刻子，不建议打出';
      }
    }
    
    suggestions.push({
      tile,
      score,
      reason,
      huProbability: tingResult.isTing ? tingResult.waitingTiles.length / 20 : 0,
      waitingTiles: tingResult.waitingTiles,
    });
  }
  
  // 按分数排序
  return suggestions.sort((a, b) => b.score - a.score);
}

// AI分析手牌
export function analyzeHand(tiles: Tile[], melds: Meld[] = []): AIAnalysis {
  const canHuResult = canHu(tiles, melds);
  const tingResult = isTing(tiles.filter((_, i, arr) => i < arr.length - (canHuResult ? 0 : 0)), melds);
  const suggestions = calculateDiscardSuggestions(tiles, melds);
  
  let analysis = '';
  
  if (canHuResult) {
    analysis = '当前可以胡牌！';
  } else if (tingResult.isTing) {
    analysis = `当前听牌，听 ${tingResult.waitingTiles.map(t => `${t.suit}-${t.value}`).join(', ')}`;
  } else {
    analysis = '当前未听牌，建议打出孤张或边张，保留有搭子的牌';
  }
  
  return {
    suggestions: suggestions.slice(0, 5), // 只返回前5个建议
    isTing: tingResult.isTing,
    isHu: canHuResult,
    tingTiles: tingResult.waitingTiles,
    huProbability: tingResult.isTing ? tingResult.waitingTiles.length / 20 : 0,
    analysis,
  };
}

// 计算向听数（距离听牌还差几步）
export function calculateShanten(tiles: Tile[], melds: Meld[] = []): number {
  // 简化版向听数计算
  // 0 = 听牌，1 = 一向听，以此类推
  
  const counter = tilesToCounter(tiles);
  const meldCount = melds.length;
  
  // 统计各种牌型
  let pairs = 0;
  let triplets = 0;
  const sequences = 0;
  const incompleteMelds = 0; // 搭子（两张相连或相同）
  
  const tilesList = counterToTiles(counter);
  
  for (const t of tilesList) {
    const key = `${t.suit}-${t.value}`;
    
    if (t.count >= 3) {
      triplets++;
      counter[key] = t.count - 3;
    }
    if (counter[key] >= 2) {
      pairs++;
      counter[key] -= 2;
    }
  }
  
  // 简化计算：向听数 = 8 - 2*面子数 - 1*搭子数 - 1*对子数
  const totalMelds = meldCount + triplets + sequences;
  const shanten = 8 - totalMelds * 2 - incompleteMelds - Math.min(pairs, 1);
  
  return Math.max(0, shanten);
}
