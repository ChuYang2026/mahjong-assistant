# 麻将辅助器后端部署指南

## 一、服务器准备

### 1.1 推荐配置
- **云服务商**: 阿里云、腾讯云、华为云等
- **配置**: 2核4G内存，40G硬盘
- **系统**: Ubuntu 22.04 LTS
- **带宽**: 1-3Mbps 即可

### 1.2 购买后操作
1. 开放安全组端口: `22`(SSH)、`9091`(API)
2. 记录服务器公网IP，如 `123.45.67.89`

---

## 二、环境安装

### 2.1 连接服务器
```bash
ssh root@你的公网IP
```

### 2.2 安装 Node.js 24
```bash
# 安装 nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc

# 安装 Node.js 24
nvm install 24
nvm use 24
node -v  # 确认版本 v24.x.x

# 安装 pnpm
npm install -g pnpm
```

### 2.3 安装 PM2（进程管理）
```bash
npm install -g pm2
```

---

## 三、上传代码

### 方式一：Git 拉取（推荐）
```bash
# 在服务器上
cd /opt
git clone 你的仓库地址 mahjong-assistant
cd mahjong-assistant/server
```

### 方式二：本地打包上传
```bash
# 在本地电脑执行
cd /workspace/projects
tar -czvf server.tar.gz server/

# 上传到服务器
scp server.tar.gz root@你的公网IP:/opt/

# 在服务器上解压
cd /opt
tar -xzvf server.tar.gz
```

---

## 四、配置修改

### 4.1 修改环境变量
```bash
cd /opt/server

# 创建 .env 文件
cat > .env << 'EOF'
# 服务端口
PORT=9091

# JWT密钥（生成一个强密码）
JWT_SECRET=your-super-secret-jwt-key-change-this

# 管理员初始化密钥（用于首次创建管理员）
ADMIN_SECRET_KEY=your-admin-secret-key-change-this

# 数据库配置（使用 Supabase 托管的 PostgreSQL）
DATABASE_URL=你的Supabase数据库连接字符串
EOF
```

### 4.2 安装依赖并构建
```bash
cd /opt/server
pnpm install
pnpm run build
```

---

## 五、启动服务

### 5.1 使用 PM2 启动
```bash
cd /opt/server

# 启动服务
pm2 start dist/index.js --name "mahjong-api"

# 查看状态
pm2 status

# 查看日志
pm2 logs mahjong-api

# 设置开机自启
pm2 startup
pm2 save
```

### 5.2 验证服务
```bash
# 本地测试
curl http://localhost:9091/api/v1/health

# 应返回: {"status":"ok","timestamp":"..."}
```

---

## 六、安全配置

### 6.1 配置防火墙
```bash
# 只开放必要端口
ufw allow 22    # SSH
ufw allow 9091  # API
ufw enable
```

### 6.2 配置 HTTPS（可选但推荐）

使用 Nginx + Let's Encrypt：

```bash
# 安装 Nginx
apt update
apt install nginx certbot python3-certbot-nginx

# 配置 Nginx 反向代理
cat > /etc/nginx/sites-available/mahjong << 'EOF'
server {
    listen 80;
    server_name 你的域名.com;

    location / {
        proxy_pass http://127.0.0.1:9091;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

# 启用配置
ln -s /etc/nginx/sites-available/mahjong /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx

# 申请 SSL 证书
certbot --nginx -d 你的域名.com
```

---

## 七、手机App配置

### 7.1 使用 HTTP
在 App 中输入服务器地址：
```
http://你的公网IP:9091
```

### 7.2 使用 HTTPS（推荐）
如果有域名和SSL证书：
```
https://你的域名.com
```

---

## 八、常用命令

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
cd /opt/server
git pull
pnpm install
pnpm run build
pm2 restart mahjong-api
```

---

## 九、故障排查

### 无法连接
1. 检查防火墙是否开放 9091 端口
2. 检查云服务商安全组规则
3. 确认服务正在运行：`pm2 status`

### 服务启动失败
1. 检查日志：`pm2 logs mahjong-api`
2. 确认环境变量配置正确
3. 确认数据库连接正常

### 数据库连接失败
1. 检查 Supabase 项目状态
2. 确认 DATABASE_URL 格式正确
3. 检查 Supabase 防火墙设置
