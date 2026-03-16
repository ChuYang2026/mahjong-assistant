#!/bin/bash
# 麻将辅助器后端一键部署脚本
# 使用方法: bash deploy.sh

set -e

echo "=========================================="
echo "  麻将辅助器后端部署脚本"
echo "=========================================="

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# 检查是否为 root 用户
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}请使用 root 用户执行此脚本${NC}"
    exit 1
fi

# 配置变量
INSTALL_DIR="/opt/mahjong"
SERVER_PORT=9091

# 1. 检查并安装 Node.js
echo -e "${YELLOW}[1/6] 检查 Node.js 环境...${NC}"
if ! command -v node &> /dev/null; then
    echo "安装 Node.js 24..."
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    nvm install 24
    nvm use 24
    nvm alias default 24
fi
NODE_VERSION=$(node -v)
echo -e "${GREEN}Node.js 版本: $NODE_VERSION${NC}"

# 2. 安装全局依赖
echo -e "${YELLOW}[2/6] 安装全局依赖...${NC}"
npm install -g pnpm pm2

# 3. 创建项目目录
echo -e "${YELLOW}[3/6] 创建项目目录...${NC}"
mkdir -p $INSTALL_DIR
cd $INSTALL_DIR

# 4. 创建 .env 配置文件
echo -e "${YELLOW}[4/6] 配置环境变量...${NC}"

# 生成随机密钥
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_SECRET=$(openssl rand -hex 16)

if [ ! -f .env ]; then
    cat > .env << EOF
# 服务端口
PORT=$SERVER_PORT

# JWT密钥（已自动生成）
JWT_SECRET=$JWT_SECRET

# 管理员初始化密钥
ADMIN_SECRET_KEY=$ADMIN_SECRET

# 数据库配置（请修改为你的 Supabase 连接字符串）
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.xxxxx.supabase.co:5432/postgres
EOF
    echo -e "${GREEN}.env 文件已创建，请修改 DATABASE_URL${NC}"
else
    echo -e "${GREEN}.env 文件已存在${NC}"
fi

# 5. 安装依赖并构建
echo -e "${YELLOW}[5/6] 安装依赖并构建...${NC}"
if [ -f package.json ]; then
    pnpm install
    pnpm run build
fi

# 6. 配置 PM2 启动
echo -e "${YELLOW}[6/6] 配置服务启动...${NC}"
if [ -f dist/index.js ]; then
    pm2 delete mahjong-api 2>/dev/null || true
    pm2 start dist/index.js --name "mahjong-api"
    pm2 save
    
    # 设置开机自启
    pm2 startup | tail -n 1 | bash
fi

# 配置防火墙
echo -e "${YELLOW}配置防火墙...${NC}"
if command -v ufw &> /dev/null; then
    ufw allow 22
    ufw allow $SERVER_PORT
    echo "y" | ufw enable
fi

echo ""
echo "=========================================="
echo -e "${GREEN}  部署完成！${NC}"
echo "=========================================="
echo ""
echo "API 地址: http://你的公网IP:$SERVER_PORT"
echo ""
echo "常用命令:"
echo "  查看状态: pm2 status"
echo "  查看日志: pm2 logs mahjong-api"
echo "  重启服务: pm2 restart mahjong-api"
echo ""
echo -e "${YELLOW}重要提示:${NC}"
echo "1. 请修改 $INSTALL_DIR/.env 中的 DATABASE_URL"
echo "2. 重启服务: cd $INSTALL_DIR && pm2 restart mahjong-api"
echo "3. 在手机App中输入: http://你的公网IP:$SERVER_PORT"
echo ""
