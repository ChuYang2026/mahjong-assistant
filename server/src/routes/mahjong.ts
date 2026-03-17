import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import { recognizeTiles } from '../services/tileRecognitionService.js';

const router = Router();

// 配置 multer 用于接收图片
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// 麻将牌识别系统提示
const MAHJONG_RECOGNITION_PROMPT = `你是一个专业的麻将牌识别专家。请分析图片中的麻将牌。

识别规则：
1. 牌型：万（1-9万）、条（1-9条）、筒（1-9筒）、红中（癞子）
2. 没有风牌（东南西北）和三元牌（白发中除红中外）
3. 红中是癞子，可以作为任何牌使用

请按以下JSON格式返回识别结果：
{
  "success": true,
  "tiles": [
    {"suit": "wan", "value": 1},
    {"suit": "tiao", "value": 5},
    {"suit": "tong", "value": 9},
    {"suit": "jian", "value": 1, "isLaizi": true}
  ],
  "confidence": 0.95,
  "message": "识别到13张牌"
}

注意事项：
- suit 只能是 "wan"(万)、"tiao"(条)、"tong"(筒)、"jian"(红中)
- value 是 1-9 的数字
- 红中的 isLaizi 字段为 true
- 如果无法识别或图片不清晰，返回 {"success": false, "tiles": [], "message": "无法识别"}
- 只返回 JSON，不要有其他说明文字`;

/**
 * POST /api/v1/mahjong/recognize
 * 识别麻将图片
 * 支持 base64 或 multipart/form-data 上传
 * 优先使用高效颜色识别，LLM作为备用
 */
router.post('/recognize', upload.single('image'), async (req: Request, res: Response) => {
  try {
    let imageBuffer: Buffer;
    let mimeType = 'image/jpeg';
    
    // 处理 base64 图片
    if (req.body.imageBase64) {
      const base64Data = req.body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
      imageBuffer = Buffer.from(base64Data, 'base64');
      mimeType = req.body.mimeType || 'image/jpeg';
    } 
    // 处理 multipart 上传
    else if (req.file) {
      imageBuffer = req.file.buffer;
      mimeType = req.file.mimetype;
    } else {
      return res.status(400).json({ 
        success: false, 
        error: '请提供图片（imageBase64 或 multipart file）' 
      });
    }

    // 获取识别选项
    const { useColorRecognition = true, useLLMFallback = true, roi } = req.body;
    
    // 如果指定了ROI，解析它
    let roiObj = undefined;
    if (roi) {
      try {
        roiObj = typeof roi === 'string' ? JSON.parse(roi) : roi;
      } catch (e) {
        console.warn('[Mahjong] Invalid ROI format:', roi);
      }
    }

    // 方案1：高效颜色识别
    if (useColorRecognition) {
      console.log('[Mahjong] Using color-based recognition...');
      const colorResult = await recognizeTiles(imageBuffer, {
        useLLMFallback,
        regionOfInterest: roiObj,
      });
      
      if (colorResult.success && colorResult.tiles.length > 0) {
        console.log(`[Mahjong] Color recognition found ${colorResult.tiles.length} tiles in ${colorResult.processingTime}ms`);
        
        // 如果置信度足够高，直接返回
        const avgConfidence = colorResult.tiles.reduce((sum, t) => sum + t.confidence, 0) / colorResult.tiles.length;
        if (avgConfidence > 0.7) {
          return res.json({
            success: true,
            tiles: colorResult.tiles.map(t => ({
              suit: t.suit,
              value: t.value,
              isLaizi: t.suit === 'jian',
            })),
            confidence: avgConfidence,
            message: `识别到${colorResult.tiles.length}张牌（颜色识别）`,
            method: 'color',
            processingTime: colorResult.processingTime,
          });
        }
      }
    }

    // 方案2：LLM视觉识别（备用方案）
    if (useLLMFallback) {
      console.log('[Mahjong] Falling back to LLM recognition...');
      
      const imageBase64 = imageBuffer.toString('base64');
      const dataUri = `data:${mimeType};base64,${imageBase64}`;

      // 提取请求头
      const customHeaders = HeaderUtils.extractForwardHeaders(req.headers as Record<string, string>);

      // 调用 LLM 视觉模型
      const config = new Config();
      const client = new LLMClient(config, customHeaders);

      const messages = [
        {
          role: 'user' as const,
          content: [
            { type: 'text' as const, text: MAHJONG_RECOGNITION_PROMPT },
            {
              type: 'image_url' as const,
              image_url: {
                url: dataUri,
                detail: 'high' as const,
              },
            },
          ],
        },
      ];

      console.log('[Mahjong] Calling LLM for image recognition...');
      const response = await client.invoke(messages, {
        model: 'doubao-seed-1-6-vision-250815',
        temperature: 0.3,
      });

      console.log('[Mahjong] LLM response:', response.content);

      // 解析 LLM 返回的 JSON
      let recognitionResult;
      try {
        // 尝试提取 JSON
        const jsonMatch = response.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          recognitionResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        console.error('[Mahjong] Failed to parse LLM response:', parseError);
        return res.json({
          success: false,
          tiles: [],
          error: '识别结果解析失败',
          rawResponse: response.content,
        });
      }

      // 返回识别结果
      res.json({
        success: recognitionResult.success || true,
        tiles: recognitionResult.tiles || [],
        confidence: recognitionResult.confidence || 0.8,
        message: recognitionResult.message || '识别成功（LLM识别）',
        method: 'llm',
      });
    } else {
      // 没有可用的识别方法
      res.json({
        success: false,
        tiles: [],
        error: '无法识别',
        method: 'none',
      });
    }

  } catch (error: any) {
    console.error('[Mahjong] Recognition error:', error);
    res.status(500).json({
      success: false,
      error: error.message || '识别失败',
    });
  }
});

/**
 * POST /api/v1/mahjong/analyze
 * 分析麻将手牌并给出建议
 */
router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const { tiles, melds = [] } = req.body;

    if (!tiles || !Array.isArray(tiles)) {
      return res.status(400).json({ 
        success: false, 
        error: '请提供手牌数据' 
      });
    }

    // 验证牌数据
    for (const tile of tiles) {
      if (!tile.suit || !tile.value) {
        return res.status(400).json({ 
          success: false, 
          error: '牌数据格式错误' 
        });
      }
      if (!['wan', 'tiao', 'tong', 'jian'].includes(tile.suit)) {
        return res.status(400).json({ 
          success: false, 
          error: `无效的花色: ${tile.suit}` 
        });
      }
    }

    // 提取请求头
    const customHeaders = HeaderUtils.extractForwardHeaders(req.headers as Record<string, string>);

    // 调用 LLM 进行分析
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const tilesDescription = tiles.map((t: any) => {
      if (t.suit === 'jian') return '红中(癞子)';
      const suitNames: Record<string, string> = { wan: '万', tiao: '条', tong: '筒' };
      return `${t.value}${suitNames[t.suit]}`;
    }).join(' ');

    const laiziCount = tiles.filter((t: any) => t.suit === 'jian').length;

    const analysisPrompt = `你是一个专业的麻将分析师。请分析以下手牌：

手牌（${tiles.length}张）：${tilesDescription}
癞子数量：${laiziCount}张（红中可作为任何牌使用）

请按以下JSON格式返回分析结果：
{
  "analysis": "简要分析",
  "isHu": false,
  "isTing": true,
  "tingTiles": [
    {"suit": "wan", "value": 3},
    {"suit": "tiao", "value": 7}
  ],
  "suggestions": [
    {
      "tile": {"suit": "wan", "value": 1},
      "score": 85,
      "reason": "打出后听牌，听2张"
    }
  ]
}

注意：
1. 只返回 JSON，不要其他说明
2. suggestions 最多返回5条建议
3. score 范围 0-100，越高越好`;

    const messages = [
      { role: 'user' as const, content: analysisPrompt },
    ];

    console.log('[Mahjong] Calling LLM for analysis...');
    const response = await client.invoke(messages, {
      model: 'doubao-seed-1-6-flash-250615',
      temperature: 0.5,
    });

    console.log('[Mahjong] Analysis response:', response.content);

    // 解析 LLM 返回的 JSON
    let analysisResult;
    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      // 如果解析失败，返回默认分析
      analysisResult = {
        analysis: `手牌共${tiles.length}张，其中有${laiziCount}个癞子可用`,
        isHu: false,
        isTing: false,
        tingTiles: [],
        suggestions: [],
      };
    }

    res.json({
      success: true,
      ...analysisResult,
      tileCount: tiles.length,
      laiziCount,
    });

  } catch (error: any) {
    console.error('[Mahjong] Analysis error:', error);
    res.status(500).json({
      success: false,
      error: error.message || '分析失败',
    });
  }
});

export default router;
