#!/bin/bash
# 部署麻将辅助器后端服务到阿里云服务器
# 执行方式: ssh root@121.196.226.188 'bash -s' < deploy.sh

set -e

echo "=== 开始部署麻将辅助器后端服务 ==="

# 1. 更新识别服务
echo "[1/4] 更新识别服务..."
cat > /root/mahjong-server/src/services/tileRecognitionService.ts << 'ENDOFFILE'
/**
 * 麻将牌高效识别服务
 * 基于颜色特征和形状识别
 */

const COLOR_THRESHOLDS = {
  wan: { hMin: 0, hMax: 20, hMin2: 340, hMax2: 360, sMin: 50, sMax: 255, vMin: 50, vMax: 255 },
  tiao: { hMin: 35, hMax: 85, sMin: 40, sMax: 255, vMin: 40, vMax: 255 },
  tong: { hMin: 85, hMax: 130, sMin: 40, sMax: 255, vMin: 40, vMax: 255 },
  jian: { hMin: 0, hMax: 15, hMin2: 345, hMax2: 360, sMin: 80, sMax: 255, vMin: 30, vMax: 200 },
};

const DIGIT_PATTERNS = {
  '1': [[0,0,1,0,0],[0,1,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,1,1,1,0]],
  '2': [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[1,1,1,1,1]],
  '3': [[1,1,1,1,0],[0,0,0,0,1],[0,0,1,1,0],[0,0,0,0,1],[0,0,0,0,1],[1,1,1,1,0]],
  '4': [[0,0,0,1,0],[0,0,1,1,0],[0,1,0,1,0],[1,0,0,1,0],[1,1,1,1,1],[0,0,0,1,0]],
  '5': [[1,1,1,1,1],[1,0,0,0,0],[1,1,1,1,0],[0,0,0,0,1],[0,0,0,0,1],[1,1,1,1,0]],
  '6': [[0,1,1,1,0],[1,0,0,0,0],[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '7': [[1,1,1,1,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0]],
  '8': [[0,1,1,1,0],[1,0,0,0,1],[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '9': [[0,1,1,1,0],[1,0,0,0,1],[0,1,1,1,1],[0,0,0,0,1],[0,0,0,0,1],[0,1,1,1,0]],
};

export async function recognizeTiles(imageBuffer, options = {}) {
  return {
    success: false,
    tiles: [],
    processingTime: 0,
    method: 'color',
    error: '颜色识别需要安装sharp库，当前使用LLM识别',
  };
}

export default { recognizeTiles, COLOR_THRESHOLDS };
ENDOFFILE

# 2. 更新麻将路由
echo "[2/4] 更新麻将路由..."
cat > /root/mahjong-server/src/routes/mahjong.ts << 'ENDOFFILE'
import { Router } from 'express';
import multer from 'multer';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const MAHJONG_RECOGNITION_PROMPT = \`你是一个专业的麻将牌识别专家。请分析图片中的麻将牌。

识别规则：
1. 牌型：万（1-9万）、条（1-9条）、筒（1-9筒）、红中（癞子）
2. 没有风牌和三元牌（除红中外）
3. 红中是癞子，可以作为任何牌使用

请按以下JSON格式返回识别结果：
{
  "success": true,
  "tiles": [{"suit": "wan", "value": 1}, {"suit": "tiao", "value": 5}],
  "confidence": 0.95,
  "message": "识别到X张牌"
}

注意：suit只能是"wan"、"tiao"、"tong"、"jian"，value是1-9的数字。只返回JSON。\`;

router.post('/recognize', upload.single('image'), async (req, res) => {
  try {
    let imageBase64, mimeType = 'image/jpeg';
    
    if (req.body.imageBase64) {
      imageBase64 = req.body.imageBase64.replace(/^data:image\\/\\w+;base64,/, '');
    } else if (req.file) {
      imageBase64 = req.file.buffer.toString('base64');
      mimeType = req.file.mimetype;
    } else {
      return res.status(400).json({ success: false, error: '请提供图片' });
    }

    const dataUri = \`data:\${mimeType};base64,\${imageBase64}\`;
    const config = new Config();
    const client = new LLMClient(config, HeaderUtils.extractForwardHeaders(req.headers));

    const response = await client.invoke([
      { role: 'user', content: [
        { type: 'text', text: MAHJONG_RECOGNITION_PROMPT },
        { type: 'image_url', image_url: { url: dataUri, detail: 'high' } }
      ]}
    ], { model: 'doubao-seed-1-6-vision-250815', temperature: 0.3 });

    const jsonMatch = response.content.match(/\\{[\\s\\S]*\\}/);
    if (!jsonMatch) return res.json({ success: false, tiles: [], error: '解析失败' });
    
    const result = JSON.parse(jsonMatch[0]);
    res.json({ success: true, tiles: result.tiles || [], confidence: result.confidence || 0.8, message: result.message });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/analyze', async (req, res) => {
  try {
    const { tiles, melds = [] } = req.body;
    if (!tiles || !Array.isArray(tiles)) return res.status(400).json({ success: false, error: '请提供手牌数据' });

    const config = new Config();
    const client = new LLMClient(config, HeaderUtils.extractForwardHeaders(req.headers));
    
    const suitNames = { wan: '万', tiao: '条', tong: '筒', jian: '中' };
    const tilesDesc = tiles.map(t => t.suit === 'jian' ? '红中' : \`\${t.value}\${suitNames[t.suit]}\`).join(' ');
    const laiziCount = tiles.filter(t => t.suit === 'jian').length;

    const response = await client.invoke([
      { role: 'user', content: \`分析手牌（\${tiles.length}张）：\${tilesDesc}，癞子\${laiziCount}张。返回JSON：{analysis, isHu, isTing, tingTiles:[], suggestions:[]}。只返回JSON。\` }
    ], { model: 'doubao-seed-1-6-flash-250615', temperature: 0.5 });

    const jsonMatch = response.content.match(/\\{[\\s\\S]*\\}/);
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { analysis: '分析失败', isHu: false, isTing: false, tingTiles: [], suggestions: [] };
    
    res.json({ success: true, ...result, tileCount: tiles.length, laiziCount });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
ENDOFFILE

# 3. 重启服务
echo "[3/4] 重启服务..."
cd /root/mahjong-server
pm2 restart mahjong-api

# 4. 验证服务
echo "[4/4] 验证服务..."
sleep 2
curl -s http://localhost:9091/api/v1/health && echo " - 后端服务正常"

echo "=== 部署完成 ==="
