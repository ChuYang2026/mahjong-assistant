/**
 * 麻将工具函数
 */

import { Tile, TileSuit, TileValue, createTile, getTileShortName } from './types';

/**
 * 解析手牌字符串
 * 格式示例：
 * - "123m456p789s11222z" (日式 notation)
 * - "万123条456筒789东南西北中发白"
 * - "1万2万3万" (中文格式)
 */
export function parseHandString(input: string): Tile[] {
  const tiles: Tile[] = [];
  let index = 0;
  
  // 移除空格
  const cleanInput = input.replace(/\s+/g, '');
  
  // 中文数字映射
  const chineseNumbers: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9,
  };
  
  // 解析中文格式：1万2万3万 或 一万二万三万
  const chinesePattern = /([1-9一二三四五六七八九])([万亿条筒风])|([东南西北])|([中发白])/g;
  let match;
  
  while ((match = chinesePattern.exec(cleanInput)) !== null) {
    let suit: TileSuit;
    let value: TileValue;
    
    if (match[3]) {
      // 风牌
      suit = 'feng';
      const fengMap: Record<string, TileValue> = { '东': 1, '南': 2, '西': 3, '北': 4 };
      value = fengMap[match[3]];
    } else if (match[4]) {
      // 箭牌
      suit = 'jian';
      const jianMap: Record<string, TileValue> = { '中': 1, '发': 2, '白': 3 };
      value = jianMap[match[4]];
    } else {
      // 万条筒
      const suitMap: Record<string, TileSuit> = { '万': 'wan', '条': 'tiao', '筒': 'tong' };
      suit = suitMap[match[2]];
      value = (chineseNumbers[match[1]] || parseInt(match[1])) as TileValue;
    }
    
    tiles.push(createTile(suit, value, index++));
  }
  
  // 如果中文格式解析失败，尝试数字格式
  if (tiles.length === 0) {
    // 解析数字+花色格式：123m 456p 789s
    const numPattern = /([1-9]+)([mtps])/g;
    const suitMap: Record<string, TileSuit> = {
      'm': 'wan',  // manzu
      'p': 'tong', // pinzu
      's': 'tiao', // souzu
      't': 'tong', // tong (alternate)
    };
    
    while ((match = numPattern.exec(cleanInput)) !== null) {
      const nums = match[1];
      const suit = suitMap[match[2]];
      
      for (const num of nums) {
        const value = parseInt(num) as TileValue;
        if (value >= 1 && value <= 9) {
          tiles.push(createTile(suit, value, index++));
        }
      }
    }
  }
  
  return tiles;
}

/**
 * 将手牌转换为显示字符串
 */
export function tilesToDisplayString(tiles: Tile[]): string {
  const sorted = [...tiles].sort((a, b) => {
    const suitOrder = { wan: 0, tiao: 1, tong: 2, feng: 3, jian: 4 };
    if (suitOrder[a.suit] !== suitOrder[b.suit]) {
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    return a.value - b.value;
  });
  
  return sorted.map(t => getTileShortName(t)).join(' ');
}

/**
 * 获取所有可用牌列表（用于选择器）
 */
export function getAllTileOptions(): { suit: TileSuit; value: TileValue; name: string }[] {
  const options: { suit: TileSuit; value: TileValue; name: string }[] = [];
  
  // 万条筒
  const suits: { suit: TileSuit; name: string }[] = [
    { suit: 'wan', name: '万' },
    { suit: 'tiao', name: '条' },
    { suit: 'tong', name: '筒' },
  ];
  
  const numbers = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  
  for (const { suit, name } of suits) {
    for (let i = 0; i < 9; i++) {
      options.push({
        suit,
        value: (i + 1) as TileValue,
        name: `${numbers[i]}${name}`,
      });
    }
  }
  
  // 风牌
  const fengNames = ['东风', '南风', '西风', '北风'];
  for (let i = 0; i < 4; i++) {
    options.push({
      suit: 'feng',
      value: (i + 1) as TileValue,
      name: fengNames[i],
    });
  }
  
  // 箭牌
  const jianNames = ['红中', '发财', '白板'];
  for (let i = 0; i < 3; i++) {
    options.push({
      suit: 'jian',
      value: (i + 1) as TileValue,
      name: jianNames[i],
    });
  }
  
  return options;
}

/**
 * 生成随机手牌（用于测试）
 */
export function generateRandomHand(count: number = 13): Tile[] {
  const allTiles: Tile[] = [];
  let index = 0;
  
  // 创建一副牌
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      for (let i = 0; i < 4; i++) {
        allTiles.push(createTile(suit, value as TileValue, index++));
      }
    }
  }
  
  // 风牌
  for (let value = 1; value <= 4; value++) {
    for (let i = 0; i < 4; i++) {
      allTiles.push(createTile('feng', value as TileValue, index++));
    }
  }
  
  // 箭牌
  for (let value = 1; value <= 3; value++) {
    for (let i = 0; i < 4; i++) {
      allTiles.push(createTile('jian', value as TileValue, index++));
    }
  }
  
  // 随机抽取
  const hand: Tile[] = [];
  const usedIndices = new Set<number>();
  
  while (hand.length < count && usedIndices.size < allTiles.length) {
    const randomIndex = Math.floor(Math.random() * allTiles.length);
    if (!usedIndices.has(randomIndex)) {
      usedIndices.add(randomIndex);
      hand.push(allTiles[randomIndex]);
    }
  }
  
  return hand;
}
