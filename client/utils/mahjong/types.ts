/**
 * 麻将牌类型定义
 * 支持四川麻将、国标麻将等规则
 */

// 牌的花色
export type TileSuit = 'wan' | 'tiao' | 'tong' | 'feng' | 'jian';

// 牌的数值（1-9表示万条筒，1-4表示风牌东南西北，1-3表示箭牌中发白）
export type TileValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

// 单张牌
export interface Tile {
  suit: TileSuit;
  value: TileValue;
  id: string; // 唯一标识符，用于区分相同牌
}

// 牌的中文名称映射
export const TILE_NAMES: Record<TileSuit, Record<TileValue, string>> = {
  wan: {
    1: '一万', 2: '二万', 3: '三万', 4: '四万', 5: '五万',
    6: '六万', 7: '七万', 8: '八万', 9: '九万',
  },
  tiao: {
    1: '一条', 2: '二条', 3: '三条', 4: '四条', 5: '五条',
    6: '六条', 7: '七条', 8: '八条', 9: '九条',
  },
  tong: {
    1: '一筒', 2: '二筒', 3: '三筒', 4: '四筒', 5: '五筒',
    6: '六筒', 7: '七筒', 8: '八筒', 9: '九筒',
  },
  feng: {
    1: '东风', 2: '南风', 3: '西风', 4: '北风',
    5: '东', 6: '南', 7: '西', 8: '北', 9: '北',
  },
  jian: {
    1: '红中', 2: '发财', 3: '白板',
    4: '中', 5: '发', 6: '白', 7: '白', 8: '白', 9: '白',
  },
};

// 获取牌的显示名称
export function getTileName(tile: Tile): string {
  return TILE_NAMES[tile.suit][tile.value];
}

// 获取牌的简写（用于显示）
export function getTileShortName(tile: Tile): string {
  const suitMap: Record<TileSuit, string> = {
    wan: '万',
    tiao: '条',
    tong: '筒',
    feng: '',
    jian: '',
  };
  
  if (tile.suit === 'feng') {
    const fengNames = ['东', '南', '西', '北'];
    return fengNames[tile.value - 1] || '风';
  }
  
  if (tile.suit === 'jian') {
    const jianNames = ['中', '发', '白'];
    return jianNames[tile.value - 1] || '箭';
  }
  
  return `${tile.value}${suitMap[tile.suit]}`;
}

// 创建牌的唯一ID
export function createTileId(suit: TileSuit, value: TileValue, index: number = 0): string {
  return `${suit}-${value}-${index}`;
}

// 创建一张牌
export function createTile(suit: TileSuit, value: TileValue, index: number = 0): Tile {
  return {
    suit,
    value,
    id: createTileId(suit, value, index),
  };
}

// 创建一副完整的麻将牌（不含花牌）
export function createFullDeck(): Tile[] {
  const deck: Tile[] = [];
  let index = 0;
  
  // 万条筒各4张
  const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
  for (const suit of suits) {
    for (let value = 1; value <= 9; value++) {
      for (let i = 0; i < 4; i++) {
        deck.push(createTile(suit, value as TileValue, index++));
      }
    }
  }
  
  // 风牌各4张
  for (let value = 1; value <= 4; value++) {
    for (let i = 0; i < 4; i++) {
      deck.push(createTile('feng', value as TileValue, index++));
    }
  }
  
  // 箭牌各4张
  for (let value = 1; value <= 3; value++) {
    for (let i = 0; i < 4; i++) {
      deck.push(createTile('jian', value as TileValue, index++));
    }
  }
  
  return deck;
}

// 牌组类型
export type MeldType = 'chi' | 'peng' | 'gang' | 'an_gang';

// 牌组（吃碰杠）
export interface Meld {
  type: MeldType;
  tiles: Tile[];
  fromPlayer?: number; // 来自哪个玩家（0-3）
}

// 玩家手牌状态
export interface PlayerHand {
  tiles: Tile[]; // 手牌
  melds: Meld[]; // 吃碰杠的牌组
  discardedTiles: Tile[]; // 已打出的牌
  isHu: boolean; // 是否已胡牌
}

// 牌局状态
export interface GameState {
  playerHands: PlayerHand[]; // 4个玩家的手牌
  currentPlayer: number; // 当前轮到谁（0-3）
  remainingTiles: Tile[]; // 剩余牌堆
  lastDiscardedTile?: Tile; // 最后打出的牌
  lastDiscardedPlayer?: number; // 最后打出牌的玩家
  round: number; // 当前轮数
}

// 出牌建议
export interface DiscardSuggestion {
  tile: Tile;
  score: number; // 推荐分数（0-100）
  reason: string; // 推荐理由
  huProbability: number; // 听牌/胡牌概率
  waitingTiles?: Tile[]; // 听哪些牌
}

// AI分析结果
export interface AIAnalysis {
  suggestions: DiscardSuggestion[];
  isTing: boolean; // 是否听牌
  isHu: boolean; // 是否可以胡牌
  tingTiles?: Tile[]; // 听哪些牌
  huProbability: number; // 胡牌概率
  analysis: string; // 分析说明
}
