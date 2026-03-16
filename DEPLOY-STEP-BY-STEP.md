# 麻将辅助器部署 - 超详细新手教程

> 本教程适合完全不懂服务器的小白用户，每一步都有详细说明。

---

## 第一步：购买云服务器

### 1.1 选择云服务商（任选一个）

| 云服务商 | 推荐套餐 | 价格 | 链接 |
|---------|---------|------|------|
| 阿里云 | 轻量应用服务器 2核2G | 约 50元/月 | https://www.aliyun.com |
| 腾讯云 | 轻量应用服务器 2核2G | 约 50元/月 | https://cloud.tencent.com |
| 华为云 | HECS云耀服务器 2核2G | 约 50元/月 | https://www.huaweicloud.com |

### 1.2 阿里云购买流程（示例）

```
1. 打开阿里云官网，登录账号
2. 搜索"轻量应用服务器"或点击产品 → 计算 → 轻量应用服务器
3. 点击"立即购买"
4. 选择配置：
   - 地域：选择离你最近的（如华东-杭州）
   - 镜像：Ubuntu 22.04（重要！选这个）
   - 套餐：2核2G 或 2核4G
   - 时长：1个月起
5. 点击"立即购买"，完成支付
```

### 1.3 购买后获取信息

支付完成后，进入控制台找到你的服务器，记录以下信息：

```
公网IP：例如 123.45.67.89  ← 重要，记下来！
用户名：root
密码：购买时设置的密码（如果没设置，点击"重置密码"设置一个）
```

---

## 第二步：配置安全组（开放端口）

### 2.1 阿里云操作

```
1. 在轻量应用服务器控制台，点击你的服务器实例
2. 左侧菜单找到"防火墙"或"安全组"
3. 点击"添加规则"，添加两条规则：

   规则1：允许 SSH 登录
   - 端口范围：22/22
   - 协议：TCP
   - 策略：允许
   
   规则2：允许 API 访问
   - 端口范围：9091/9091
   - 协议：TCP
   - 策略：允许

4. 点击确定保存
```

---

## 第三步：连接到服务器

### 3.1 Windows 用户

**方法一：使用阿里云网页终端（最简单）**

```
1. 在服务器控制台，点击右上角"远程连接"按钮
2. 选择"Workbench远程连接"或"立即登录"
3. 输入用户名：root
4. 输入密码：你设置的密码
5. 看到类似 root@xxxxx:~# 就表示登录成功
```

**方法二：使用 PuTTY 工具**

```
1. 下载 PuTTY：https://www.putty.org/
2. 打开 PuTTY
3. Host Name 输入你的公网IP（如 123.45.67.89）
4. Port 保持 22
5. Connection type 选择 SSH
6. 点击 Open
7. 弹出的窗口输入：root（回车）
8. 输入密码（输入时不显示，输完回车即可）
9. 看到类似 root@xxxxx:~# 就表示登录成功
```

### 3.2 Mac 用户

```
1. 打开"终端"应用（Command+空格，输入"终端"）
2. 输入命令：ssh root@你的公网IP
   例如：ssh root@123.45.67.89
3. 第一次连接会提示"Are you sure..."，输入 yes 回车
4. 输入密码（输入时不显示）
5. 看到类似 root@xxxxx:~# 就表示登录成功
```

---

## 第四步：安装运行环境

**现在你已经在服务器终端里了，按顺序复制粘贴以下命令执行。**

### 4.1 安装 Node.js（复制整段粘贴执行）

```bash
# 下载并安装 nvm（Node.js 版本管理器）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# 加载 nvm
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# 安装 Node.js 24
nvm install 24
nvm use 24
nvm alias default 24

# 验证安装
node -v
# 应该显示 v24.x.x
```

### 4.2 安装 pnpm 和 pm2

```bash
# 安装 pnpm（包管理器）
npm install -g pnpm

# 安装 pm2（进程管理器，让服务持续运行）
npm install -g pm2

# 验证安装
pnpm -v
pm2 -v
```

---

## 第五步：获取数据库连接字符串

### 5.1 登录 Supabase

```
1. 打开 https://supabase.com
2. 登录你的账号
3. 点击你之前创建的项目（如果没有，点击"New Project"创建）
```

### 5.2 获取连接字符串

```
1. 在项目页面，点击左侧菜单的"Project Settings"（齿轮图标）
2. 点击"Database"
3. 找到"Connection string"部分
4. 选择"URI"格式
5. 复制连接字符串，类似：
   postgresql://postgres.xxxx:密码@aws-0-region.pooler.supabase.com:6543/postgres
```

**如果密码不是明文显示的：**
```
1. 点击"Database Password"旁边的眼睛图标查看
2. 或者点击"Reset database password"重新设置一个密码
3. 记下这个密码
```

---

## 第六步：创建项目目录

```bash
# 创建项目文件夹
mkdir -p /opt/mahjong

# 进入目录
cd /opt/mahjong

# 确认当前目录
pwd
# 应该显示 /opt/mahjong
```

---

## 第七步：创建配置文件

### 7.1 创建 package.json

```bash
cat > package.json << 'EOF'
{
  "name": "mahjong-server",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsx build.js",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "drizzle-orm": "^0.33.0",
    "express": "^4.19.2",
    "jsonwebtoken": "^9.0.2",
    "multer": "^1.4.5-lts.1",
    "uuid": "^10.0.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/jsonwebtoken": "^9.0.6",
    "@types/multer": "^1.4.11",
    "@types/uuid": "^10.0.0",
    "esbuild": "^0.23.0",
    "tsx": "^4.16.5",
    "typescript": "^5.5.4"
  }
}
EOF
```

### 7.2 创建环境变量文件

**把下面的 `你的数据库连接字符串` 替换成你在第五步获取的真实字符串！**

```bash
cat > .env << 'EOF'
PORT=9091
JWT_SECRET=mahjong-super-secret-jwt-key-2024-please-change
ADMIN_SECRET_KEY=mahjong-admin-secret-key-2024

# ⚠️ 把下面这行改成你的真实数据库连接字符串
DATABASE_URL=postgresql://postgres.xxxx:你的密码@aws-0-region.pooler.supabase.com:6543/postgres
EOF
```

**编辑 .env 文件（如果需要修改）：**

```bash
# 安装 nano 编辑器（如果没有）
apt update && apt install nano -y

# 编辑文件
nano .env

# 用方向键移动，修改 DATABASE_URL
# 按 Ctrl+O 保存，按 Ctrl+X 退出
```

---

## 第八步：创建源代码目录和文件

### 8.1 创建目录结构

```bash
mkdir -p src/routes src/services src/middleware src/utils src/storage/database/shared
```

### 8.2 创建入口文件 src/index.ts

```bash
cat > src/index.ts << 'EOF'
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import licenseRoutes from './routes/licenses.js';

const app = express();
const PORT = process.env.PORT || 9091;

// 中间件
app.use(cors());
app.use(express.json());

// 路由
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/licenses', licenseRoutes);

// 健康检查
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动服务
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
EOF
```

### 8.3 创建认证路由 src/routes/auth.ts

```bash
cat > src/routes/auth.ts << 'EOF'
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from '../storage/database/supabase-client.js';
import { users } from '../storage/database/shared/schema.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret';
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'admin-secret';

// 初始化管理员
router.post('/init-admin', async (req, res) => {
  try {
    const { email, password, secretKey } = req.body;
    
    if (secretKey !== ADMIN_SECRET_KEY) {
      return res.status(403).json({ error: '密钥错误' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const [admin] = await db.insert(users).values({
      email,
      passwordHash: hashedPassword,
      role: 'admin',
    }).returning();

    const token = jwt.sign({ userId: admin.id, role: admin.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ 
      token, 
      user: { id: admin.id, email: admin.email, role: admin.role } 
    });
  } catch (error) {
    res.status(500).json({ error: '初始化失败' });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const [user] = await db.select().from(users).where(eq(users.email, email));
    
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ 
      token, 
      user: { id: user.id, email: user.email, role: user.role } 
    });
  } catch (error) {
    res.status(500).json({ error: '登录失败' });
  }
});

export default router;
EOF
```

### 8.4 创建授权路由 src/routes/licenses.ts

```bash
cat > src/routes/licenses.ts << 'EOF'
import { Router } from 'express';
import { db } from '../storage/database/supabase-client.js';
import { licenses, userLicenses } from '../storage/database/shared/schema.js';
import { eq, and, gt } from 'drizzle-orm';

const router = Router();

// 激活授权码
router.post('/activate', async (req, res) => {
  try {
    const { code, deviceId } = req.body;
    
    if (!code || !deviceId) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    // 查找授权码
    const [license] = await db.select().from(licenses).where(eq(licenses.code, code.toUpperCase()));
    
    if (!license) {
      return res.status(400).json({ error: '授权码不存在' });
    }

    if (license.status === 'used' && license.deviceId !== deviceId) {
      return res.status(400).json({ error: '授权码已被其他设备使用' });
    }

    // 计算过期时间
    const now = new Date();
    const expiresAt = new Date(now.getTime() + license.validDays * 24 * 60 * 60 * 1000);

    // 激活授权
    await db.update(licenses)
      .set({ status: 'used', deviceId, activatedAt: now, expiresAt })
      .where(eq(licenses.id, license.id));

    // 创建用户授权记录
    await db.insert(userLicenses).values({
      licenseId: license.id,
      deviceId,
      expiresAt,
    });

    res.json({ success: true, message: '激活成功' });
  } catch (error) {
    console.error('Activate error:', error);
    res.status(500).json({ error: '激活失败' });
  }
});

// 验证授权状态
router.post('/verify', async (req, res) => {
  try {
    const { deviceId } = req.body;
    
    if (!deviceId) {
      return res.status(400).json({ error: '缺少设备ID' });
    }

    const now = new Date();
    
    // 查询该设备的所有有效授权
    const validLicenses = await db.select()
      .from(userLicenses)
      .where(and(
        eq(userLicenses.deviceId, deviceId),
        gt(userLicenses.expiresAt, now)
      ));

    if (validLicenses.length === 0) {
      return res.json({ success: true, valid: false });
    }

    // 计算总剩余天数
    const latestExpiresAt = validLicenses.reduce((latest, lic) => 
      lic.expiresAt > latest ? lic.expiresAt : latest, validLicenses[0].expiresAt
    );
    
    const totalRemainingDays = Math.ceil((latestExpiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

    res.json({ 
      success: true, 
      valid: true,
      license: {
        totalRemainingDays,
        latestExpiresAt: latestExpiresAt.toISOString(),
        licenses: validLicenses.map(l => ({
          expiresAt: l.expiresAt.toISOString(),
          remainingDays: Math.ceil((l.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
        }))
      }
    });
  } catch (error) {
    console.error('Verify error:', error);
    res.status(500).json({ error: '验证失败' });
  }
});

export default router;
EOF
```

### 8.5 创建数据库配置

```bash
cat > src/storage/database/supabase-client.ts << 'EOF'
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './shared/schema.js';

const connectionString = process.env.DATABASE_URL!;

const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });
EOF
```

### 8.6 创建数据库 Schema

```bash
cat > src/storage/database/shared/schema.ts << 'EOF'
import { pgTable, text, timestamp, integer } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const licenses = pgTable('licenses', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: text('code').notNull().unique(),
  licenseType: text('license_type').notNull(),
  validDays: integer('valid_days').notNull(),
  status: text('status').notNull().default('active'),
  deviceId: text('device_id'),
  activatedAt: timestamp('activated_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow(),
  createdById: text('created_by_id').references(() => users.id),
});

export const userLicenses = pgTable('user_licenses', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  licenseId: text('license_id').references(() => licenses.id),
  deviceId: text('device_id').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
EOF
```

### 8.7 创建构建脚本

```bash
cat > build.js << 'EOF'
import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node24',
  outfile: 'dist/index.js',
  external: ['@neondatabase/serverless', 'pg-native'],
  sourcemap: true,
});
EOF
```

### 8.8 创建 TypeScript 配置

```bash
cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*"]
}
EOF
```

---

## 第九步：安装依赖并构建

```bash
# 安装依赖
pnpm install

# 构建
pnpm run build

# 如果成功，会显示类似：
# dist/index.js  xxxxb
```

---

## 第十步：创建数据库表

登录 Supabase 控制台，执行 SQL：

```
1. 打开 Supabase 项目
2. 点击左侧 "SQL Editor"
3. 点击 "New query"
4. 粘贴以下 SQL 并点击 "Run"：
```

```sql
-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT NOW()
);

-- 授权码表
CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  license_type TEXT NOT NULL,
  valid_days INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  device_id TEXT,
  activated_at TIMESTAMP,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  created_by_id TEXT REFERENCES users(id)
);

-- 用户授权记录表
CREATE TABLE IF NOT EXISTS user_licenses (
  id TEXT PRIMARY KEY,
  license_id TEXT REFERENCES licenses(id),
  device_id TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## 第十一步：启动服务

```bash
# 使用 pm2 启动服务
pm2 start dist/index.js --name "mahjong-api"

# 查看服务状态
pm2 status

# 应该显示：
# ┌─────┬────────────────┬─────────┬─────────┐
# │ id  │ name           │ status  │ cpu     │
# ├─────┼────────────────┼─────────┼─────────┤
# │ 0   │ mahjong-api    │ online  │ 0%      │
# └─────┴────────────────┴─────────┴─────────┘

# 设置开机自启
pm2 startup
pm2 save
```

---

## 第十二步：验证服务

```bash
# 在服务器上测试
curl http://localhost:9091/api/v1/health

# 应该返回：
# {"status":"ok","timestamp":"2024-xx-xxTxx:xx:xx.xxxZ"}
```

如果返回正确，说明服务已正常运行！

---

## 第十三步：在手机 App 中配置

1. 打开麻将辅助器 App
2. 在"服务器配置"页面输入：
   ```
   http://你的公网IP:9091
   ```
   例如：`http://123.45.67.89:9091`
3. 点击"测试并保存"
4. 如果显示"服务器配置成功"，就可以正常使用了！

---

## 常见问题排查

### 问题1：curl 显示 "Connection refused"

```bash
# 检查服务是否运行
pm2 status

# 如果没有运行，查看日志
pm2 logs mahjong-api

# 重启服务
pm2 restart mahjong-api
```

### 问题2：手机显示"网络错误"

```bash
# 1. 检查防火墙
ufw status
# 如果 9091 没有开放
ufw allow 9091

# 2. 检查云服务商安全组是否开放 9091 端口

# 3. 在服务器测试外网访问
curl http://你的公网IP:9091/api/v1/health
```

### 问题3：服务启动报错

```bash
# 查看详细日志
pm2 logs mahjong-api --lines 50

# 常见原因：
# - DATABASE_URL 配置错误：检查 .env 文件
# - 数据库连接失败：检查 Supabase 项目状态
```

### 问题4：数据库连接错误

```bash
# 测试数据库连接
# 安装 postgresql-client
apt install postgresql-client -y

# 测试连接
psql "你的DATABASE_URL"
# 如果能连接成功，说明数据库URL正确
```

---

## 常用命令速查

```bash
# 查看服务状态
pm2 status

# 查看日志
pm2 logs mahjong-api

# 重启服务
pm2 restart mahjong-api

# 停止服务
pm2 stop mahjong-api

# 更新代码后重新部署
cd /opt/mahjong
# 上传新代码后
pnpm run build
pm2 restart mahjong-api
```

---

## 总结

完成以上步骤后，你就拥有了：
- ✅ 一台云服务器
- ✅ 一个可公网访问的 API 服务
- ✅ 与 Supabase 数据库的连接

你的 App 现在可以通过公网 IP 连接到后端服务了！
