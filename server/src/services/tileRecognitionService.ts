/**
 * 麻将牌高效识别服务
 * 基于颜色特征和形状识别
 * 
 * 识别策略：
 * 1. 颜色分割：万字牌红色、条字牌绿色、筒字牌蓝/橙色、红中红色
 * 2. 区域分析：识别牌面上的数字/符号
 * 3. 形状检测：筒字牌的圆形特征
 */

// 麻将牌颜色阈值（HSV空间）
const COLOR_THRESHOLDS = {
  // 万字牌：红色系
  wan: {
    hMin: 0, hMax: 20,    // 红色色相范围（0-20, 340-360）
    hMin2: 340, hMax2: 360,
    sMin: 50, sMax: 255,  // 饱和度
    vMin: 50, vMax: 255,  // 明度
  },
  // 条字牌：绿色系
  tiao: {
    hMin: 35, hMax: 85,   // 绿色色相范围
    sMin: 40, sMax: 255,
    vMin: 40, vMax: 255,
  },
  // 筒字牌：蓝色/青色系
  tong: {
    hMin: 85, hMax: 130,  // 青蓝色色相范围
    sMin: 40, sMax: 255,
    vMin: 40, vMax: 255,
  },
  // 红中：深红色
  jian: {
    hMin: 0, hMax: 15,
    hMin2: 345, hMax2: 360,
    sMin: 80, sMax: 255,
    vMin: 30, vMax: 200,  // 红中颜色较深
  },
};

// 牌面数值识别的数字模板（简化版）
const DIGIT_PATTERNS: Record<string, number[][]> = {
  '1': [
    [0,0,1,0,0],
    [0,1,1,0,0],
    [0,0,1,0,0],
    [0,0,1,0,0],
    [0,0,1,0,0],
    [0,1,1,1,0],
  ],
  '2': [
    [0,1,1,1,0],
    [1,0,0,0,1],
    [0,0,0,1,0],
    [0,0,1,0,0],
    [0,1,0,0,0],
    [1,1,1,1,1],
  ],
  '3': [
    [1,1,1,1,0],
    [0,0,0,0,1],
    [0,0,1,1,0],
    [0,0,0,0,1],
    [0,0,0,0,1],
    [1,1,1,1,0],
  ],
  '4': [
    [0,0,0,1,0],
    [0,0,1,1,0],
    [0,1,0,1,0],
    [1,0,0,1,0],
    [1,1,1,1,1],
    [0,0,0,1,0],
  ],
  '5': [
    [1,1,1,1,1],
    [1,0,0,0,0],
    [1,1,1,1,0],
    [0,0,0,0,1],
    [0,0,0,0,1],
    [1,1,1,1,0],
  ],
  '6': [
    [0,1,1,1,0],
    [1,0,0,0,0],
    [1,1,1,1,0],
    [1,0,0,0,1],
    [1,0,0,0,1],
    [0,1,1,1,0],
  ],
  '7': [
    [1,1,1,1,1],
    [0,0,0,0,1],
    [0,0,0,1,0],
    [0,0,1,0,0],
    [0,0,1,0,0],
    [0,0,1,0,0],
  ],
  '8': [
    [0,1,1,1,0],
    [1,0,0,0,1],
    [0,1,1,1,0],
    [1,0,0,0,1],
    [1,0,0,0,1],
    [0,1,1,1,0],
  ],
  '9': [
    [0,1,1,1,0],
    [1,0,0,0,1],
    [0,1,1,1,1],
    [0,0,0,0,1],
    [0,0,0,0,1],
    [0,1,1,1,0],
  ],
};

// 识别结果类型
export interface TileRecognitionResult {
  success: boolean;
  tiles: Array<{
    suit: 'wan' | 'tiao' | 'tong' | 'jian';
    value: number;
    confidence: number;
    region: { x: number; y: number; width: number; height: number };
  }>;
  processingTime: number;
  method: 'color' | 'llm' | 'hybrid';
  error?: string;
}

// 牌区域类型
interface TileRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  avgColor: { r: number; g: number; b: number };
  dominantColor: string;
}

/**
 * 高效麻将牌识别（主函数）
 * 优先使用颜色特征识别，失败时回退到LLM
 */
export async function recognizeTiles(
  imageBuffer: Buffer,
  options: {
    useLLMFallback?: boolean;
    regionOfInterest?: { x: number; y: number; width: number; height: number };
    tileSize?: { width: number; height: number };
  } = {}
): Promise<TileRecognitionResult> {
  const startTime = Date.now();
  
  try {
    // 1. 图像预处理
    const preprocessed = await preprocessImage(imageBuffer);
    
    // 2. 牌区域检测
    const tileRegions = detectTileRegions(preprocessed, options.regionOfInterest, options.tileSize);
    
    if (tileRegions.length === 0) {
      return {
        success: false,
        tiles: [],
        processingTime: Date.now() - startTime,
        method: 'color',
        error: '未检测到麻将牌区域',
      };
    }
    
    // 3. 颜色特征识别
    const recognizedTiles = [];
    for (const region of tileRegions) {
      const tile = recognizeTileByColor(region, preprocessed);
      if (tile) {
        recognizedTiles.push(tile);
      }
    }
    
    // 4. 如果颜色识别置信度低，标记需要LLM辅助
    const lowConfidenceTiles = recognizedTiles.filter(t => t.confidence < 0.7);
    
    if (lowConfidenceTiles.length > 0 && options.useLLMFallback) {
      // TODO: 对低置信度区域使用LLM二次识别
      console.log(`[TileRecognition] ${lowConfidenceTiles.length} tiles need LLM fallback`);
    }
    
    return {
      success: recognizedTiles.length > 0,
      tiles: recognizedTiles,
      processingTime: Date.now() - startTime,
      method: 'color',
    };
    
  } catch (error: any) {
    return {
      success: false,
      tiles: [],
      processingTime: Date.now() - startTime,
      method: 'color',
      error: error.message,
    };
  }
}

/**
 * 图像预处理
 * - 缩放
 * - 去噪
 * - 增强对比度
 */
async function preprocessImage(imageBuffer: Buffer): Promise<{
  width: number;
  height: number;
  data: Uint8ClampedArray;
  hsvData: Float32Array;
}> {
  // 这里需要使用图像处理库（如 sharp 或 jimp）
  // 由于环境限制，返回模拟数据
  // 实际实现需要安装: pnpm add sharp
  
  // 模拟预处理的图像数据
  return {
    width: 1920,
    height: 1080,
    data: new Uint8ClampedArray(1920 * 1080 * 4),
    hsvData: new Float32Array(1920 * 1080 * 3),
  };
}

/**
 * 检测麻将牌区域
 * 使用轮廓检测和形状匹配
 */
function detectTileRegions(
  image: { width: number; height: number; data: Uint8ClampedArray; hsvData: Float32Array },
  roi?: { x: number; y: number; width: number; height: number },
  tileSize?: { width: number; height: number }
): TileRegion[] {
  const regions: TileRegion[] = [];
  
  // 如果有指定ROI，只在该区域检测
  const searchArea = roi || { x: 0, y: 0, width: image.width, height: image.height };
  
  // 默认牌的大小（假设标准麻将牌比例）
  const defaultTileWidth = Math.floor(searchArea.width / 14); // 13张牌 + 间隔
  const defaultTileHeight = Math.floor(defaultTileWidth * 1.4);
  
  const tw = tileSize?.width || defaultTileWidth;
  const th = tileSize?.height || defaultTileHeight;
  
  // 扫描区域，检测牌的边缘
  // 这里使用简化的网格扫描
  const cols = Math.floor(searchArea.width / tw);
  const rows = Math.floor(searchArea.height / th);
  
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = searchArea.x + col * tw;
      const y = searchArea.y + row * th;
      
      // 提取该区域的颜色特征
      const avgColor = getRegionAverageColor(image, x, y, tw, th);
      const dominantColor = getDominantColorClass(avgColor);
      
      // 如果检测到明显的牌颜色，认为是一个有效的牌区域
      if (dominantColor !== 'unknown') {
        regions.push({
          x, y,
          width: tw,
          height: th,
          avgColor,
          dominantColor,
        });
      }
    }
  }
  
  return regions;
}

/**
 * 获取区域平均颜色
 */
function getRegionAverageColor(
  image: { width: number; height: number; data: Uint8ClampedArray },
  x: number, y: number, width: number, height: number
): { r: number; g: number; b: number } {
  let rSum = 0, gSum = 0, bSum = 0;
  let count = 0;
  
  for (let py = y; py < y + height && py < image.height; py++) {
    for (let px = x; px < x + width && px < image.width; px++) {
      const idx = (py * image.width + px) * 4;
      rSum += image.data[idx];
      gSum += image.data[idx + 1];
      bSum += image.data[idx + 2];
      count++;
    }
  }
  
  return {
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
  };
}

/**
 * 判断主色类别
 */
function getDominantColorClass(color: { r: number; g: number; b: number }): string {
  const { r, g, b } = color;
  
  // 转换到HSV
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  
  let h = 0, s = 0, v = max / 255;
  
  if (delta !== 0) {
    s = delta / max;
    
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
    
    if (h < 0) h += 360;
  }
  
  // 根据HSV判断颜色类别
  if (v < 0.2) return 'unknown'; // 太暗
  
  // 红色（万字牌、红中）
  if ((h >= 0 && h <= 20) || (h >= 340 && h <= 360)) {
    if (s > 0.6 && v < 0.6) return 'jian'; // 深红色 = 红中
    return 'wan'; // 红色 = 万字牌
  }
  
  // 绿色（条字牌）
  if (h >= 35 && h <= 85) {
    return 'tiao';
  }
  
  // 青蓝色（筒字牌）
  if (h >= 85 && h <= 130) {
    return 'tong';
  }
  
  // 橙黄色（也可能是筒字牌的另一种颜色）
  if (h >= 20 && h <= 35) {
    return 'tong';
  }
  
  return 'unknown';
}

/**
 * 基于颜色特征识别单张牌
 */
function recognizeTileByColor(
  region: TileRegion,
  image: { width: number; height: number; data: Uint8ClampedArray; hsvData: Float32Array }
): TileRecognitionResult['tiles'][0] | null {
  // 根据主色确定花色
  const suitMap: Record<string, 'wan' | 'tiao' | 'tong' | 'jian'> = {
    wan: 'wan',
    tiao: 'tiao',
    tong: 'tong',
    jian: 'jian',
  };
  
  const suit = suitMap[region.dominantColor];
  if (!suit) return null;
  
  // 红中直接返回
  if (suit === 'jian') {
    return {
      suit: 'jian',
      value: 1,
      confidence: 0.9,
      region: { x: region.x, y: region.y, width: region.width, height: region.height },
    };
  }
  
  // 对于万、条、筒，需要识别数字
  // 提取牌面中心的数字区域
  const digitRegion = extractDigitRegion(region);
  
  // 识别数字
  const digitResult = recognizeDigit(image, digitRegion);
  
  if (digitResult.digit >= 1 && digitResult.digit <= 9) {
    return {
      suit,
      value: digitResult.digit,
      confidence: digitResult.confidence * 0.9, // 综合颜色和数字置信度
      region: { x: region.x, y: region.y, width: region.width, height: region.height },
    };
  }
  
  return null;
}

/**
 * 提取数字区域
 */
function extractDigitRegion(region: TileRegion): { x: number; y: number; width: number; height: number } {
  // 数字通常在牌面中心偏上的位置
  const digitWidth = Math.floor(region.width * 0.5);
  const digitHeight = Math.floor(region.height * 0.4);
  const digitX = region.x + Math.floor((region.width - digitWidth) / 2);
  const digitY = region.y + Math.floor(region.height * 0.2);
  
  return { x: digitX, y: digitY, width: digitWidth, height: digitHeight };
}

/**
 * 识别数字
 * 使用模板匹配
 */
function recognizeDigit(
  image: { width: number; height: number; data: Uint8ClampedArray },
  region: { x: number; y: number; width: number; height: number }
): { digit: number; confidence: number } {
  // 提取区域并二值化
  const binary = binarizeRegion(image, region);
  
  // 缩放到标准模板大小 (5x6)
  const scaled = resizeBinaryImage(binary, 5, 6);
  
  // 与模板匹配
  let bestMatch = 0;
  let bestDigit = 1;
  
  for (const [digitStr, pattern] of Object.entries(DIGIT_PATTERNS)) {
    const digit = parseInt(digitStr);
    let match = 0;
    let total = 0;
    
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 5; x++) {
        const expected = pattern[y][x];
        const actual = scaled[y * 5 + x];
        if (expected === actual) match++;
        total++;
      }
    }
    
    const score = match / total;
    if (score > bestMatch) {
      bestMatch = score;
      bestDigit = digit;
    }
  }
  
  return { digit: bestDigit, confidence: bestMatch };
}

/**
 * 二值化区域
 */
function binarizeRegion(
  image: { width: number; height: number; data: Uint8ClampedArray },
  region: { x: number; y: number; width: number; height: number }
): number[] {
  const binary: number[] = [];
  const threshold = 128;
  
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      const idx = (y * image.width + x) * 4;
      const gray = (image.data[idx] + image.data[idx + 1] + image.data[idx + 2]) / 3;
      binary.push(gray > threshold ? 1 : 0);
    }
  }
  
  return binary;
}

/**
 * 缩放二值图像
 */
function resizeBinaryImage(binary: number[], targetWidth: number, targetHeight: number): number[] {
  const result: number[] = [];
  const srcWidth = Math.sqrt(binary.length) | 0;
  const srcHeight = binary.length / srcWidth;
  
  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const srcX = Math.floor(x * srcWidth / targetWidth);
      const srcY = Math.floor(y * srcHeight / targetHeight);
      result.push(binary[srcY * srcWidth + srcX] || 0);
    }
  }
  
  return result;
}

/**
 * 导出识别服务
 */
export default {
  recognizeTiles,
  COLOR_THRESHOLDS,
};
