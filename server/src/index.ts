import express from "express";
import cors from "cors";

// 路由导入
import authRoutes from "./routes/auth.js";
import licenseRoutes from "./routes/licenses.js";
import mahjongRoutes from "./routes/mahjong.js";

const app = express();
const port = process.env.PORT || 9091;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 健康检查
app.get('/api/v1/health', (req, res) => {
  console.log('Health check success');
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 注册路由
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/licenses', licenseRoutes);
app.use('/api/v1/mahjong', mahjongRoutes);

// 404 处理
app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 错误处理
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}/`);
  console.log(`API endpoints:`);
  console.log(`  POST /api/v1/auth/init-admin - 初始化管理员`);
  console.log(`  POST /api/v1/auth/login - 用户登录`);
  console.log(`  POST /api/v1/licenses/activate - 激活授权码`);
  console.log(`  POST /api/v1/licenses/verify - 验证授权状态`);
  console.log(`  POST /api/v1/licenses/create - 创建授权码（管理员）`);
  console.log(`  GET  /api/v1/licenses/list - 获取授权码列表（管理员）`);
});
