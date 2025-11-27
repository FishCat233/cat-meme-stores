// Package main 主程序包
// @title Cat Memes Stores API
// @version 1.0
// @description 猫咪图片存储与分享系统的后端API
// @termsOfService http://example.com/terms/
// @contact.name API Support
// @contact.email support@example.com
// @license.name MIT
// @license.url https://opensource.org/licenses/MIT
// @host localhost:8080
// @BasePath /api
// @schemes http
// @securityDefinitions.apikey BearerAuth
// @in header
// @name Authorization
package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/FishCat233/cat-memes-stores/config"
	"github.com/FishCat233/cat-memes-stores/controllers"
	_ "github.com/FishCat233/cat-memes-stores/docs"
	"github.com/FishCat233/cat-memes-stores/middleware"
	"github.com/FishCat233/cat-memes-stores/models"
	httpSwagger "github.com/swaggo/http-swagger"
	"gorm.io/gorm"
)

// main 程序入口函数
// 初始化配置文件、数据库连接、创建控制器实例、设置路由并启动HTTP服务器
func main() {
	// 加载应用配置文件
	if err := config.LoadConfig(); err != nil {
		log.Fatalf("加载配置失败: %v\n", err)
	}

	// 初始化数据库连接
	if err := config.InitDB(); err != nil {
		log.Fatalf("初始化数据库失败: %v\n", err)
	}

	// 自动迁移数据库结构 - 使用集中式迁移管理
	// 确保数据库表结构与模型定义一致
	db := config.GetDB()
	if err := models.AutoMigrateAll(db); err != nil {
		log.Fatalf("数据库迁移失败: %v\n", err)
	}
	log.Println("数据库迁移成功")

	// 初始化管理员用户（如果不存在）
	// 确保系统有初始管理员账户用于管理操作
	initAdminUser(db)

	// 创建图片上传目录
	// 如果目录不存在则自动创建，用于存储用户上传的图片文件
	uploadDir := config.GetUploadDir()
	if _, err := os.Stat(uploadDir); os.IsNotExist(err) {
		err = os.MkdirAll(uploadDir, 0755)
		if err != nil {
			log.Fatalf("创建上传目录失败: %v\n", err)
		}
	}

	// 创建控制器实例
	// 初始化图片和用户控制器，用于处理API请求
	imageController := controllers.NewImageController(db)
	userController := controllers.NewUserController()

	// 设置路由
	// 配置所有API路由，包括认证、图片管理和用户管理等
	handler := setupRoutes(imageController, userController)

	// 配置HTTP服务器
	// 设置服务器地址、处理程序和超时参数
	serverConfig := config.GetServerConfig()
	server := &http.Server{
		Addr:         serverConfig.Port,
		Handler:      handler,
		ReadTimeout:  serverConfig.ReadTimeout * time.Second,
		WriteTimeout: serverConfig.WriteTimeout * time.Second,
		IdleTimeout:  serverConfig.IdleTimeout * time.Second,
	}

	// 启动HTTP服务器
	// 监听指定端口并处理客户端请求
	log.Printf("服务器启动在 http://localhost%s\n", serverConfig.Port)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("启动服务器失败: %v\n", err)
	}
}

// setupRoutes 设置API路由
// 配置所有API端点和中间件
// 参数:
//   - imageController: 图片控制器实例
//   - userController: 用户控制器实例
//
// 返回:
//   - http.Handler: 配置好的HTTP请求处理器
func setupRoutes(imageController *controllers.ImageController, userController *controllers.UserController) http.Handler {
	mux := http.NewServeMux()

	// 健康检查路由
	// 用于检查服务器状态
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})

	// Swagger路由配置
	// 提供API文档UI界面
	mux.Handle("/swagger/", httpSwagger.Handler(
		httpSwagger.URL("/swagger/doc.json"), // Swagger文档JSON路径
		httpSwagger.DeepLinking(true),        // 启用深度链接
		httpSwagger.DocExpansion("none"),     // 文档展开模式
	))

	// 用户认证相关路由（不需要JWT验证）
	mux.HandleFunc("/api/auth/register", userController.Register) // 用户注册
	mux.HandleFunc("/api/auth/login", userController.Login)       // 用户登录

	// 需要认证的用户相关路由（通过HandleUserRoutes统一处理）
	mux.HandleFunc("/api/auth/", middleware.JWTAuthMiddleware(userController.HandleUserRoutes))

	// 图片相关路由（需要认证）
	mux.HandleFunc("/api/images", middleware.JWTAuthMiddleware(imageController.HandleImages))     // 图片列表和上传
	mux.HandleFunc("/api/images/", middleware.JWTAuthMiddleware(imageController.HandleImageByID)) // 处理单个图片和活动记录请求
	mux.HandleFunc("/api/tags", middleware.JWTAuthMiddleware(imageController.GetTags))            // 标签管理

	// 管理员功能路由（需要管理员权限）
	mux.HandleFunc("/api/auth/invitations", middleware.JWTAuthMiddleware(middleware.AdminRequiredMiddleware(userController.HandleUserRoutes))) // 邀请码管理
	// 用户管理路由（需要管理员权限）
	mux.HandleFunc("/api/auth/users", middleware.JWTAuthMiddleware(middleware.AdminRequiredMiddleware(userController.HandleUserRoutes)))  // 用户列表
	mux.HandleFunc("/api/auth/users/", middleware.JWTAuthMiddleware(middleware.AdminRequiredMiddleware(userController.HandleUserRoutes))) // 单个用户管理

	// 静态文件服务，用于访问上传的图片
	mux.Handle("/static/", middleware.JWTAuthMiddleware(http.StripPrefix("/static/", http.FileServer(http.Dir("static"))).ServeHTTP))

	// 添加CORS中间件
	return middleware.CORSMiddleware(mux)
}

// initAdminUser 初始化管理员用户
func initAdminUser(db *gorm.DB) {
	var count int64
	db.Model(&models.User{}).Where("is_admin = ?", true).Count(&count)
	if count > 0 {
		return // 管理员已存在
	}

	// 创建默认管理员
	defaultAdmin := models.User{
		Username:    "admin",
		DisplayName: "系统管理员",
		IsAdmin:     true,
	}

	// 设置默认密码
	err := defaultAdmin.SetPassword("admin123") // 生产环境中应该从环境变量读取
	if err != nil {
		log.Fatalf("设置管理员密码失败: %v\n", err)
	}

	// 保存到数据库
	if err := db.Create(&defaultAdmin).Error; err != nil {
		log.Fatalf("创建管理员用户失败: %v\n", err)
	}

	log.Println("默认管理员用户已创建: username=admin, password=admin123")
}
