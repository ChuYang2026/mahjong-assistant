/**
 * 麻将工具函数
 * 支持癞子规则
 */

import { Tile, TileSuit, TileValue, createTile, getTileShortName } from './types';

/**
 * 解析手牌字符串
 */
export function parseHandString(input: string): Tile[] {
  const tiles: Tile[] = [];
  let index = 0;
  
  const cleanInput = input.replace(/\s+/g, '');
  
  const chineseNumbers: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9,
  };
  
  // 解析中文格式
  const chinesePattern = /([1-9一二三四五六七八九])([万亿条筒])|(中)|红中/g;
  let match;
  
  while ((match = chinesePattern.exec(cleanInput)) !== null) {
    let suit: TileSuit;
    let value: TileValue;
    let isLaizi = false;
    
    if (match[0] === '红中' || match[3] === '中') {
      suit = 'jian';
      value = 1;
      isLaizi = true;
    } else {
      const suitMap: Record<string, TileSuit> = { '万': 'wan', '条': 'tiao', '筒': 'tong' };
      suit = suitMap[match[2]];
      value = (chineseNumbers[match[1]] || parseInt(match[1])) as TileValue;
    }
    
    tiles.push(createTile(suit, value, index++, isLaizi));
  }
  
  return tiles;
}

/**
 * 将手牌转换为显示字符串
 */
export function tilesToDisplayString(tiles: Tile[]): string {
  const sorted = [...tiles].sort((a, b) => {
    const suitOrder = { wan: 0, tiao: 1, tong: 2, jian: 3 };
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
export function getAllTileOptions(): { suit: TileSuit; value: TileValue; name: string; symbol: string; isLaizi?: boolean }[] {
  const options: { suit: TileSuit; value: TileValue; name: string; symbol: string; isLaizi?: boolean }[] = [];
  
  // 万条筒
  const suits: { suit: TileSuit; name: string }[] = [
    { suit: 'wan', name: '万' },
    { suit: 'tiao', name: '条' },
    { suit: 'tong', name: '筒' },
  ];
  
  const numbers = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const symbols: Record<TileSuit, string[]> = {
    wan: ['🀇', '🀈', '🀉', '🀊', '🀋', '🀌', '🀍', '🀎', '🀏'],
    tiao: ['🀐', '🀑', '🀒', '🀓', '🀔', '🀕', '🀖', '🀗', '🀘'],
    tong: ['🀙', '🀚', '🀛', '🀜', '🀝', '🀞', '🀟', '🀠', '🀡'],
    jian: ['🀄'],
  };
  
  for (const { suit, name } of suits) {
    for (let i = 0; i < 9; i++) {
      options.push({
        suit,
        value: (i + 1) as TileValue,
        name: `${numbers[i]}${name}`,
        symbol: symbols[suit][i],
      });
    }
  }
  
  // 红中（癞子）
  options.push({
    suit: 'jian',
    value: 1,
    name: '红中（癞子）',
    symbol: '🀄',
    isLaizi: true,
  });
  
  return options;
}

/**
 * 生成随机手牌（用于测试）
 */
export function generateRandomHand(count: number = 13): Tile[] {
  const allTiles: Tile[] = [];
  let index = 0;
  
  // 万条筒各4张
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      for (let i = 0; i < 4; i++) {
        allTiles.push(createTile(suit, value as TileValue, index++));
      }
    }
  }
  
  // 红中4张（癞子）
  for (let i = 0; i < 4; i++) {
    allTiles.push(createTile('jian', 1 as TileValue, index++, true));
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

/**
 * 识别牌的图像（占位函数，实际需要ML模型）
 * TODO: 集成 TensorFlow.js 或调用云端 API
 */
export async function recognizeTileFromImage(imageUri: string): Promise<Tile | null> {
  // 占位实现，实际需要图像识别
  console.log('Recognizing tile from image:', imageUri);
  return null;
}

/**
 * 批量识别屏幕中的牌
 */
export async function recognizeTilesFromScreen(
  imageUri: string
): Promise<{ tiles: Tile[]; confidence: number }> {
  // 占位实现
  console.log('Recognizing tiles from screen:', imageUri);
  return { tiles: [], confidence: 0 };
}
