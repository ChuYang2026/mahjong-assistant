/**
 * 麻将牌类型定义
 * 适用规则：四川麻将/血流麻将变体
 * - 万子、条子、筒子各36张（1-9各4张）
 * - 箭牌：中（4张），作为癞子（万能牌）
 * - 无风牌
 */

// 牌的花色
export type TileSuit = 'wan' | 'tiao' | 'tong' | 'jian';

// 牌的数值（1-9）
export type TileValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

// 单张牌
export interface Tile {
  suit: TileSuit;
  value: TileValue;
  id: string; // 唯一标识符
  isLaizi?: boolean; // 是否作为癞子使用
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
  jian: {
    1: '红中', 2: '红中', 3: '红中', 4: '红中', 5: '红中',
    6: '红中', 7: '红中', 8: '红中', 9: '红中',
  },
};

// 获取牌的显示名称
export function getTileName(tile: Tile): string {
  if (tile.suit === 'jian') return '红中';
  return TILE_NAMES[tile.suit][tile.value];
}

// 获取牌的简写（用于显示）
export function getTileShortName(tile: Tile): string {
  const suitMap: Record<TileSuit, string> = {
    wan: '万',
    tiao: '条',
    tong: '筒',
    jian: '中',
  };
  
  if (tile.suit === 'jian') {
    return '红中';
  }
  
  const numNames = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  return `${numNames[tile.value - 1]}${suitMap[tile.suit]}`;
}

// 获取牌的Unicode符号（用于显示）
export function getTileSymbol(tile: Tile): string {
  if (tile.suit === 'jian') return '🀄';
  
  const symbols: Record<TileSuit, string[]> = {
    wan: ['🀇', '🀈', '🀉', '🀊', '🀋', '🀌', '🀍', '🀎', '🀏'], // 一万-九万
    tiao: ['🀐', '🀑', '🀒', '🀓', '🀔', '🀕', '🀖', '🀗', '🀘'], // 一条-九条
    tong: ['🀙', '🀚', '🀛', '🀜', '🀝', '🀞', '🀟', '🀠', '🀡'], // 一筒-九筒
    jian: ['🀄', '🀄', '🀄', '🀄', '🀄', '🀄', '🀄', '🀄', '🀄'],
  };
  
  return symbols[tile.suit][tile.value - 1];
}

// 创建牌的唯一ID
export function createTileId(suit: TileSuit, value: TileValue, index: number = 0): string {
  return `${suit}-${value}-${index}`;
}

// 创建一张牌
export function createTile(suit: TileSuit, value: TileValue, index: number = 0, isLaizi: boolean = false): Tile {
  return {
    suit,
    value,
    id: createTileId(suit, value, index),
    isLaizi,
  };
}

// 创建一副完整的麻将牌
// 万条筒各4张，红中4张作为癞子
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
  
  // 红中4张（癞子）
  for (let i = 0; i < 4; i++) {
    deck.push(createTile('jian', 1 as TileValue, index++, true));
  }
  
  return deck;
}

// 牌组类型
export type MeldType = 'chi' | 'peng' | 'gang' | 'an_gang';

// 牌组（吃碰杠）
export interface Meld {
  type: MeldType;
  tiles: Tile[];
  fromPlayer?: number;
}

// 玩家手牌状态
export interface PlayerHand {
  tiles: Tile[]; // 手牌
  melds: Meld[]; // 吃碰杠的牌组
  discardedTiles: Tile[]; // 已打出的牌
  isHu: boolean;
}

// 牌局状态
export interface GameState {
  playerHands: PlayerHand[];
  currentPlayer: number;
  remainingTiles: Tile[];
  lastDiscardedTile?: Tile;
  lastDiscardedPlayer?: number;
  round: number;
}

// 出牌建议
export interface DiscardSuggestion {
  tile: Tile;
  score: number;
  reason: string;
  huProbability: number;
  waitingTiles?: Tile[];
  isLaiziUsed?: boolean; // 是否使用了癞子
}

// AI分析结果
export interface AIAnalysis {
  suggestions: DiscardSuggestion[];
  isTing: boolean;
  isHu: boolean;
  tingTiles?: Tile[];
  huProbability: number;
  analysis: string;
  laiziCount: number; // 可用癞子数量
}

// 悬浮窗配置
export interface FloatingWindowConfig {
  opacity: number; // 透明度 0-1
  position: { x: number; y: number }; // 位置
  size: { width: number; height: number }; // 尺寸
  showSuggestions: boolean; // 是否显示建议
  autoCapture: boolean; // 自动捕获屏幕
  captureInterval: number; // 捕获间隔(ms)
}

// 屏幕捕获结果
export interface ScreenCaptureResult {
  imageUri: string;
  timestamp: number;
  recognizedTiles?: Tile[]; // 识别出的牌
  confidence?: number; // 识别置信度
}
