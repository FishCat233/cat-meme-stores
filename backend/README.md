# Cat Memes Stores Backend

一个基于Go语言开发的猫咪图片存储与分享系统后端API。

## 功能特性

- 用户认证与授权（JWT）
- 图片上传与管理
- 图片标签管理
- 图片活动记录
- 管理员功能
- 静态文件服务
- 配置文件管理（Viper + TOML）

## 技术栈

- **编程语言**: Go 1.18+
- **Web框架**: 标准库 `net/http`
- **ORM**: GORM
- **数据库**: SQLite
- **认证**: JWT
- **配置管理**: Viper + TOML
- **API文档**: Swagger

## 快速开始

### 环境要求

- Go 1.18 或更高版本

### 安装依赖

```bash
go mod download
```

### 配置

项目使用Viper和TOML进行配置管理。在项目根目录下创建或编辑`config.toml`文件：

```toml
# 应用程序配置文件

# 服务器配置
[server]
port = ":8080"
read_timeout = 30  # 单位：秒
write_timeout = 30  # 单位：秒
idle_timeout = 60  # 单位：秒

# 数据库配置
[database]
path = "images.db"

# JWT配置
[jwt]
secret = "your-secret-key-here"  # 生产环境中应使用强密钥
expiration = 24  # 单位：小时

# 静态文件配置
[static]
upload_dir = "static/uploads"
```

### 运行

```bash
go run main.go
```

服务器将在 `http://localhost:8080` 启动。

## API文档

项目使用Swagger生成API文档。启动服务器后，可以通过以下URL访问API文档：

```
http://localhost:8080/swagger/index.html
```

## 项目结构

```
.
├── config/           # 配置管理
├── controllers/      # 控制器
├── docs/             # Swagger文档
├── middleware/       # 中间件
├── models/           # 数据模型
├── static/           # 静态文件
│   └── uploads/      # 上传的图片
├── utils/            # 工具函数
├── config.toml       # 配置文件
├── go.mod            # Go模块文件
├── go.sum            # Go依赖校验
└── main.go           # 主程序入口
```

## 许可证

MIT License
